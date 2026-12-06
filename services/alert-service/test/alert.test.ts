import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ValidationError } from "@btf/shared";
import { AlertEvaluator } from "../src/application/AlertEvaluator.js";
import { AlertService } from "../src/application/AlertService.js";
import { JsonAlertRepository } from "../src/infrastructure/persistence/JsonAlertRepository.js";

test("AlertService enforces 50-alert limit and AlertEvaluator fires cross_up alerts once", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "btf-alert-"));
  const repo = new JsonAlertRepository(path.join(dir, "alerts.json"));
  const service = new AlertService(repo);
  const evaluator = new AlertEvaluator(repo, "alert-test");
  try {
    const rule = service.saveAlert("trader", {
      Broker: "exness",
      Symbol: "XAUUSD",
      Op: "cross_up",
      Value: 2750,
      Trigger: "once",
      Title: "Gold > 2750",
    });
    assert.equal(rule.Active, true);

    // Seed previous price below threshold
    assert.equal(
      evaluator.evaluatePrices([{ broker: "exness", symbol: "XAUUSD", bid: 2745, ask: 2745.2, time: 1 }], 1000),
      0
    );
    // Cross above threshold -> triggers and auto-deactivates ("once")
    assert.equal(
      evaluator.evaluatePrices([{ broker: "exness", symbol: "XAUUSD", bid: 2755, ask: 2755.2, time: 2 }], 2000),
      1
    );

    const state = service.listForUser("trader");
    assert.equal(state.events.length, 1);
    assert.equal(state.alerts[0].Active, false);

    // Enforce max 50 alerts per user
    for (let i = 0; i < 49; i++) {
      service.saveAlert("trader", { Symbol: `SYM${i}`, Value: i });
    }
    assert.throws(() => service.saveAlert("trader", { Symbol: "OVER", Value: 1 }), ValidationError);
  } finally {
    repo.flush();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
