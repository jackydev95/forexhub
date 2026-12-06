import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESH_GATEWAY_URL = (
  process.env.MESH_GATEWAY_URL || "http://127.0.0.1:8080"
).replace(/\/$/, "");

const FORWARDED_REQUEST_HEADERS = [
  "content-type",
  "cookie",
  "accept",
  "accept-language",
  "x-request-id",
  "x-b3-traceid",
  "x-b3-spanid",
  "x-forwarded-for",
  "user-agent",
] as const;

async function proxyToMesh(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path } = await context.params;
  const subPath = path.join("/");
  const search = req.nextUrl.search || "";
  const targetUrl = `${MESH_GATEWAY_URL}/api/${subPath}${search}`;

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const val = req.headers.get(name);
    if (val) headers.set(name, val);
  }
  headers.set("x-btf-source-service", "web-frontend");

  const isBodyMethod = req.method !== "GET" && req.method !== "HEAD";
  const body = isBodyMethod ? await req.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
      signal: req.signal,
    });

    const outHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === "transfer-encoding" || lower === "connection" || lower === "set-cookie") {
        return;
      }
      outHeaders.set(key, value);
    });

    const getSetCookie = (
      upstream.headers as unknown as { getSetCookie?: () => string[] }
    ).getSetCookie;
    if (typeof getSetCookie === "function") {
      for (const sc of getSetCookie.call(upstream.headers)) {
        outHeaders.append("set-cookie", sc);
      }
    } else {
      const sc = upstream.headers.get("set-cookie");
      if (sc) outHeaders.append("set-cookie", sc);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: outHeaders,
    });
  } catch (err) {
    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    const message = err instanceof Error ? err.message : "Mesh gateway unreachable";
    return Response.json(
      { error: "Mesh gateway unreachable", detail: message },
      { status: 503 }
    );
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyToMesh(req, ctx);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyToMesh(req, ctx);
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyToMesh(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyToMesh(req, ctx);
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return proxyToMesh(req, ctx);
}
