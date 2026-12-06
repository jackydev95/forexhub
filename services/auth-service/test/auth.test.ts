import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ConflictError, ForbiddenError, RateLimitError, ValidationError } from "@btf/shared";
import { AuthService } from "../src/application/AuthService.js";
import { JsonUserRepository } from "../src/infrastructure/persistence/JsonUserRepository.js";

function setup(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "btf-auth-"));
  const repo = new JsonUserRepository(path.join(dir, "users.json"));
  const service = new AuthService(repo, opts);
  return {
    repo,
    service,
    cleanup: () => {
      repo.flush();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test("AuthService registers, logs in, changes password, and logs out", () => {
  const { service, cleanup } = setup({ autoVerify: true });
  try {
    const reg = service.register("alice_fx", "alice@example.com", "strongpass1");
    assert.equal(reg.ok, true);
    assert.equal(reg.verified, true);

    assert.throws(
      () => service.register("alice_fx", "alice2@example.com", "strongpass1"),
      ConflictError
    );

    const { token, user } = service.login("alice_fx", "strongpass1");
    assert.equal(user.name, "alice_fx");
    assert.equal(service.authenticateToken(token)?.name, "alice_fx");

    service.changePassword("alice_fx", "strongpass1", "newstrongpass2");
    const relog = service.login("alice@example.com", "newstrongpass2");
    assert.equal(relog.user.name, "alice_fx");

    service.logout(token);
    assert.equal(service.authenticateToken(token), null);
  } finally {
    cleanup();
  }
});

test("AuthService enforces email verification, rate limiting, and admin self-protection", () => {
  const { service, cleanup } = setup({ autoVerify: false, loginRateLimit: 2 });
  try {
    const reg = service.register("bob_fx", "bob@example.com", "password123");
    assert.equal(reg.verified, false);
    assert.throws(() => service.login("bob_fx", "password123", "ip-1"), ForbiddenError);

    const vt = new URL("http://x" + reg.verifyUrl).searchParams.get("token")!;
    assert.equal(service.verifyEmail(vt), "bob_fx");

    assert.throws(() => service.login("bob_fx", "wrong1", "ip-2"));
    assert.throws(() => service.login("bob_fx", "wrong2", "ip-2"));
    assert.throws(() => service.login("bob_fx", "wrong3", "ip-2"), RateLimitError);

    assert.throws(
      () => service.adminUpdateUser("admin", { name: "admin", active: false }),
      ValidationError
    );
    assert.throws(() => service.adminDeleteUser("admin", "admin"), ValidationError);
  } finally {
    cleanup();
  }
});
