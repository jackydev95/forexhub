# ForexHub — Multi-Broker Forex Terminal (Next.js + Microservices + Service Mesh)

Full-featured realtime Forex, Gold, Indices & Crypto charting platform rebuilt with **Next.js 15 (App Router)**, **5 independent Domain Microservices**, and a **Service Mesh** (Envoy v1.31 mTLS sidecars for Docker Compose + Istio CRDs for Kubernetes + Local Mesh Gateway for instant local development).

## Architecture Overview

```
Browser (Chart Terminal / Login / Register / Admin / Mesh Console)
   │
   ▼
apps/web (Next.js 15 App Router — :3000)
   │  /api/* BFF Proxy + Abort-Aware SSE Pass-through
   ▼
Service Mesh Ingress Gateway (Envoy :8080 / Istio IngressGateway)
   │  mTLS STRICT (SPIFFE X.509) + Retries + Circuit Breakers + Outlier Detection
   ├──► auth-service (:4001)         — Login, Register, Rate Limiting, Sessions, RBAC, Admin Users
   ├──► market-data-service (:4002)  — 36 Forex/CFD/Prop Brokers, OHLCV bars, Quotes, Hotlists, Live SSE ticks
   ├──► workspace-service (:4003)    — Persistent user settings, watchlists, drawings, custom Pine Scripts
   ├──► alert-service (:4004)        — Alert rules CRUD + live background evaluator polling market-data via mesh
   └──► community-service (:4005)    — Economic Calendar, Realtime Chat, Trading Ideas + chart screenshots
```

East-West service-to-service traffic (`workspace-service`, `alert-service`, `community-service` → `auth-service` and `alert-service` → `market-data-service`) routes strictly through each service's Envoy sidecar egress (`127.0.0.1:15001` in Docker / Istio sidecar in Kubernetes / Local Mesh Gateway `:8080` in local dev) with B3 distributed tracing headers (`x-request-id`, `x-b3-traceid`, `x-b3-spanid`).

## Key Features

- **36 Global Forex / CFD / Prop Brokers**: Exness, Exness Raw/Zero, IC Markets, XM, Pepperstone, OANDA, FBS, Tickmill, HFM, FXTM, Vantage, FP Markets, Eightcap, Octa, LiteFinance, RoboForex, JustMarkets, Admirals, FXCM, FOREX.com, IG Markets, Saxo Bank, Interactive Brokers, Swissquote, Dukascopy, AvaTrade, Axi, BlackBull, ThinkMarkets, CMC Markets, Plus500, eToro, FTMO, Funding Pips, The5ers, PrimeXBT.
- **Full Trading Terminal (`/`)**: TradingView Lightweight Charts v5, symbol & broker search, favorites, timeframes (`M1`–`MN1`), chart types, built-in technical indicators (`ƒx`), drawing tools with undo/redo, Bar Replay, Alerts, Strategy Tester, Pine Editor (`{ }`), Dark/Light themes, i18n, screenshot export, PWA support.
- **Right Sidebar Modules**: Watchlist, Alerts & Live Notifications, Hotlists (Gainers/Losers/Active/Volatile), Economic Calendar, Community Chat, Trading Ideas (with chart screenshots & likes), Data Window.
- **Auth & Admin**: `/login`, `/register`, `/admin`.
- **Service Mesh Observability (`/mesh`)**: Live microservice health, SPIFFE mTLS identities, circuit breaker states, request/retry/error counters, latency, and east-west traffic graph.

## Demo Accounts

- **Admin**: `admin` / `admin123456`
- **Trader**: `trader` / `trader123456`
- Open self-registration is enabled at `/register`.

## Quick Start

### 1. Local Development (Single Script)

```bash
./start-all.sh          # Dev mode (watch + hot reload)
./start-all.sh --prod   # Production mode
```

Open:
- Chart Terminal: `http://localhost:3000`
- Service Mesh Console: `http://localhost:3000/mesh`
- Login: `http://localhost:3000/login`
- Admin Panel: `http://localhost:3000/admin`

### 2. Full Envoy v1.31 mTLS Sidecar Mesh (Docker Compose)

```bash
./start-all.sh --docker
```

Generates a local Mesh Root CA + SPIFFE X.509 mTLS workload certificates in `mesh/certs/`, launches the Envoy Edge Gateway (`:8080`, admin `:9901`), Next.js frontend (`:3000`), and all 5 microservices each paired with its own Envoy mTLS sidecar container (`network_mode: "service:..."`).

### 3. Kubernetes + Istio Service Mesh

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/workloads.yaml
kubectl apply -f mesh/istio/
```

Includes `PeerAuthentication` (`STRICT` mTLS), `DestinationRule` (`ISTIO_MUTUAL` + outlier detection / circuit breakers), `VirtualService` (L7 routing, retries, infinite SSE stream timeout), `AuthorizationPolicy` (zero-trust SPIFFE RBAC), and `Telemetry`.

## Quality & Tests

```bash
pnpm build
pnpm typecheck
pnpm test
```
