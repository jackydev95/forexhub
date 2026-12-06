import crypto from "node:crypto";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  SlidingWindowRateLimiter,
  UnauthorizedError,
  ValidationError,
  type UserSession,
} from "@btf/shared";
import type { UserRecord } from "../domain/model/User.js";
import type { UserRepository } from "../domain/repository/UserRepository.js";
import { hashPassword, verifyPassword } from "../infrastructure/persistence/JsonUserRepository.js";

const USERNAME_RE = /^[A-Za-z0-9._-]{3,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface AuthServiceOptions {
  allowRegister?: boolean;
  autoVerify?: boolean;
  loginRateLimit?: number;
  registerRateLimit?: number;
}

export class AuthService {
  private readonly allowRegister: boolean;
  private readonly autoVerify: boolean;
  private readonly loginLimiter: SlidingWindowRateLimiter;
  private readonly registerLimiter: SlidingWindowRateLimiter;

  constructor(private readonly repo: UserRepository, options: AuthServiceOptions = {}) {
    this.allowRegister = options.allowRegister ?? process.env.ALLOW_REGISTER !== "false";
    this.autoVerify = options.autoVerify ?? process.env.AUTO_VERIFY_USERS !== "false";
    this.loginLimiter = new SlidingWindowRateLimiter(options.loginRateLimit ?? 10, 10 * 60 * 1000);
    this.registerLimiter = new SlidingWindowRateLimiter(
      options.registerRateLimit ?? 5,
      15 * 60 * 1000
    );
  }

  getConfig() {
    return { allowRegister: this.allowRegister };
  }

  authenticateToken(token: string | undefined): UserSession | null {
    if (!token) return null;
    const session = this.repo.findSession(token);
    if (!session) return null;
    const user = this.repo.findByUsername(session.username);
    if (!user || !user.active || !user.verified) return null;
    return {
      name: user.name,
      email: user.email,
      role: user.role,
      verified: user.verified,
      active: user.active,
    };
  }

  login(
    identifier: string,
    password: string,
    clientKey = "default"
  ): { token: string; user: UserSession } {
    const id = (identifier || "").trim();
    const rateKey = `${clientKey}:${id.toLowerCase()}`;
    if (!this.loginLimiter.consume(rateKey)) {
      throw new RateLimitError("Sai qua nhieu lan. Thu lai sau 10 phut.");
    }

    const user = id.includes("@") ? this.repo.findByEmail(id) : this.repo.findByUsername(id);
    if (!user || !verifyPassword(password || "", user.passwordSalt, user.passwordHash)) {
      throw new UnauthorizedError("Sai ten dang nhap hoac mat khau");
    }
    if (!user.active) {
      throw new ForbiddenError("Tai khoan da bi khoa");
    }
    if (!user.verified) {
      throw new ForbiddenError("Chua xac nhan email", { email: user.email });
    }

    this.loginLimiter.reset(rateKey);
    user.lastLogin = Math.floor(Date.now() / 1000);
    this.repo.save(user);

    const token = crypto.randomBytes(32).toString("hex");
    const now = Date.now();
    this.repo.saveSession({
      token,
      username: user.name,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    });

    return {
      token,
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        active: user.active,
      },
    };
  }

  register(
    username: string,
    email: string,
    password: string,
    clientKey = "default"
  ): { ok: true; verified: boolean; verifyUrl?: string } {
    if (!this.allowRegister) throw new ForbiddenError("Dang ky dang tat");
    if (!this.registerLimiter.consume(clientKey)) {
      throw new RateLimitError("Qua nhieu lan dang ky, thu lai sau");
    }

    const u = (username || "").trim();
    const e = (email || "").trim().toLowerCase();
    if (!USERNAME_RE.test(u)) throw new ValidationError("Ten 3-32 ky tu: chu, so, . _ -");
    if (!EMAIL_RE.test(e)) throw new ValidationError("Email khong hop le");
    if (!password || password.length < 8) throw new ValidationError("Mat khau toi thieu 8 ky tu");
    if (this.repo.findByUsername(u)) throw new ConflictError("Ten da ton tai");
    if (this.repo.findByEmail(e)) throw new ConflictError("Email da duoc dung");

    const { hash, salt } = hashPassword(password);
    const verifyToken = crypto.randomBytes(24).toString("hex");
    const record: UserRecord = {
      name: u,
      email: e,
      passwordHash: hash,
      passwordSalt: salt,
      role: "user",
      active: true,
      verified: this.autoVerify,
      note: "",
      createdAt: Math.floor(Date.now() / 1000),
      lastLogin: 0,
      verifyToken: this.autoVerify ? undefined : verifyToken,
    };
    this.repo.save(record);
    return {
      ok: true,
      verified: record.verified,
      verifyUrl: `/api/verify?token=${verifyToken}`,
    };
  }

  verifyEmail(token: string): string | null {
    const user = this.repo.findByVerifyToken(token);
    if (!user) return null;
    user.verified = true;
    user.verifyToken = undefined;
    this.repo.save(user);
    return user.name;
  }

  logout(token: string | undefined): void {
    if (token) this.repo.deleteSession(token);
  }

  changePassword(username: string, oldPw: string, newPw: string): void {
    const user = this.repo.findByUsername(username);
    if (!user) throw new NotFoundError("Khong tim thay tai khoan");
    if (!verifyPassword(oldPw || "", user.passwordSalt, user.passwordHash)) {
      throw new ValidationError("Mat khau cu khong dung");
    }
    if (!newPw || newPw.length < 8) {
      throw new ValidationError("Mat khau moi toi thieu 8 ky tu");
    }
    const { hash, salt } = hashPassword(newPw);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    this.repo.save(user);
  }

  listUsers() {
    return this.repo.findAll().map((u) => ({
      name: u.name,
      email: u.email,
      role: u.role,
      active: u.active,
      verified: u.verified,
      note: u.note,
      lastLogin: u.lastLogin,
    }));
  }

  adminCreateUser(input: {
    name: string;
    password?: string;
    email?: string;
    note?: string;
    role?: string;
  }): { password: string } {
    const name = (input.name || "").trim();
    if (!USERNAME_RE.test(name)) throw new ValidationError("Ten 3-32 ky tu: chu, so, . _ -");
    if (this.repo.findByUsername(name)) throw new ConflictError("Ten da ton tai");
    const email = (input.email || "").trim().toLowerCase();
    if (email && (!EMAIL_RE.test(email) || this.repo.findByEmail(email))) {
      throw new ValidationError("Email khong hop le hoac da duoc dung");
    }
    const rawPassword =
      input.password && input.password.length > 0
        ? input.password
        : crypto.randomBytes(6).toString("base64url");
    if (rawPassword.length < 8) throw new ValidationError("Mat khau toi thieu 8 ky tu");

    const { hash, salt } = hashPassword(rawPassword);
    this.repo.save({
      name,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      role: input.role === "admin" ? "admin" : "user",
      active: true,
      verified: true,
      note: input.note || "",
      createdAt: Math.floor(Date.now() / 1000),
      lastLogin: 0,
    });
    return { password: rawPassword };
  }

  adminUpdateUser(
    actorName: string,
    input: { name: string; active?: boolean; verified?: boolean; role?: string; note?: string }
  ): void {
    const user = this.repo.findByUsername(input.name || "");
    if (!user) throw new NotFoundError("Khong tim thay tai khoan");
    const isSelf = user.name.toLowerCase() === actorName.toLowerCase();
    if (isSelf && input.active === false) {
      throw new ValidationError("Khong the tu khoa chinh minh");
    }
    if (isSelf && input.role && input.role !== user.role) {
      throw new ValidationError("Khong the doi quyen cua chinh minh");
    }
    if (typeof input.active === "boolean") {
      user.active = input.active;
      if (!user.active) this.repo.deleteSessionsByUser(user.name);
    }
    if (typeof input.verified === "boolean") user.verified = input.verified;
    if (input.role === "admin" || input.role === "user") user.role = input.role;
    if (typeof input.note === "string") user.note = input.note;
    this.repo.save(user);
  }

  adminResetPassword(name: string): { password: string } {
    const user = this.repo.findByUsername(name || "");
    if (!user) throw new NotFoundError("Khong tim thay tai khoan");
    const rawPassword = crypto.randomBytes(9).toString("base64url");
    const { hash, salt } = hashPassword(rawPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    this.repo.save(user);
    this.repo.deleteSessionsByUser(user.name);
    return { password: rawPassword };
  }

  adminDeleteUser(actorName: string, name: string): void {
    if ((name || "").toLowerCase() === actorName.toLowerCase()) {
      throw new ValidationError("Khong the xoa chinh minh");
    }
    this.repo.delete(name);
  }
}
