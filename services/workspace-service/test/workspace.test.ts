import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { NotFoundError, ValidationError } from "@btf/shared";
import { WorkspaceService } from "../src/application/WorkspaceService.js";
import { JsonWorkspaceRepository } from "../src/infrastructure/persistence/JsonWorkspaceRepository.js";

test("WorkspaceService isolates keys per user and validates key format", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "btf-ws-"));
  const repo = new JsonWorkspaceRepository(path.join(dir, "ws.json"));
  const svc = new WorkspaceService(repo);
  try {
    svc.save("alice", "settings", { tf: "H1", theme: "dark" });
    assert.deepEqual(svc.get("alice", "settings"), { tf: "H1", theme: "dark" });

    assert.throws(() => svc.get("bob", "settings"), NotFoundError);
    assert.throws(() => svc.save("alice", "bad key with spaces!", {}), ValidationError);
  } finally {
    repo.flush();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
