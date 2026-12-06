import fs from "node:fs";
import path from "node:path";

export class JsonFileStore<T> {
  private readonly filePath: string;
  private state: T;
  private flushTimer: NodeJS.Timeout | null = null;
  private dirty = false;

  constructor(filePath: string, initialData: T) {
    this.filePath = path.resolve(filePath);
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, "utf-8");
        this.state = JSON.parse(raw) as T;
      } catch {
        this.state = initialData;
        this.writeNow();
      }
    } else {
      this.state = initialData;
      this.writeNow();
    }
  }

  get(): T {
    return this.state;
  }

  set(next: T): void {
    this.state = next;
    this.scheduleWrite();
  }

  update(fn: (draft: T) => void): T {
    fn(this.state);
    this.scheduleWrite();
    return this.state;
  }

  flush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.dirty) {
      this.writeNow();
    }
  }

  private scheduleWrite(): void {
    this.dirty = true;
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.writeNow();
    }, 50);
  }

  writeNow(): void {
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), "utf-8");
    fs.renameSync(tmp, this.filePath);
    this.dirty = false;
  }
}
