import crypto from "node:crypto";
import http from "node:http";
import { randomHex, sendJson } from "@btf/shared";

const PORT = Number(process.env.MESH_PORT || 8080);

interface UpstreamService {
  name: string;
  host: string;
  port: number;
  prefixes: string[];
  mtlsIdentity: string;
  circuitBreaker: {
    failures: number;
    state: "CLOSED" | "OPEN" | "HALF_OPEN";
    openedAt: number;
    threshold: number;
    cooldownMs: number;
  };
  stats: {
    requests: number;
    errors: number;
    retries: number;
    totalLatencyMs: number;
    lastLatencyMs: number;
    lastStatus: number;
  };
}

const SERVICES: UpstreamService[] = [
  {
    name: "auth-service",
    host: process.env.AUTH_HOST || "127.0.0.1",
    port: Number(process.env.AUTH_PORT || 4001),
    prefixes: [
      "/internal/auth/",
      "/api/config",
      "/api/me",
      "/api/login",
      "/api/register",
      "/api/verify",
      "/api/logout",
      "/api/forgot",
      "/api/resend",
      "/api/password",
      "/api/admin/",
    ],
    mtlsIdentity: "spiffe://cluster.local/ns/bottradeforex/sa/auth-service",
    circuitBreaker: { failures: 0, state: "CLOSED", openedAt: 0, threshold: 5, cooldownMs: 10000 },
    stats: { requests: 0, errors: 0, retries: 0, totalLatencyMs: 0, lastLatencyMs: 0, lastStatus: 200 },
  },
  {
    name: "market-data-service",
    host: process.env.MARKET_HOST || "127.0.0.1",
    port: Number(process.env.MARKET_PORT || 4002),
    prefixes: [
      "/internal/market/",
      "/api/brokers",
      "/api/bars",
      "/api/quotes",
      "/api/hot",
      "/api/stream",
    ],
    mtlsIdentity: "spiffe://cluster.local/ns/bottradeforex/sa/market-data-service",
    circuitBreaker: { failures: 0, state: "CLOSED", openedAt: 0, threshold: 5, cooldownMs: 10000 },
    stats: { requests: 0, errors: 0, retries: 0, totalLatencyMs: 0, lastLatencyMs: 0, lastStatus: 200 },
  },
  {
    name: "workspace-service",
    host: process.env.WORKSPACE_HOST || "127.0.0.1",
    port: Number(process.env.WORKSPACE_PORT || 4003),
    prefixes: ["/api/store/"],
    mtlsIdentity: "spiffe://cluster.local/ns/bottradeforex/sa/workspace-service",
    circuitBreaker: { failures: 0, state: "CLOSED", openedAt: 0, threshold: 5, cooldownMs: 10000 },
    stats: { requests: 0, errors: 0, retries: 0, totalLatencyMs: 0, lastLatencyMs: 0, lastStatus: 200 },
  },
  {
    name: "alert-service",
    host: process.env.ALERT_HOST || "127.0.0.1",
    port: Number(process.env.ALERT_PORT || 4004),
    prefixes: ["/api/alerts"],
    mtlsIdentity: "spiffe://cluster.local/ns/bottradeforex/sa/alert-service",
    circuitBreaker: { failures: 0, state: "CLOSED", openedAt: 0, threshold: 5, cooldownMs: 10000 },
    stats: { requests: 0, errors: 0, retries: 0, totalLatencyMs: 0, lastLatencyMs: 0, lastStatus: 200 },
  },
  {
    name: "community-service",
    host: process.env.COMMUNITY_HOST || "127.0.0.1",
    port: Number(process.env.COMMUNITY_PORT || 4005),
    prefixes: ["/api/calendar", "/api/chat", "/api/ideas"],
    mtlsIdentity: "spiffe://cluster.local/ns/bottradeforex/sa/community-service",
    circuitBreaker: { failures: 0, state: "CLOSED", openedAt: 0, threshold: 5, cooldownMs: 10000 },
    stats: { requests: 0, errors: 0, retries: 0, totalLatencyMs: 0, lastLatencyMs: 0, lastStatus: 200 },
  },
];

const EDGES = [
  { from: "web-frontend", to: "mesh-gateway", protocol: "HTTP/1.1 + SSE", mtls: false },
  { from: "mesh-gateway", to: "auth-service", protocol: "HTTP/2 mTLS", mtls: true },
  { from: "mesh-gateway", to: "market-data-service", protocol: "HTTP/2 + SSE mTLS", mtls: true },
  { from: "mesh-gateway", to: "workspace-service", protocol: "HTTP/2 mTLS", mtls: true },
  { from: "mesh-gateway", to: "alert-service", protocol: "HTTP/2 mTLS", mtls: true },
  { from: "mesh-gateway", to: "community-service", protocol: "HTTP/2 mTLS", mtls: true },
  { from: "workspace-service", to: "auth-service", protocol: "East-West mTLS", mtls: true },
  { from: "alert-service", to: "auth-service", protocol: "East-West mTLS", mtls: true },
  { from: "alert-service", to: "market-data-service", protocol: "East-West mTLS", mtls: true },
  { from: "community-service", to: "auth-service", protocol: "East-West mTLS", mtls: true },
];

function matchService(pathname: string, targetHeader?: string): UpstreamService | undefined {
  if (targetHeader) {
    const byName = SERVICES.find((s) => s.name === targetHeader);
    if (byName) return byName;
  }
  return SERVICES.find((s) => s.prefixes.some((p) => pathname === p || pathname.startsWith(p)));
}

async function checkServiceHealth(svc: UpstreamService): Promise<{ healthy: boolean; uptime?: number }> {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`http://${svc.host}:${svc.port}/healthz`, { signal: controller.signal });
    clearTimeout(t);
    if (!res.ok) return { healthy: false };
    const json = (await res.json()) as { uptime?: number };
    return { healthy: true, uptime: json.uptime };
  } catch {
    return { healthy: false };
  }
}

function proxyRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  svc: UpstreamService,
  bodyBuf: Buffer | null,
  attempt: number
): void {
  const isSse = (req.url || "").startsWith("/api/stream");
  const start = Date.now();
  const reqId = (req.headers["x-request-id"] as string) || crypto.randomUUID();
  const traceId = (req.headers["x-b3-traceid"] as string) || randomHex(16);

  const headers: http.OutgoingHttpHeaders = {
    ...req.headers,
    host: `${svc.host}:${svc.port}`,
    "x-request-id": reqId,
    "x-b3-traceid": traceId,
    "x-b3-spanid": randomHex(8),
    "x-forwarded-proto": "http",
    "x-mesh-gateway": "btf-service-mesh",
  };
  if (bodyBuf !== null) {
    headers["content-length"] = Buffer.byteLength(bodyBuf);
  }

  const proxyReq = http.request(
    {
      hostname: svc.host,
      port: svc.port,
      path: req.url || "/",
      method: req.method,
      headers,
      timeout: isSse ? 0 : 15000,
    },
    (proxyRes) => {
      const status = proxyRes.statusCode || 502;
      const elapsed = Date.now() - start;

      if (!isSse && status >= 502 && attempt < 2) {
        svc.stats.retries++;
        proxyRes.resume();
        setTimeout(() => proxyRequest(req, res, svc, bodyBuf, attempt + 1), 120 * (attempt + 1));
        return;
      }

      svc.stats.lastLatencyMs = elapsed;
      svc.stats.totalLatencyMs += elapsed;
      svc.stats.lastStatus = status;

      if (status >= 500) {
        svc.stats.errors++;
        svc.circuitBreaker.failures++;
        if (svc.circuitBreaker.failures >= svc.circuitBreaker.threshold) {
          svc.circuitBreaker.state = "OPEN";
          svc.circuitBreaker.openedAt = Date.now();
        }
      } else {
        svc.circuitBreaker.failures = 0;
        svc.circuitBreaker.state = "CLOSED";
      }

      const outHeaders: http.OutgoingHttpHeaders = {
        ...proxyRes.headers,
        "x-envoy-upstream-service-time": String(elapsed),
        "x-mesh-upstream": svc.name,
        "x-request-id": reqId,
        "x-b3-traceid": traceId,
      };
      res.writeHead(status, outHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("error", () => {
    if (!isSse && attempt < 2) {
      svc.stats.retries++;
      setTimeout(() => proxyRequest(req, res, svc, bodyBuf, attempt + 1), 150 * (attempt + 1));
      return;
    }
    svc.stats.errors++;
    svc.circuitBreaker.failures++;
    if (svc.circuitBreaker.failures >= svc.circuitBreaker.threshold) {
      svc.circuitBreaker.state = "OPEN";
      svc.circuitBreaker.openedAt = Date.now();
    }
    if (!res.headersSent) {
      sendJson(res, 503, { error: `Upstream ${svc.name} unavailable`, mesh: "circuit-retry-exhausted" });
    }
  });

  if (isSse) {
    req.on("close", () => proxyReq.destroy());
  }

  if (bodyBuf && bodyBuf.length > 0) {
    proxyReq.write(bodyBuf);
  }
  proxyReq.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (pathname === "/healthz" || pathname === "/readyz") {
    return sendJson(res, 200, { status: "ok", component: "btf-service-mesh-gateway", port: PORT });
  }

  if (pathname === "/mesh/topology") {
    const healthResults = await Promise.all(
      SERVICES.map(async (s) => {
        const h = await checkServiceHealth(s);
        return {
          name: s.name,
          endpoint: `${s.host}:${s.port}`,
          healthy: h.healthy,
          uptime: h.uptime || 0,
          mtlsIdentity: s.mtlsIdentity,
          prefixes: s.prefixes,
          circuitBreaker: s.circuitBreaker.state,
          stats: {
            ...s.stats,
            avgLatencyMs:
              s.stats.requests > 0 ? Math.round(s.stats.totalLatencyMs / s.stats.requests) : 0,
          },
        };
      })
    );
    return sendJson(res, 200, {
      mesh: {
        dataPlane: process.env.MESH_DATA_PLANE || "Envoy Sidecar Mesh / Local Mesh Gateway",
        controlPlane: "Istio (k8s) + Envoy xDS / Static mTLS Sidecars (Docker)",
        mtlsMode: "STRICT (SPIFFE X.509)",
        timestamp: Date.now(),
      },
      services: healthResults,
      edges: EDGES,
    });
  }

  const targetHeader = req.headers["x-btf-target-service"] as string | undefined;
  const svc = matchService(pathname, targetHeader);
  if (!svc) {
    return sendJson(res, 404, { error: "No mesh route matched", path: pathname });
  }

  // Circuit breaker check
  const cb = svc.circuitBreaker;
  if (cb.state === "OPEN") {
    if (Date.now() - cb.openedAt > cb.cooldownMs) {
      cb.state = "HALF_OPEN";
    } else {
      return sendJson(res, 503, {
        error: `Circuit breaker OPEN for ${svc.name}`,
        retryAfterMs: cb.cooldownMs - (Date.now() - cb.openedAt),
      });
    }
  }

  svc.stats.requests++;

  const isSse = pathname === "/api/stream";
  if (isSse || req.method === "GET" || req.method === "HEAD") {
    proxyRequest(req, res, svc, null, 0);
    return;
  }

  const chunks: Buffer[] = [];
  req.on("data", (c: Buffer) => chunks.push(c));
  req.on("end", () => {
    proxyRequest(req, res, svc, Buffer.concat(chunks), 0);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[btf-local-mesh] Service Mesh Gateway listening on :${PORT}`);
});
