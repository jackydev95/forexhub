import crypto from "node:crypto";
import {
  RateLimitError,
  ValidationError,
  type ChatMessageSrv,
  type IdeaItem,
} from "@btf/shared";
import type { CommunityRepository } from "../domain/repository/CommunityRepository.js";

const MAX_IDEAS_PER_DAY = 20;

export interface CreateIdeaInput {
  title?: string;
  text?: string;
  dir?: string;
  symbol?: string;
  broker?: string;
  tf?: string;
  img?: string;
}

export class CommunityService {
  constructor(private readonly repo: CommunityRepository) {}

  getChatSince(sinceMs: number): ChatMessageSrv[] {
    return this.repo.getMessagesSince(sinceMs);
  }

  sendChat(username: string, rawText: string): ChatMessageSrv {
    const text = (rawText || "").trim().slice(0, 500);
    if (!text) throw new ValidationError("Tin nhan rong");
    const msg: ChatMessageSrv = {
      Id: crypto.randomBytes(6).toString("hex"),
      User: username,
      Text: text,
      Time: Date.now(),
    };
    this.repo.addMessage(msg);
    return msg;
  }

  deleteChat(id: string, actorName: string, isAdmin: boolean): boolean {
    return this.repo.deleteMessage(id, actorName, isAdmin);
  }

  listIdeas(viewerName: string): IdeaItem[] {
    return this.repo.listIdeas(viewerName);
  }

  createIdea(username: string, input: CreateIdeaInput): { id: string } {
    if (this.repo.countUserIdeasToday(username) >= MAX_IDEAS_PER_DAY) {
      throw new RateLimitError("Toi da 20 y tuong moi ngay");
    }
    const title = (input.title || "").trim().slice(0, 180);
    if (!title) throw new ValidationError("Can nhap tieu de");

    const dir =
      input.dir === "long" || input.dir === "short" || input.dir === "neutral"
        ? input.dir
        : "neutral";

    const id = crypto.randomBytes(6).toString("hex");
    this.repo.addIdea(
      {
        id,
        user: username.toLowerCase(),
        title,
        text: (input.text || "").trim().slice(0, 4000),
        dir,
        symbol: input.symbol || "XAUUSD",
        broker: input.broker || "exness",
        tf: input.tf || "M15",
        img: false,
        time: Math.floor(Date.now() / 1000),
        likes: 0,
        likedBy: [],
      },
      input.img
    );
    return { id };
  }

  toggleIdeaLike(id: string, username: string): boolean {
    return this.repo.toggleLike(id, username);
  }

  deleteIdea(id: string, actorName: string, isAdmin: boolean): boolean {
    return this.repo.deleteIdea(id, actorName, isAdmin);
  }

  getIdeaImagePath(id: string): string | null {
    return this.repo.getIdeaImagePath(id);
  }
}
