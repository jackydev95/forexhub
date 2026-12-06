import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  JsonFileStore,
  SlidingWindowRateLimiter,
  extractTraceContext,
  parseCookies,
} from "../src/index.js";

test("JsonFileStore persists state and flushes atomically", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "btf-shared-"));
  const fp = path.join(dir, "state.json");
  try {
    const store = new JsonFileStore<{ count: number }>(fp, { count: 0 });
    store.update((d) => {
      d.count = 42;
    });
    store.flush();

    const reloaded = new JsonFileStore<{ count: number }>(fp, { count: 0 });
    assert.equal(reloaded.get().count, 42);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("SlidingWindowRateLimiter enforces limit and resets window", () => {
  const limiter = new SlidingWindowRateLimiter(2, 1000);
  assert.equal(limiter.consume("ip1", 100), true);
  assert.equal(limiter.consume("ip1", 200), true);
  assert.equal(limiter.consume("ip1", 300), false);
  // After window expires
  assert.equal(limiter.consume("ip1", 1200), true);
  limiter.reset("ip1");
  assert.equal(limiter.consume("ip1", 1201), true);
});

test("parseCookies and extractTraceContext parse headers accurately", () => {
  const cookies = parseCookies("a=1; btf_session=hello%20world; c=3");
  assert.equal(cookies.btf_session, "hello world");

  const trace = extractTraceContext(
    { "x-request-id": "req-1", "x-b3-traceid": "trace-abc" },
    "unit-test"
  );
  assert.equal(trace.requestId, "req-1");
  assert.equal(trace.traceId, "trace-abc");
  assert.equal(trace.sourceService, "unit-test");
});
