import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PROCESSES = [
  {
    name: "auth-svc",
    color: "\x1b[36m",
    cmd: "pnpm",
    args: ["--filter", "@btf/auth-service", "dev"],
    env: { PORT: "4001", DATA_DIR: path.join(root, ".data") },
  },
  {
    name: "market-svc",
    color: "\x1b[32m",
    cmd: "pnpm",
    args: ["--filter", "@btf/market-data-service", "dev"],
    env: { PORT: "4002" },
  },
  {
    name: "workspace-svc",
    color: "\x1b[35m",
    cmd: "pnpm",
    args: ["--filter", "@btf/workspace-service", "dev"],
    env: {
      PORT: "4003",
      DATA_DIR: path.join(root, ".data"),
      MESH_EGRESS_URL: "http://127.0.0.1:8080",
    },
  },
  {
    name: "alert-svc",
    color: "\x1b[33m",
    cmd: "pnpm",
    args: ["--filter", "@btf/alert-service", "dev"],
    env: {
      PORT: "4004",
      DATA_DIR: path.join(root, ".data"),
      MESH_EGRESS_URL: "http://127.0.0.1:8080",
    },
  },
  {
    name: "community-svc",
    color: "\x1b[34m",
    cmd: "pnpm",
    args: ["--filter", "@btf/community-service", "dev"],
    env: {
      PORT: "4005",
      DATA_DIR: path.join(root, ".data"),
      MESH_EGRESS_URL: "http://127.0.0.1:8080",
    },
  },
  {
    name: "mesh-gw",
    color: "\x1b[91m",
    cmd: "pnpm",
    args: ["--filter", "@btf/local-mesh", "dev"],
    env: { MESH_PORT: "8080" },
  },
  {
    name: "web-next",
    color: "\x1b[97m",
    cmd: "pnpm",
    args: ["--filter", "@btf/web", "dev"],
    env: { PORT: "3000", MESH_GATEWAY_URL: "http://127.0.0.1:8080" },
  },
];

const children = [];

function startProcess(spec) {
  const child = spawn(spec.cmd, spec.args, {
    cwd: root,
    env: { ...process.env, ...spec.env },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const prefix = `${spec.color}[${spec.name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (chunk) => {
      buf += chunk.toString("utf-8");
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || "";
      for (const line of lines) {
        if (line.trim()) out.write(prefix + line + "\n");
      }
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);

  child.on("exit", (code) => {
    process.stdout.write(`${prefix}exited with code ${code}\n`);
  });

  children.push(child);
}

console.log("\n🚀 Starting BotTradeForex Next.js + Microservices + Service Mesh...\n");
for (const spec of PROCESSES) {
  startProcess(spec);
}

function shutdown() {
  console.log("\nShutting down all services...");
  for (const c of children) {
    try {
      c.kill("SIGTERM");
    } catch {}
  }
  setTimeout(() => process.exit(0), 600);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
