import type { ChatMessageSrv, IdeaItem } from "@btf/shared";

export interface StoredIdea extends Omit<IdeaItem, "liked"> {
  likedBy: string[];
}

export interface CommunityRepository {
  getMessagesSince(sinceMs: number): ChatMessageSrv[];
  addMessage(msg: ChatMessageSrv): void;
  deleteMessage(id: string, actorName: string, isAdmin: boolean): boolean;
  listIdeas(viewerName: string): IdeaItem[];
  countUserIdeasToday(username: string): number;
  addIdea(idea: StoredIdea, base64DataUrl?: string): void;
  getIdeaImagePath(id: string): string | null;
  toggleLike(id: string, username: string): boolean;
  deleteIdea(id: string, actorName: string, isAdmin: boolean): boolean;
  flush(): void;
}
