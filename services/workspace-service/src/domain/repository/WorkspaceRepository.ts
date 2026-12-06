export interface WorkspaceRepository {
  getValue(username: string, key: string): unknown | undefined;
  setValue(username: string, key: string, value: unknown): void;
  listKeys(username: string): string[];
  flush(): void;
}
