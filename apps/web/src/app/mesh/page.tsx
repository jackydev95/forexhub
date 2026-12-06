"use client";

import { useEffect, useState } from "react";

interface ServiceNode {
  name: string;
  endpoint: string;
  healthy: boolean;
  uptime: number;
  mtlsIdentity: string;
  prefixes: string[];
  circuitBreaker: "CLOSED" | "OPEN" | "HALF_OPEN";
  stats: {
    requests: number;
    errors: number;
    retries: number;
    avgLatencyMs: number;
    lastLatencyMs: number;
    lastStatus: number;
  };
}

interface MeshEdge {
  from: string;
  to: string;
  protocol: string;
  mtls: boolean;
}

interface TopologyResponse {
  mesh: {
    dataPlane: string;
    controlPlane: string;
    mtlsMode: string;
    timestamp: number;
  };
  services: ServiceNode[];
  edges: MeshEdge[];
}

export default function MeshDashboardPage() {
  const [data, setData] = useState<TopologyResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/mesh/topology", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as TopologyResponse;
        if (alive) {
          setData(json);
          setError("");
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Failed to query mesh");
      }
    };
    void load();
    const id = setInterval(() => void load(), 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const healthyCount = data ? data.services.filter((s) => s.healthy).length : 0;

  return (
    <div className="admin" style={{ maxWidth: 1120 }}>
      <div className="head">
        <div className="brand" style={{ fontSize: 18 }}>
          <img className="mark" src="/img/logo.svg" alt="ForexHub" />
          Forex<b>Hub</b>
        </div>
        <h2>Service Mesh &amp; Microservices Control Plane</h2>
        <span className="spacer" />
        <a href="/admin" style={{ marginRight: 14 }}>
          Admin
        </a>
        <a href="/">← Về Chart Terminal</a>
      </div>

      {error && <p className="err">Mesh Telemetry Error: {error}</p>}

      {data && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <div
              style={{
                background: "var(--panel)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: 14,
              }}
            >
              <div className="muted" style={{ fontSize: 12 }}>
                Data Plane
              </div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{data.mesh.dataPlane}</div>
            </div>
            <div
              style={{
                background: "var(--panel)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: 14,
              }}
            >
              <div className="muted" style={{ fontSize: 12 }}>
                Control Plane
              </div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{data.mesh.controlPlane}</div>
            </div>
            <div
              style={{
                background: "var(--panel)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: 14,
              }}
            >
              <div className="muted" style={{ fontSize: 12 }}>
                mTLS Policy
              </div>
              <div style={{ fontWeight: 700, marginTop: 4, color: "var(--up)" }}>
                {data.mesh.mtlsMode}
              </div>
            </div>
            <div
              style={{
                background: "var(--panel)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: 14,
              }}
            >
              <div className="muted" style={{ fontSize: 12 }}>
                Microservices Online
              </div>
              <div style={{ fontWeight: 700, marginTop: 4, fontSize: 18 }}>
                {healthyCount} / {data.services.length}
              </div>
            </div>
          </div>

          <h3>Microservices Mesh Inventory</h3>
          <div className="tbl" style={{ marginBottom: 24 }}>
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Circuit Breaker</th>
                  <th>SPIFFE mTLS Identity</th>
                  <th>Requests</th>
                  <th>Retries / Errors</th>
                  <th>Avg Latency</th>
                </tr>
              </thead>
              <tbody>
                {data.services.map((s) => (
                  <tr key={s.name}>
                    <td>
                      <b>{s.name}</b>
                      <div className="muted" style={{ fontSize: 11 }}>
                        {s.endpoint}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${s.healthy ? "ok" : "off"}`}>
                        {s.healthy ? "HEALTHY" : "UNREACHABLE"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${s.circuitBreaker === "CLOSED" ? "ok" : "off"}`}>
                        {s.circuitBreaker}
                      </span>
                    </td>
                    <td style={{ fontFamily: "monospace", fontSize: 11 }}>{s.mtlsIdentity}</td>
                    <td>{s.stats.requests}</td>
                    <td>
                      {s.stats.retries} / {s.stats.errors}
                    </td>
                    <td>{s.stats.avgLatencyMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>East-West &amp; North-South Mesh Traffic Graph</h3>
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Source Workload</th>
                  <th>Target Workload</th>
                  <th>Protocol</th>
                  <th>Encryption</th>
                </tr>
              </thead>
              <tbody>
                {data.edges.map((e, idx) => (
                  <tr key={idx}>
                    <td>
                      <b>{e.from}</b>
                    </td>
                    <td>
                      <b>{e.to}</b>
                    </td>
                    <td>{e.protocol}</td>
                    <td>
                      <span className={`badge ${e.mtls ? "ok" : ""}`}>
                        {e.mtls ? "mTLS STRICT" : "Ingress HTTP"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
