export interface UserRecord {
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  role: "admin" | "user";
  active: boolean;
  verified: boolean;
  note: string;
  createdAt: number;
  lastLogin: number;
  verifyToken?: string;
  resetToken?: string;
}

export interface SessionRecord {
  token: string;
  username: string;
  createdAt: number;
  expiresAt: number;
}
