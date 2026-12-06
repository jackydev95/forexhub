import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { MarketEngine } from "../src/application/MarketEngine.js";
import { JsonBrokerCatalogRepository } from "../src/infrastructure/persistence/JsonBrokerCatalogRepository.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BROKERS_FILE = path.resolve(__dirname, "../data/brokers.json");

test("MarketEngine loads all 36 Forex brokers with broker-specific aliases and realistic spreads", () => {
  const repo = new JsonBrokerCatalogRepository(BROKERS_FILE);
  const engine = new MarketEngine(repo);

  const brokers = engine.getBrokers();
  assert.ok(brokers.length >= 36, `expected >= 36 brokers, got ${brokers.length}`);

  const byKey = new Map(brokers.map((b) => [b.key, b]));
  for (const key of [
    "exness",
    "exness-raw",
    "icmarkets",
    "xm",
    "pepperstone",
    "oanda",
    "fbs",
    "tickmill",
    "hfm",
    "fxtm",
    "vantage",
    "fpmarkets",
    "ftmo",
    "ibkr",
    "saxo",
    "primexbt",
  ]) {
    assert.ok(byKey.has(key), `missing broker ${key}`);
  }

  // Broker-specific naming conventions
  assert.ok(byKey.get("xm")!.symbols.some((s) => s.name === "GOLD"));
  assert.ok(byKey.get("oanda")!.symbols.some((s) => s.name === "EUR_USD"));
  assert.ok(byKey.get("exness-raw")!.symbols.some((s) => s.name === "XAUUSDm"));
  assert.ok(byKey.get("ftmo")!.symbols.some((s) => s.name === "US30.cash"));

  // Raw ECN spread tighter than Standard retail spread
  const icQuote = engine.getQuote("icmarkets", "XAUUSD");
  const xmQuote = engine.getQuote("xm", "GOLD");
  assert.ok(icQuote.ask - icQuote.bid < xmQuote.ask - xmQuote.bid);

  const bars = engine.getBars("oanda", "EUR_USD", "M15");
  assert.ok(bars.length >= 200);
  for (let i = 1; i < bars.length; i++) {
    assert.ok(bars[i][0] > bars[i - 1][0], "bar timestamps must increase strictly");
    assert.ok(bars[i][2] >= bars[i][3], "high must be >= low");
  }

  const gainers = engine.getHotlist("gainers");
  assert.equal(gainers.length, 25);

  let received = false;
  const unsub = engine.subscribe("icmarkets", "XAUUSD", (q) => {
    assert.ok(q.bid > 0);
    received = true;
  });
  unsub();
  assert.equal(received, true);
});
