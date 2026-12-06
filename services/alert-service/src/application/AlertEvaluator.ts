import crypto from "node:crypto";
import {
  buildMeshHeaders,
  getMarketServiceUrl,
  randomHex,
  type AlertRuleSrv,
} from "@btf/shared";
import type { AlertRepository } from "../domain/repository/AlertRepository.js";

export interface MarketPriceTick {
  broker: string;
  symbol: string;
  bid: number;
  ask: number;
  time: number;
}

export class AlertEvaluator {
  private readonly lastPrices = new Map<string, number>();
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly repo: AlertRepository, private readonly serviceName: string) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.pollAndEvaluate();
    }, 2500);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async pollAndEvaluate(): Promise<void> {
    if (this.repo.listAllActiveAlerts().length === 0) return;

    const marketUrl = getMarketServiceUrl().replace(/\/$/, "");
    try {
      const res = await fetch(`${marketUrl}/internal/market/prices`, {
        headers: buildMeshHeaders(
          {
            requestId: crypto.randomUUID(),
            traceId: randomHex(16),
            spanId: randomHex(8),
            sourceService: this.serviceName,
          },
          { "x-btf-target-service": "market-data-service" }
        ),
      });
      if (!res.ok) return;
      const body = (await res.json()) as { prices?: MarketPriceTick[] };
      this.evaluatePrices(body.prices || []);
    } catch {
      // Transient mesh failure; next poll retries automatically
    }
  }

  evaluatePrices(prices: MarketPriceTick[], nowMs = Date.now()): number {
    const active = this.repo.listAllActiveAlerts();
    const priceMap = new Map<string, number>();
    for (const p of prices) {
      priceMap.set(`${p.broker}|${p.symbol}`, p.bid);
    }

    let fired = 0;
    for (const alert of active) {
      const key = `${alert.Broker}|${alert.Symbol}`;
      const cur = priceMap.get(key);
      if (cur == null) continue;
      const prev = this.lastPrices.get(key) ?? cur;

      if (alert.LastFired && nowMs - alert.LastFired < 15000) continue;

      if (this.matches(alert, prev, cur)) {
        const text = `${alert.Symbol}: ${alert.Title}${alert.Message ? ` — ${alert.Message}` : ""} (${cur})`;
        this.repo.appendEvent({
          Id: crypto.randomBytes(6).toString("hex"),
          AlertId: alert.Id,
          User: alert.User,
          Broker: alert.Broker,
          Symbol: alert.Symbol,
          Title: alert.Title,
          Text: text,
          Price: cur,
          Time: nowMs,
        });
        alert.FiredCount = (alert.FiredCount || 0) + 1;
        alert.LastFired = nowMs;
        if (alert.Trigger === "once") {
          alert.Active = false;
        }
        this.repo.saveAlert(alert);
        fired++;
      }
    }

    for (const [k, v] of priceMap.entries()) {
      this.lastPrices.set(k, v);
    }
    return fired;
  }

  private matches(a: AlertRuleSrv, prev: number, cur: number): boolean {
    const v1 = Number(a.Value);
    const v2 = Number(a.Value2);
    if (!Number.isFinite(v1)) return false;
    switch (a.Op) {
      case "cross_up":
      case "cu":
        return prev <= v1 && cur > v1;
      case "cross_down":
      case "cd":
        return prev >= v1 && cur < v1;
      case "cross":
      case "x":
        return (prev <= v1 && cur > v1) || (prev >= v1 && cur < v1);
      case "gt":
      case ">":
        return cur > v1;
      case "lt":
      case "<":
        return cur < v1;
      case "enter": {
        const lo = Math.min(v1, v2);
        const hi = Math.max(v1, v2);
        return (prev < lo || prev > hi) && cur >= lo && cur <= hi;
      }
      case "exit": {
        const lo = Math.min(v1, v2);
        const hi = Math.max(v1, v2);
        return prev >= lo && prev <= hi && (cur < lo || cur > hi);
      }
      default:
        return false;
    }
  }
}
