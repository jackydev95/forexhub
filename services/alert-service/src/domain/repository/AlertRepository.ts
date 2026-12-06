import type { AlertEventSrv, AlertRuleSrv } from "@btf/shared";

export interface AlertRepository {
  listAlertsByUser(user: string): AlertRuleSrv[];
  listAllActiveAlerts(): AlertRuleSrv[];
  saveAlert(alert: AlertRuleSrv): void;
  toggleAlert(user: string, id: string, active: boolean): boolean;
  deleteAlert(user: string, id: string): boolean;
  listEventsByUser(user: string, sinceMs?: number): AlertEventSrv[];
  appendEvent(event: AlertEventSrv): void;
  flush(): void;
}
