import { JsonFileStore } from "@btf/shared";
import type { WorkspaceRepository } from "../../domain/repository/WorkspaceRepository.js";

type WorkspaceDbState = Record<string, Record<string, unknown>>;

export class JsonWorkspaceRepository implements WorkspaceRepository {
  private readonly store: JsonFileStore<WorkspaceDbState>;

  constructor(filePath: string) {
    this.store = new JsonFileStore<WorkspaceDbState>(filePath, {});
  }

  getValue(username: string, key: string): unknown | undefined {
    const u = username.toLowerCase();
    return this.store.get()[u]?.[key];
  }

  setValue(username: string, key: string, value: unknown): void {
    const u = username.toLowerCase();
    this.store.update((db) => {
      if (!db[u]) db[u] = {};
      db[u][key] = value;
    });
  }

  listKeys(username: string): string[] {
    const u = username.toLowerCase();
    return Object.keys(this.store.get()[u] || {});
  }

  flush(): void {
    this.store.flush();
  }
}
