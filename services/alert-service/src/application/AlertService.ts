import crypto from "node:crypto";
import { ValidationError, type AlertEventSrv, type AlertRuleSrv } from "@btf/shared";
import type { AlertRepository } from "../domain/repository/AlertRepository.js";

const MAX_ALERTS_PER_USER = 50;

export class AlertService {
  constructor(private readonly repo: AlertRepository) {}

  listForUser(username: string): { alerts: AlertRuleSrv[]; events: AlertEventSrv[] } {
    return {
      alerts: this.repo.listAlertsByUser(username),
      events: this.repo.listEventsByUser(username, 0),
    };
  }

  listEventsSince(username: string, sinceMs: number): AlertEventSrv[] {
    return this.repo.listEventsByUser(username, sinceMs);
  }

  saveAlert(username: string, input: Partial<AlertRuleSrv>): AlertRuleSrv {
    const existing = this.repo.listAlertsByUser(username);
    const prev = input.Id ? existing.find((x) => x.Id === input.Id) : undefined;
    if (!prev && existing.length >= MAX_ALERTS_PER_USER) {
      throw new ValidationError("Toi da 50 canh bao");
    }

    const rule: AlertRuleSrv = {
      Id: prev?.Id || crypto.randomBytes(6).toString("hex"),
      User: username,
      Broker: input.Broker || prev?.Broker || "exness",
      Symbol: input.Symbol || prev?.Symbol || "XAUUSD",
      Tf: input.Tf || prev?.Tf || "M15",
      Left: input.Left || "price",
      LeftLen: Number(input.LeftLen || 14),
      Op: input.Op || "cross",
      Right: input.Right || "value",
      RightLen: Number(input.RightLen || 50),
      Value: Number(input.Value ?? 0),
      Value2: Number(input.Value2 ?? 0),
      Trigger: input.Trigger || "once",
      Expires: Number(input.Expires || 0),
      Email: Boolean(input.Email),
      Title: input.Title || `${input.Symbol || "XAUUSD"} Alert`,
      Message: (input.Message || "").slice(0, 500),
      Active: input.Active !== undefined ? Boolean(input.Active) : true,
      Created: prev?.Created || Math.floor(Date.now() / 1000),
      FiredCount: prev?.FiredCount || 0,
      LastFired: prev?.LastFired,
    };
    this.repo.saveAlert(rule);
    return rule;
  }

  toggleAlert(username: string, id: string, active: boolean): boolean {
    return this.repo.toggleAlert(username, id, active);
  }

  deleteAlert(username: string, id: string): boolean {
    return this.repo.deleteAlert(username, id);
  }
}
