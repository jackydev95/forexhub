import path from "node:path";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  parseCookies,
  readJsonBody,
  sendJson,
  startMicroserviceServer,
} from "@btf/shared";
import { AuthService } from "./application/AuthService.js";
import { JsonUserRepository } from "./infrastructure/persistence/JsonUserRepository.js";

const SERVICE_NAME = "auth-service";
const PORT = Number(process.env.PORT || 4001);
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), ".data");
const COOKIE_NAME = "btf_session";

const repo = new JsonUserRepository(path.join(DATA_DIR, "auth-users.json"));
const auth = new AuthService(repo);

function sessionCookie(token: string, maxAgeSec: number): string {
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

function getClientIp(req: import("node:http").IncomingMessage): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

startMicroserviceServer({
  serviceName: SERVICE_NAME,
  port: PORT,
  onShutdown: () => repo.flush(),
  handler: async ({ req, res, url, pathname, method, trace }) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_NAME];

    // Internal east-west mesh endpoint for session verification
    if (pathname === "/internal/auth/verify" && method === "GET") {
      const user = auth.authenticateToken(token);
      if (!user) throw new UnauthorizedError();
      return sendJson(res, 200, { user }, trace);
    }

    if (pathname === "/api/config" && method === "GET") {
      return sendJson(res, 200, auth.getConfig(), trace);
    }

    if (pathname === "/api/me" && method === "GET") {
      const user = auth.authenticateToken(token);
      if (!user) throw new UnauthorizedError();
      return sendJson(res, 200, { name: user.name, email: user.email, role: user.role }, trace);
    }

    if (pathname === "/api/login" && method === "POST") {
      const body = await readJsonBody<{ username?: string; password?: string }>(req);
      const { token: sessToken, user } = auth.login(
        body.username || "",
        body.password || "",
        getClientIp(req)
      );
      return sendJson(
        res,
        200,
        { ok: true, user: { name: user.name, email: user.email, role: user.role } },
        trace,
        { "Set-Cookie": sessionCookie(sessToken, 30 * 24 * 3600) }
      );
    }

    if (pathname === "/api/register" && method === "POST") {
      const body = await readJsonBody<{ username?: string; email?: string; password?: string }>(req);
      const out = auth.register(
        body.username || "",
        body.email || "",
        body.password || "",
        getClientIp(req)
      );
      return sendJson(res, 200, out, trace);
    }

    if (pathname === "/api/verify" && method === "GET") {
      const vt = url.searchParams.get("token") || "";
      const username = auth.verifyEmail(vt);
      if (!username) {
        res.writeHead(302, { Location: "/login.html?err=verify" });
        res.end();
        return;
      }
      res.writeHead(302, {
        Location: `/login.html?ok=verified&u=${encodeURIComponent(username)}`,
      });
      res.end();
      return;
    }

    if (pathname === "/api/logout" && method === "POST") {
      auth.logout(token);
      return sendJson(res, 200, { ok: true }, trace, {
        "Set-Cookie": sessionCookie("", 0),
      });
    }

    if ((pathname === "/api/forgot" || pathname === "/api/resend") && method === "POST") {
      await readJsonBody(req);
      return sendJson(res, 200, { ok: true }, trace);
    }

    if (pathname === "/api/password" && method === "POST") {
      const me = auth.authenticateToken(token);
      if (!me) throw new UnauthorizedError();
      const body = await readJsonBody<{ old?: string; new?: string }>(req);
      auth.changePassword(me.name, body.old || "", body.new || "");
      return sendJson(res, 200, { ok: true }, trace);
    }

    if (pathname.startsWith("/api/admin/")) {
      const me = auth.authenticateToken(token);
      if (!me) throw new UnauthorizedError();
      if (me.role !== "admin") throw new ForbiddenError();

      if (pathname === "/api/admin/users" && method === "GET") {
        return sendJson(res, 200, auth.listUsers(), trace);
      }
      if (pathname === "/api/admin/create" && method === "POST") {
        const body = await readJsonBody<{
          name: string;
          password?: string;
          email?: string;
          note?: string;
          role?: string;
        }>(req);
        return sendJson(res, 200, auth.adminCreateUser(body), trace);
      }
      if (pathname === "/api/admin/update" && method === "POST") {
        const body = await readJsonBody<{
          name: string;
          active?: boolean;
          verified?: boolean;
          role?: string;
          note?: string;
        }>(req);
        auth.adminUpdateUser(me.name, body);
        return sendJson(res, 200, { ok: true }, trace);
      }
      if (pathname === "/api/admin/reset" && method === "POST") {
        const body = await readJsonBody<{ name: string }>(req);
        return sendJson(res, 200, auth.adminResetPassword(body.name), trace);
      }
      if (pathname === "/api/admin/delete" && method === "POST") {
        const body = await readJsonBody<{ name: string }>(req);
        auth.adminDeleteUser(me.name, body.name);
        return sendJson(res, 200, { ok: true }, trace);
      }
    }

    throw new NotFoundError();
  },
});
