export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESH_GATEWAY_URL = (
  process.env.MESH_GATEWAY_URL || "http://127.0.0.1:8080"
).replace(/\/$/, "");

export async function GET() {
  try {
    const res = await fetch(`${MESH_GATEWAY_URL}/mesh/topology`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      return Response.json(data);
    }
  } catch {
    // Fallback when running behind pure Envoy gateway (without local-mesh /mesh/topology endpoint)
  }

  const probe = async (name: string, path: string, identity: string) => {
    const t0 = Date.now();
    try {
      const r = await fetch(`${MESH_GATEWAY_URL}${path}`, { cache: "no-store" });
      return {
        name,
        endpoint: `${name}:15006 (Envoy mTLS Sidecar)`,
        healthy: r.status < 500,
        uptime: 0,
        mtlsIdentity: identity,
        prefixes: [path],
        circuitBreaker: "CLOSED",
        stats: {
          requests: 1,
          errors: 0,
          retries: 0,
          totalLatencyMs: Date.now() - t0,
          lastLatencyMs: Date.now() - t0,
          avgLatencyMs: Date.now() - t0,
          lastStatus: r.status,
        },
      };
    } catch {
      return {
        name,
        endpoint: `${name}:15006`,
        healthy: false,
        uptime: 0,
        mtlsIdentity: identity,
        prefixes: [path],
        circuitBreaker: "OPEN",
        stats: {
          requests: 0,
          errors: 1,
          retries: 0,
          totalLatencyMs: 0,
          lastLatencyMs: 0,
          avgLatencyMs: 0,
          lastStatus: 503,
        },
      };
    }
  };

  const services = await Promise.all([
    probe("auth-service", "/api/config", "spiffe://cluster.local/ns/bottradeforex/sa/auth-service"),
    probe("market-data-service", "/api/brokers", "spiffe://cluster.local/ns/bottradeforex/sa/market-data-service"),
    probe("workspace-service", "/api/store/settings", "spiffe://cluster.local/ns/bottradeforex/sa/workspace-service"),
    probe("alert-service", "/api/alerts", "spiffe://cluster.local/ns/bottradeforex/sa/alert-service"),
    probe("community-service", "/api/calendar", "spiffe://cluster.local/ns/bottradeforex/sa/community-service"),
  ]);

  return Response.json({
    mesh: {
      dataPlane: process.env.MESH_DATA_PLANE || "Envoy v1.31 Sidecar Mesh (mTLS STRICT)",
      controlPlane: "Istio (k8s) + Envoy Static mTLS Sidecars (Docker)",
      mtlsMode: "STRICT (SPIFFE X.509)",
      timestamp: Date.now(),
    },
    services,
    edges: [
      { from: "web-frontend", to: "envoy-gateway", protocol: "HTTP/1.1 + SSE", mtls: false },
      { from: "envoy-gateway", to: "auth-service", protocol: "HTTP/2 mTLS", mtls: true },
      { from: "envoy-gateway", to: "market-data-service", protocol: "HTTP/2 + SSE mTLS", mtls: true },
      { from: "envoy-gateway", to: "workspace-service", protocol: "HTTP/2 mTLS", mtls: true },
      { from: "envoy-gateway", to: "alert-service", protocol: "HTTP/2 mTLS", mtls: true },
      { from: "envoy-gateway", to: "community-service", protocol: "HTTP/2 mTLS", mtls: true },
      { from: "workspace-service", to: "auth-service", protocol: "East-West mTLS", mtls: true },
      { from: "alert-service", to: "auth-service", protocol: "East-West mTLS", mtls: true },
      { from: "alert-service", to: "market-data-service", protocol: "East-West mTLS", mtls: true },
      { from: "community-service", to: "auth-service", protocol: "East-West mTLS", mtls: true },
    ],
  });
}
