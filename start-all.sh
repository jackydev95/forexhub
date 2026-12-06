#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

MODE="${1:-local}"

usage() {
  cat <<'EOF'
Usage: ./start-all.sh [mode]

Modes:
  local     (default) Run all 5 microservices + Local Service Mesh Gateway + Next.js dev server
  --prod    Build (if needed) and run all 5 microservices + Mesh Gateway + Next.js in production mode
  --docker  Generate mTLS certs and launch full Envoy v1.31 Sidecar Mesh via Docker Compose
  -h|--help Show this help
EOF
}

case "$MODE" in
  -h|--help)
    usage
    exit 0
    ;;
  --docker)
    echo "🔐 Generating mTLS workload certificates..."
    bash "$ROOT_DIR/mesh/certs/generate-certs.sh"
    echo "🐳 Starting full Envoy Sidecar Service Mesh via Docker Compose..."
    exec docker compose up --build
    ;;
esac

if ! command -v pnpm >/dev/null 2>&1; then
  echo "❌ pnpm is required. Install with: corepack enable && corepack prepare pnpm@10.33.2 --activate"
  exit 1
fi

if [ ! -d "$ROOT_DIR/node_modules" ]; then
  echo "📦 Installing workspace dependencies..."
  pnpm install
fi

if [ ! -d "$ROOT_DIR/packages/shared/dist" ]; then
  echo "🔨 Building @btf/shared..."
  pnpm --filter @btf/shared build
fi

mkdir -p "$ROOT_DIR/.data"

if [ "$MODE" = "--prod" ]; then
  echo "🔨 Building all microservices, mesh gateway, and Next.js..."
  pnpm build

  PIDS=()
  cleanup() {
    echo ""
    echo "🛑 Stopping all ForexHub services..."
    for pid in "${PIDS[@]:-}"; do
      kill "$pid" 2>/dev/null || true
    done
    wait 2>/dev/null || true
  }
  trap cleanup INT TERM EXIT

  echo "🚀 Starting all services in production mode..."
  PORT=4001 DATA_DIR="$ROOT_DIR/.data" node "$ROOT_DIR/services/auth-service/dist/index.js" & PIDS+=($!)
  PORT=4002 node "$ROOT_DIR/services/market-data-service/dist/index.js" & PIDS+=($!)
  PORT=4003 DATA_DIR="$ROOT_DIR/.data" MESH_EGRESS_URL="http://127.0.0.1:8080" node "$ROOT_DIR/services/workspace-service/dist/index.js" & PIDS+=($!)
  PORT=4004 DATA_DIR="$ROOT_DIR/.data" MESH_EGRESS_URL="http://127.0.0.1:8080" node "$ROOT_DIR/services/alert-service/dist/index.js" & PIDS+=($!)
  PORT=4005 DATA_DIR="$ROOT_DIR/.data" MESH_EGRESS_URL="http://127.0.0.1:8080" node "$ROOT_DIR/services/community-service/dist/index.js" & PIDS+=($!)
  MESH_PORT=8080 node "$ROOT_DIR/mesh/local-mesh-proxy/dist/index.js" & PIDS+=($!)
  (cd "$ROOT_DIR/apps/web" && PORT=3000 MESH_GATEWAY_URL="http://127.0.0.1:8080" pnpm start) & PIDS+=($!)

  for _ in $(seq 1 30); do
    if curl -sf http://127.0.0.1:3000/api/config >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done

  echo ""
  echo "✅ ForexHub is running!"
  echo "   Chart Terminal : http://localhost:3000"
  echo "   Service Mesh   : http://localhost:3000/mesh"
  echo "   Login          : http://localhost:3000/login  (admin / admin123456 | trader / trader123456)"
  echo "   Admin Panel    : http://localhost:3000/admin"
  echo "   Mesh Gateway   : http://localhost:8080/mesh/topology"
  echo ""
  echo "Press Ctrl+C to stop all services."
  wait
else
  echo "🚀 Starting ForexHub (5 Microservices + Service Mesh Gateway + Next.js)..."
  echo "   Chart Terminal : http://localhost:3000"
  echo "   Service Mesh   : http://localhost:3000/mesh"
  echo "   Demo Accounts  : admin / admin123456 | trader / trader123456"
  echo ""
  exec node "$ROOT_DIR/scripts/dev-all.mjs"
fi
