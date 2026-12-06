import http from "node:http";
import { AppError } from "./errors.js";
import { createLogger, type Logger } from "./logger.js";
import { extractTraceContext, sendJson } from "./mesh.js";
import type { MeshTraceContext } from "./types.js";

export interface HttpHandlerContext {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  url: URL;
  pathname: string;
  method: string;
  trace: MeshTraceContext;
  logger: Logger;
}

export interface MicroserviceServerOptions {
  serviceName: string;
  port: number;
  handler: (ctx: HttpHandlerContext) => Promise<void> | void;
  extraMetrics?: () => string;
  extraHealth?: () => Record<string, unknown>;
  onShutdown?: () => Promise<void> | void;
}

export function startMicroserviceServer(opts: MicroserviceServerOptions): http.Server {
  const logger = createLogger(opts.serviceName);
  let reqCount = 0;
  let errorCount = 0;

  const server = http.createServer(async (req, res) => {
    const start = Date.now();
    reqCount++;
    const trace = extractTraceContext(req.headers, opts.serviceName);
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;
    const method = req.method || "GET";

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");

    res.on("finish", () => {
      if (pathname === "/healthz" || pathname === "/readyz" || pathname === "/metrics") return;
      logger.info("http_request", {
        method,
        path: pathname,
        status: res.statusCode,
        durationMs: Date.now() - start,
        requestId: trace.requestId,
        traceId: trace.traceId,
      });
    });

    try {
      if (pathname === "/healthz" || pathname === "/readyz") {
        return sendJson(
          res,
          200,
          {
            status: "ok",
            service: opts.serviceName,
            uptime: Math.round(process.uptime()),
            ...(opts.extraHealth ? opts.extraHealth() : {}),
          },
          trace
        );
      }

      if (pathname === "/metrics") {
        const extra = opts.extraMetrics ? opts.extraMetrics() : "";
        const body =
          `# HELP btf_http_requests_total Total HTTP requests\n` +
          `# TYPE btf_http_requests_total counter\n` +
          `btf_http_requests_total{service="${opts.serviceName}"} ${reqCount}\n` +
          `# HELP btf_http_errors_total Total HTTP 5xx errors\n` +
          `# TYPE btf_http_errors_total counter\n` +
          `btf_http_errors_total{service="${opts.serviceName}"} ${errorCount}\n` +
          extra;
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(body);
        return;
      }

      await opts.handler({ req, res, url, pathname, method, trace, logger });
    } catch (err) {
      if (res.headersSent) return;
      if (err instanceof AppError) {
        return sendJson(res, err.status, { error: err.code, ...(err.extra || {}) }, trace);
      }
      errorCount++;
      const message = err instanceof Error ? err.message : "Internal error";
      logger.error("unhandled_error", {
        method,
        path: pathname,
        requestId: trace.requestId,
        error: message,
      });
      return sendJson(res, 500, { error: message }, trace);
    }
  });

  server.listen(opts.port, "0.0.0.0", () => {
    logger.info("service_started", { port: opts.port });
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("service_stopping", { signal });
    server.close(async () => {
      try {
        if (opts.onShutdown) await opts.onShutdown();
      } finally {
        logger.info("service_stopped");
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  return server;
}
