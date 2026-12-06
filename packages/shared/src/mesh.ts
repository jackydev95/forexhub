import crypto from "node:crypto";
import type http from "node:http";
import type { MeshTraceContext, UserSession } from "./types.js";

export function randomHex(bytes = 8): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function extractTraceContext(
  headers: http.IncomingHttpHeaders,
  serviceName: string
): MeshTraceContext {
  const get = (k: string) => {
    const v = headers[k];
    return Array.isArray(v) ? v[0] : v;
  };
  return {
    requestId: get("x-request-id") || crypto.randomUUID(),
    traceId: get("x-b3-traceid") || randomHex(16),
    spanId: randomHex(8),
    sourceService: serviceName,
  };
}

export function buildMeshHeaders(
  trace: MeshTraceContext,
  extra: Record<string, string> = {}
): Record<string, string> {
  return {
    "x-request-id": trace.requestId,
    "x-b3-traceid": trace.traceId,
    "x-b3-spanid": trace.spanId,
    "x-btf-source-service": trace.sourceService,
    ...extra,
  };
}

export function getAuthServiceUrl(): string {
  // In Envoy/Istio mesh, services call through their local sidecar egress or mesh DNS
  return (
    process.env.AUTH_SERVICE_MESH_URL ||
    process.env.MESH_EGRESS_URL ||
    "http://127.0.0.1:4001"
  );
}

export function getMarketServiceUrl(): string {
  return (
    process.env.MARKET_SERVICE_MESH_URL ||
    process.env.MESH_EGRESS_URL ||
    "http://127.0.0.1:4002"
  );
}

export async function verifySessionViaMesh(
  cookieHeader: string | undefined,
  trace: MeshTraceContext
): Promise<UserSession | null> {
  if (!cookieHeader) return null;
  const baseUrl = getAuthServiceUrl().replace(/\/$/, "");
  try {
    const res = await fetch(`${baseUrl}/internal/auth/verify`, {
      method: "GET",
      headers: buildMeshHeaders(trace, {
        cookie: cookieHeader,
        "x-btf-target-service": "auth-service",
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: UserSession };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export function sendJson(
  res: http.ServerResponse,
  status: number,
  body: unknown,
  trace?: MeshTraceContext,
  extraHeaders: Record<string, string> = {}
): void {
  const payload = JSON.stringify(body);
  const headers: Record<string, string | number> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(payload),
    ...extraHeaders,
  };
  if (trace) {
    headers["x-request-id"] = trace.requestId;
    headers["x-b3-traceid"] = trace.traceId;
    headers["x-btf-service"] = trace.sourceService;
  }
  res.writeHead(status, headers);
  res.end(payload);
}

export async function readJsonBody<T = Record<string, unknown>>(
  req: http.IncomingMessage,
  maxBytes = 5 * 1024 * 1024
): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf-8").trim();
      if (!raw) {
        resolve({} as T);
        return;
      }
      try {
        resolve(JSON.parse(raw) as T);
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}
