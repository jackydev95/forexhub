import { NotFoundError, ValidationError } from "@btf/shared";
import type { WorkspaceRepository } from "../domain/repository/WorkspaceRepository.js";

const KEY_RE = /^[A-Za-z0-9._:|/-]{1,200}$/;

export class WorkspaceService {
  constructor(private readonly repo: WorkspaceRepository) {}

  private validateKey(key: string): string {
    const trimmed = key.trim();
    if (!trimmed || !KEY_RE.test(trimmed)) {
      throw new ValidationError("Invalid workspace key");
    }
    return trimmed;
  }

  get(username: string, key: string): unknown {
    const validKey = this.validateKey(key);
    const val = this.repo.getValue(username, validKey);
    if (val === undefined) throw new NotFoundError();
    return val;
  }

  save(username: string, key: string, value: unknown): void {
    const validKey = this.validateKey(key);
    this.repo.setValue(username, validKey, value);
  }
}
