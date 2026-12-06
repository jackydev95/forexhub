import type { SessionRecord, UserRecord } from "../model/User.js";

export interface UserRepository {
  findAll(): UserRecord[];
  findByUsername(username: string): UserRecord | undefined;
  findByEmail(email: string): UserRecord | undefined;
  findByVerifyToken(token: string): UserRecord | undefined;
  save(user: UserRecord): void;
  delete(username: string): boolean;
  saveSession(session: SessionRecord): void;
  findSession(token: string): SessionRecord | undefined;
  deleteSession(token: string): void;
  deleteSessionsByUser(username: string): void;
  flush(): void;
}
