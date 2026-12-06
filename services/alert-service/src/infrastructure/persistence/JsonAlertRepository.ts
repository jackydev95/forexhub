import { JsonFileStore, type AlertEventSrv, type AlertRuleSrv } from "@btf/shared";
import type { AlertRepository } from "../../domain/repository/AlertRepository.js";

interface AlertDbState {
  alerts: AlertRuleSrv[];
  events: AlertEventSrv[];
}

export class JsonAlertRepository implements AlertRepository {
  private readonly store: JsonFileStore<AlertDbState>;

  constructor(filePath: string) {
    this.store = new JsonFileStore<AlertDbState>(filePath, {
      alerts: [],
      events: [],
    });
  }

  listAlertsByUser(user: string): AlertRuleSrv[] {
    const u = user.toLowerCase();
    return this.store.get().alerts.filter((a) => a.User.toLowerCase() === u);
  }

  listAllActiveAlerts(): AlertRuleSrv[] {
    const nowSec = Math.floor(Date.now() / 1000);
    return this.store
      .get()
      .alerts.filter((a) => a.Active && (!a.Expires || a.Expires > nowSec));
  }

  saveAlert(alert: AlertRuleSrv): void {
    this.store.update((db) => {
      const idx = db.alerts.findIndex((x) => x.Id === alert.Id && x.User.toLowerCase() === alert.User.toLowerCase());
      if (idx === -1) db.alerts.unshift(alert);
      else db.alerts[idx] = alert;
    });
  }

  toggleAlert(user: string, id: string, active: boolean): boolean {
    const u = user.toLowerCase();
    let ok = false;
    this.store.update((db) => {
      const item = db.alerts.find((x) => x.Id === id && x.User.toLowerCase() === u);
      if (item) {
        item.Active = active;
        ok = true;
      }
    });
    return ok;
  }

  deleteAlert(user: string, id: string): boolean {
    const u = user.toLowerCase();
    let ok = false;
    this.store.update((db) => {
      const before = db.alerts.length;
      db.alerts = db.alerts.filter((x) => !(x.Id === id && x.User.toLowerCase() === u));
      ok = db.alerts.length < before;
    });
    return ok;
  }

  listEventsByUser(user: string, sinceMs = 0): AlertEventSrv[] {
    const u = user.toLowerCase();
    return this.store
      .get()
      .events.filter((e) => e.User.toLowerCase() === u && e.Time > sinceMs)
      .slice(-200);
  }

  appendEvent(event: AlertEventSrv): void {
    this.store.update((db) => {
      db.events.push(event);
      if (db.events.length > 1000) db.events = db.events.slice(-1000);
    });
  }

  flush(): void {
    this.store.flush();
  }
}
