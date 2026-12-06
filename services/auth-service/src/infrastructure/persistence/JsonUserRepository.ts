import crypto from "node:crypto";
import { JsonFileStore } from "@btf/shared";
import type { SessionRecord, UserRecord } from "../../domain/model/User.js";
import type { UserRepository } from "../../domain/repository/UserRepository.js";

interface AuthDbState {
  users: UserRecord[];
  sessions: SessionRecord[];
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 64).toString("hex");
  return { hash, salt: s };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(expectedHash, "hex"));
}

function createSeedUsers(): UserRecord[] {
  const now = Math.floor(Date.now() / 1000);
  const adminPw = hashPassword(process.env.SEED_ADMIN_PASSWORD || "admin123456");
  const traderPw = hashPassword(process.env.SEED_TRADER_PASSWORD || "trader123456");
  return [
    {
      name: "admin",
      email: "admin@forexhub.local",
      passwordHash: adminPw.hash,
      passwordSalt: adminPw.salt,
      role: "admin",
      active: true,
      verified: true,
      note: "System Administrator",
      createdAt: now,
      lastLogin: 0,
    },
    {
      name: "trader",
      email: "trader@forexhub.local",
      passwordHash: traderPw.hash,
      passwordSalt: traderPw.salt,
      role: "user",
      active: true,
      verified: true,
      note: "Demo Trader Account",
      createdAt: now,
      lastLogin: 0,
    },
  ];
}

export class JsonUserRepository implements UserRepository {
  private readonly store: JsonFileStore<AuthDbState>;

  constructor(dataFile: string) {
    this.store = new JsonFileStore<AuthDbState>(dataFile, {
      users: createSeedUsers(),
      sessions: [],
    });
    if (this.store.get().users.length === 0) {
      this.store.update((db) => {
        db.users = createSeedUsers();
      });
    }
  }

  findAll(): UserRecord[] {
    return this.store.get().users;
  }

  findByUsername(username: string): UserRecord | undefined {
    const key = username.trim().toLowerCase();
    return this.store.get().users.find((u) => u.name.toLowerCase() === key);
  }

  findByEmail(email: string): UserRecord | undefined {
    const key = email.trim().toLowerCase();
    return this.store.get().users.find((u) => u.email.toLowerCase() === key);
  }

  findByVerifyToken(token: string): UserRecord | undefined {
    return this.store.get().users.find((u) => u.verifyToken === token);
  }

  save(user: UserRecord): void {
    this.store.update((db) => {
      const idx = db.users.findIndex((u) => u.name.toLowerCase() === user.name.toLowerCase());
      if (idx === -1) db.users.push(user);
      else db.users[idx] = user;
    });
  }

  delete(username: string): boolean {
    const key = username.trim().toLowerCase();
    let removed = false;
    this.store.update((db) => {
      const before = db.users.length;
      db.users = db.users.filter((u) => u.name.toLowerCase() !== key);
      db.sessions = db.sessions.filter((s) => s.username.toLowerCase() !== key);
      removed = db.users.length < before;
    });
    return removed;
  }

  saveSession(session: SessionRecord): void {
    this.store.update((db) => {
      const now = Date.now();
      db.sessions = db.sessions.filter((s) => s.expiresAt > now);
      db.sessions.push(session);
    });
  }

  findSession(token: string): SessionRecord | undefined {
    const now = Date.now();
    return this.store.get().sessions.find((s) => s.token === token && s.expiresAt > now);
  }

  deleteSession(token: string): void {
    this.store.update((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== token);
    });
  }

  deleteSessionsByUser(username: string): void {
    const key = username.trim().toLowerCase();
    this.store.update((db) => {
      db.sessions = db.sessions.filter((s) => s.username.toLowerCase() !== key);
    });
  }

  flush(): void {
    this.store.flush();
  }
}
