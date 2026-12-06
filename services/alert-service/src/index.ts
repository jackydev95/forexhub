import path from "node:path";
import {
  NotFoundError,
  UnauthorizedError,
  readJsonBody,
  sendJson,
  startMicroserviceServer,
  verifySessionViaMesh,
  type AlertRuleSrv,
} from "@btf/shared";
import { AlertEvaluator } from "./application/AlertEvaluator.js";
import { AlertService } from "./application/AlertService.js";
import { JsonAlertRepository } from "./infrastructure/persistence/JsonAlertRepository.js";

const SERVICE_NAME = "alert-service";
const PORT = Number(process.env.PORT || 4004);
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), ".data");

const repo = new JsonAlertRepository(path.join(DATA_DIR, "alerts.json"));
const alertService = new AlertService(repo);
const evaluator = new AlertEvaluator(repo, SERVICE_NAME);
evaluator.start();

startMicroserviceServer({
  serviceName: SERVICE_NAME,
  port: PORT,
  onShutdown: () => {
    evaluator.stop();
    repo.flush();
  },
  handler: async ({ req, res, url, pathname, method, trace }) => {
    const user = await verifySessionViaMesh(req.headers.cookie, trace);
    if (!user) throw new UnauthorizedError();

    if (pathname === "/api/alerts" && method === "GET") {
      return sendJson(res, 200, alertService.listForUser(user.name), trace);
    }

    if (pathname === "/api/alerts/events" && method === "GET") {
      const since = Number(url.searchParams.get("since") || "0");
      return sendJson(res, 200, alertService.listEventsSince(user.name, since), trace);
    }

    if (pathname === "/api/alerts/save" && method === "POST") {
      const body = await readJsonBody<Partial<AlertRuleSrv>>(req);
      const alert = alertService.saveAlert(user.name, body);
      return sendJson(res, 200, { ok: true, alert }, trace);
    }

    if (pathname === "/api/alerts/toggle" && method === "POST") {
      const body = await readJsonBody<{ id?: string; active?: boolean }>(req);
      alertService.toggleAlert(user.name, body.id || "", Boolean(body.active));
      return sendJson(res, 200, { ok: true }, trace);
    }

    if (pathname === "/api/alerts/delete" && method === "POST") {
      const body = await readJsonBody<{ id?: string }>(req);
      alertService.deleteAlert(user.name, body.id || "");
      return sendJson(res, 200, { ok: true }, trace);
    }

    throw new NotFoundError();
  },
});
