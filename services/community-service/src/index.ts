import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  NotFoundError,
  UnauthorizedError,
  readJsonBody,
  sendJson,
  startMicroserviceServer,
  verifySessionViaMesh,
  type CalendarEvent,
} from "@btf/shared";
import { CommunityService, type CreateIdeaInput } from "./application/CommunityService.js";
import { JsonCommunityRepository } from "./infrastructure/persistence/JsonCommunityRepository.js";

const SERVICE_NAME = "community-service";
const PORT = Number(process.env.PORT || 4005);
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), ".data");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CALENDAR_FILE =
  process.env.CALENDAR_FILE || path.resolve(__dirname, "../data/calendar.json");

const repo = new JsonCommunityRepository(DATA_DIR);
const community = new CommunityService(repo);

interface CalendarPayload {
  updated: number;
  events: CalendarEvent[];
}

function loadCalendar(): CalendarPayload {
  try {
    const raw = fs.readFileSync(CALENDAR_FILE, "utf-8");
    const parsed = JSON.parse(raw) as CalendarPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    const delta = Math.abs(nowSec - parsed.updated) > 7 * 86400 ? nowSec - parsed.updated : 0;
    if (delta === 0) return parsed;
    return {
      updated: nowSec,
      events: parsed.events.map((e) => ({ ...e, t: e.t + delta })),
    };
  } catch {
    return { updated: Math.floor(Date.now() / 1000), events: [] };
  }
}

const calendarData = loadCalendar();

startMicroserviceServer({
  serviceName: SERVICE_NAME,
  port: PORT,
  onShutdown: () => repo.flush(),
  handler: async ({ req, res, url, pathname, method, trace }) => {
    if (pathname === "/api/calendar" && method === "GET") {
      return sendJson(res, 200, calendarData, trace);
    }

    if (pathname === "/api/ideas/img" && method === "GET") {
      const id = url.searchParams.get("id") || "";
      const fp = community.getIdeaImagePath(id);
      if (!fp) throw new NotFoundError();
      const buf = fs.readFileSync(fp);
      res.writeHead(200, {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=86400",
        "Content-Length": buf.length,
        "x-request-id": trace.requestId,
        "x-btf-service": SERVICE_NAME,
      });
      res.end(buf);
      return;
    }

    const user = await verifySessionViaMesh(req.headers.cookie, trace);
    if (!user) throw new UnauthorizedError();

    if (pathname === "/api/chat" && method === "GET") {
      const since = Number(url.searchParams.get("since") || "0");
      return sendJson(res, 200, community.getChatSince(since), trace);
    }

    if (pathname === "/api/chat/send" && method === "POST") {
      const body = await readJsonBody<{ text?: string }>(req);
      const message = community.sendChat(user.name, body.text || "");
      return sendJson(res, 200, { ok: true, message }, trace);
    }

    if (pathname === "/api/chat/delete" && method === "POST") {
      const body = await readJsonBody<{ id?: string }>(req);
      community.deleteChat(body.id || "", user.name, user.role === "admin");
      return sendJson(res, 200, { ok: true }, trace);
    }

    if (pathname === "/api/ideas" && method === "GET") {
      return sendJson(res, 200, community.listIdeas(user.name), trace);
    }

    if (pathname === "/api/ideas/new" && method === "POST") {
      const body = await readJsonBody<CreateIdeaInput>(req, 6 * 1024 * 1024);
      const { id } = community.createIdea(user.name, body);
      return sendJson(res, 200, { ok: true, id }, trace);
    }

    if (pathname === "/api/ideas/like" && method === "POST") {
      const body = await readJsonBody<{ id?: string }>(req);
      community.toggleIdeaLike(body.id || "", user.name);
      return sendJson(res, 200, { ok: true }, trace);
    }

    if (pathname === "/api/ideas/delete" && method === "POST") {
      const body = await readJsonBody<{ id?: string }>(req);
      community.deleteIdea(body.id || "", user.name, user.role === "admin");
      return sendJson(res, 200, { ok: true }, trace);
    }

    throw new NotFoundError();
  },
});
