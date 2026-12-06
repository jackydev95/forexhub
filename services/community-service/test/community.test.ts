import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { RateLimitError, ValidationError } from "@btf/shared";
import { CommunityService } from "../src/application/CommunityService.js";
import { JsonCommunityRepository } from "../src/infrastructure/persistence/JsonCommunityRepository.js";

test("CommunityService handles chat ownership, ideas likes, and 20-ideas/day limit", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "btf-comm-"));
  const repo = new JsonCommunityRepository(dir);
  const service = new CommunityService(repo);
  try {
    assert.throws(() => service.sendChat("alice", "   "), ValidationError);
    const msg = service.sendChat("alice", "Hello gold traders!");
    assert.equal(service.deleteChat(msg.Id, "bob", false), false);
    assert.equal(service.deleteChat(msg.Id, "alice", false), true);

    const created = service.createIdea("alice", {
      title: "XAUUSD Breakout",
      text: "Testing resistance",
      dir: "long",
      symbol: "XAUUSD",
      broker: "exness",
      tf: "H1",
    });
    service.toggleIdeaLike(created.id, "bob");
    const list = service.listIdeas("bob");
    const found = list.find((x) => x.id === created.id);
    assert.equal(found?.likes, 1);
    assert.equal(found?.liked, true);

    // Delete ownership guard
    assert.equal(service.deleteIdea(created.id, "bob", false), false);
    assert.equal(service.deleteIdea(created.id, "bob", true), true);

    // Daily limit (20 ideas/day)
    for (let i = 0; i < 20; i++) {
      service.createIdea("spammer", { title: `Idea ${i}` });
    }
    assert.throws(() => service.createIdea("spammer", { title: "Idea 21" }), RateLimitError);
  } finally {
    repo.flush();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
