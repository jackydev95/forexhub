import path from "node:path";
import { fileURLToPath } from "node:url";
import { NotFoundError, ValidationError, sendJson, startMicroserviceServer } from "@btf/shared";
import { MarketEngine } from "./application/MarketEngine.js";
import { JsonBrokerCatalogRepository } from "./infrastructure/persistence/JsonBrokerCatalogRepository.js";

const SERVICE_NAME = "market-data-service";
const PORT = Number(process.env.PORT || 4002);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BROKERS_FILE =
  process.env.BROKERS_FILE || path.resolve(__dirname, "../data/brokers.json");

const catalogRepo = new JsonBrokerCatalogRepository(BROKERS_FILE);
const engine = new MarketEngine(catalogRepo);
engine.start();

let activeStreams = 0;

startMicroserviceServer({
  serviceName: SERVICE_NAME,
  port: PORT,
  extraHealth: () => ({ activeStreams }),
  extraMetrics: () =>
    `# HELP btf_sse_streams_active Active SSE streams\n` +
    `# TYPE btf_sse_streams_active gauge\n` +
    `btf_sse_streams_active{service="${SERVICE_NAME}"} ${activeStreams}\n`,
  onShutdown: () => engine.stop(),
  handler: ({ req, res, url, pathname, method, trace }) => {
    if (pathname === "/internal/market/prices" && method === "GET") {
      return sendJson(res, 200, { prices: engine.getAllLivePrices() }, trace);
    }

    if (pathname === "/api/brokers" && method === "GET") {
      return sendJson(res, 200, engine.getBrokers(), trace);
    }

    if (pathname === "/api/bars" && method === "GET") {
      const broker = url.searchParams.get("broker") || "exness";
      const symbol = url.searchParams.get("symbol") || "XAUUSD";
      const tf = url.searchParams.get("tf") || "M15";
      const bars = engine.getBars(broker, symbol, tf);
      return sendJson(res, 200, { symbol, tf, bars }, trace);
    }

    if (pathname === "/api/quotes" && method === "GET") {
      const raw = url.searchParams.get("s") || "";
      const pairs = raw
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => {
          const sep = item.includes("|") ? "|" : ":";
          const [broker, symbol] = item.split(sep);
          return { broker, symbol };
        })
        .filter((x) => x.broker && x.symbol);
      return sendJson(res, 200, engine.getQuotesBatch(pairs), trace);
    }

    if (pathname === "/api/hot" && method === "GET") {
      const tab = url.searchParams.get("t") || "gainers";
      return sendJson(res, 200, engine.getHotlist(tab), trace);
    }

    if (pathname === "/api/stream" && method === "GET") {
      const broker = url.searchParams.get("broker");
      const symbol = url.searchParams.get("symbol");
      if (!broker || !symbol) {
        throw new ValidationError("Tham so khong hop le");
      }

      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
        "x-request-id": trace.requestId,
        "x-b3-traceid": trace.traceId,
        "x-btf-service": SERVICE_NAME,
      });
      res.write(": connected\n\n");

      activeStreams++;
      const unsub = engine.subscribe(broker, symbol, (quote) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(quote)}\n\n`);
        }
      });

      const keepAlive = setInterval(() => {
        if (!res.writableEnded) res.write(": ping\n\n");
      }, 15000);

      req.on("close", () => {
        clearInterval(keepAlive);
        unsub();
        activeStreams = Math.max(0, activeStreams - 1);
      });
      return;
    }

    throw new NotFoundError();
  },
});
