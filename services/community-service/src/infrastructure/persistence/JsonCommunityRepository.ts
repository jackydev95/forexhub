import fs from "node:fs";
import path from "node:path";
import { JsonFileStore, type ChatMessageSrv, type IdeaItem } from "@btf/shared";
import type {
  CommunityRepository,
  StoredIdea,
} from "../../domain/repository/CommunityRepository.js";

export type { StoredIdea };

interface CommunityDbState {
  messages: ChatMessageSrv[];
  ideas: StoredIdea[];
}

function createSeedState(): CommunityDbState {
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  return {
    messages: [
      {
        Id: "seed-msg-1",
        User: "admin",
        Text: "Chào mừng đến ForexHub Chart! Chúc anh em giao dịch thắng lợi.",
        Time: nowMs - 1800000,
      },
      {
        Id: "seed-msg-2",
        User: "trader",
        Text: "XAUUSD khung M15 đang retest EMA 20 rất đẹp, anh em theo dõi vùng breakout nhé!",
        Time: nowMs - 600000,
      },
    ],
    ideas: [
      {
        id: "seed-idea-1",
        user: "trader",
        title: "XAUUSD H1 — Setup breakout vùng tích luỹ theo EMA20/EMA50",
        text: "Giá vàng đang giữ cấu trúc tăng trên EMA50, RSI chưa quá mua. Canh mua khi nến H1 đóng trên vùng kháng cự ngắn hạn, SL dưới đáy gần nhất.",
        dir: "long",
        symbol: "XAUUSD",
        broker: "exness",
        tf: "H1",
        img: false,
        time: nowSec - 3600,
        likes: 3,
        likedBy: ["admin", "trader"],
      },
      {
        id: "seed-idea-2",
        user: "admin",
        title: "BTCUSD M15 — Theo dõi vùng cung kháng cự trong phiên Mỹ",
        text: "Khối lượng giao dịch tăng mạnh quanh đỉnh ngày. Cần chờ xác nhận phân kỳ RSI hoặc phá vỡ cấu trúc M15 trước khi vào lệnh.",
        dir: "neutral",
        symbol: "BTCUSD",
        broker: "exness",
        tf: "M15",
        img: false,
        time: nowSec - 7200,
        likes: 2,
        likedBy: ["admin"],
      },
    ],
  };
}

export class JsonCommunityRepository implements CommunityRepository {
  private readonly store: JsonFileStore<CommunityDbState>;
  private readonly imgDir: string;

  constructor(dataDir: string) {
    this.imgDir = path.join(dataDir, "idea-images");
    fs.mkdirSync(this.imgDir, { recursive: true });
    this.store = new JsonFileStore<CommunityDbState>(
      path.join(dataDir, "community.json"),
      createSeedState()
    );
  }

  getMessagesSince(sinceMs: number): ChatMessageSrv[] {
    return this.store
      .get()
      .messages.filter((m) => m.Time > sinceMs)
      .slice(-300);
  }

  addMessage(msg: ChatMessageSrv): void {
    this.store.update((db) => {
      db.messages.push(msg);
      if (db.messages.length > 500) db.messages = db.messages.slice(-500);
    });
  }

  deleteMessage(id: string, actorName: string, isAdmin: boolean): boolean {
    const actor = actorName.toLowerCase();
    let deleted = false;
    this.store.update((db) => {
      const idx = db.messages.findIndex((m) => m.Id === id);
      if (idx === -1) return;
      const target = db.messages[idx];
      if (target.User.toLowerCase() !== actor && !isAdmin) return;
      // Push tombstone (empty Text + updated Time) so polling clients remove it cleanly
      db.messages[idx] = {
        Id: target.Id,
        User: target.User,
        Text: "",
        Time: Date.now(),
      };
      deleted = true;
    });
    return deleted;
  }

  listIdeas(viewerName: string): IdeaItem[] {
    const viewer = viewerName.toLowerCase();
    return this.store
      .get()
      .ideas.slice()
      .sort((a, b) => b.time - a.time)
      .map((i) => ({
        id: i.id,
        user: i.user,
        title: i.title,
        text: i.text,
        dir: i.dir,
        symbol: i.symbol,
        broker: i.broker,
        tf: i.tf,
        img: i.img,
        time: i.time,
        likes: i.likes,
        liked: i.likedBy.includes(viewer),
      }));
  }

  countUserIdeasToday(username: string): number {
    const u = username.toLowerCase();
    const dayStart = Math.floor(Date.now() / 1000) - 86400;
    return this.store
      .get()
      .ideas.filter((i) => i.user.toLowerCase() === u && i.time >= dayStart).length;
  }

  addIdea(idea: StoredIdea, base64DataUrl?: string): void {
    if (base64DataUrl && base64DataUrl.startsWith("data:image/")) {
      const comma = base64DataUrl.indexOf(",");
      if (comma !== -1) {
        const buf = Buffer.from(base64DataUrl.slice(comma + 1), "base64");
        fs.writeFileSync(path.join(this.imgDir, `${idea.id}.jpg`), buf);
        idea.img = true;
      }
    }
    this.store.update((db) => {
      db.ideas.unshift(idea);
      if (db.ideas.length > 300) db.ideas = db.ideas.slice(0, 300);
    });
  }

  getIdeaImagePath(id: string): string | null {
    const safe = id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safe) return null;
    const fp = path.join(this.imgDir, `${safe}.jpg`);
    return fs.existsSync(fp) ? fp : null;
  }

  toggleLike(id: string, username: string): boolean {
    const u = username.toLowerCase();
    let found = false;
    this.store.update((db) => {
      const idea = db.ideas.find((x) => x.id === id);
      if (!idea) return;
      found = true;
      const idx = idea.likedBy.indexOf(u);
      if (idx === -1) idea.likedBy.push(u);
      else idea.likedBy.splice(idx, 1);
      idea.likes = idea.likedBy.length;
    });
    return found;
  }

  deleteIdea(id: string, actorName: string, isAdmin: boolean): boolean {
    const actor = actorName.toLowerCase();
    let deleted = false;
    this.store.update((db) => {
      const idea = db.ideas.find((x) => x.id === id);
      if (!idea) return;
      if (idea.user.toLowerCase() !== actor && !isAdmin) return;
      db.ideas = db.ideas.filter((x) => x.id !== id);
      deleted = true;
    });
    if (deleted) {
      const fp = this.getIdeaImagePath(id);
      if (fp) fs.unlinkSync(fp);
    }
    return deleted;
  }

  flush(): void {
    this.store.flush();
  }
}
