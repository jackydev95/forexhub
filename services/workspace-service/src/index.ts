import path from "node:path";
import {
  NotFoundError,
  UnauthorizedError,
  readJsonBody,
  sendJson,
  startMicroserviceServer,
  verifySessionViaMesh,
} from "@btf/shared";
import { WorkspaceService } from "./application/WorkspaceService.js";
import { JsonWorkspaceRepository } from "./infrastructure/persistence/JsonWorkspaceRepository.js";

const SERVICE_NAME = "workspace-service";
const PORT = Number(process.env.PORT || 4003);
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), ".data");

const repo = new JsonWorkspaceRepository(path.join(DATA_DIR, "workspace-store.json"));
const workspace = new WorkspaceService(repo);

startMicroserviceServer({
  serviceName: SERVICE_NAME,
  port: PORT,
  onShutdown: () => repo.flush(),
  handler: async ({ req, res, pathname, method, trace }) => {
    if (!pathname.startsWith("/api/store/")) {
      throw new NotFoundError();
    }

    const user = await verifySessionViaMesh(req.headers.cookie, trace);
    if (!user) throw new UnauthorizedError();

    const key = decodeURIComponent(pathname.slice("/api/store/".length));

    if (method === "GET") {
      return sendJson(res, 200, workspace.get(user.name, key), trace);
    }

    if (method === "PUT" || method === "POST") {
      const body = await readJsonBody<unknown>(req, 10 * 1024 * 1024);
      workspace.save(user.name, key, body);
      return sendJson(res, 200, { ok: true }, trace);
    }

    throw new NotFoundError();
  },
});
