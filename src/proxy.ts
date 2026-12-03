import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";


const SAFE_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);
const NON_DOCUMENT_DESTS = new Set(["image", "script", "style", "audio", "video", "font", "object", "embed"]);

function isLoopbackHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h === "[::1]" ||
    h === "127.0.0.1" ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)
  );
}

function originHostMatches(originHeader: string, requestHost: string): boolean {
  try {
    const origin = new URL(originHeader);
    const originHost = origin.host;
    if (originHost === requestHost) return true;
    if (isLoopbackHost(originHost) && isLoopbackHost(requestHost)) return true;
    return false;
  } catch {
    return false;
  }
}

function crossSiteResponse(request: NextRequest, reason: string): NextResponse {
  console.warn(
    `[proxy] refused cross-site ${request.method} ${request.nextUrl.pathname} — ${reason}`,
  );
  return NextResponse.json(
    {
      ok: false,
      error: `cross-site request refused (${reason}) — this API serves the app's own UI only`,
    },
    { status: 403 },
  );
}

export default function proxy(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api/")) return null;

  const method = request.method.toUpperCase();
  const mutating = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";

  const secFetchSite = request.headers.get("sec-fetch-site");
  const secFetchDest = request.headers.get("sec-fetch-dest") ?? "empty";
  const secFetchMode = request.headers.get("sec-fetch-mode") ?? "";

  if (secFetchSite != null) {
    if (!SAFE_FETCH_SITES.has(secFetchSite)) {
      return crossSiteResponse(request, `sec-fetch-site=${secFetchSite}`);
    }
    if (NON_DOCUMENT_DESTS.has(secFetchDest) && secFetchMode !== "navigate") {
      return null;
    }
    return null;
  }

  const origin = request.headers.get("origin");
  if (origin != null) {
    const host = request.headers.get("host") ?? request.nextUrl.host;
    if (origin === "null") {
      if (mutating) return crossSiteResponse(request, "origin=null (sandboxed)");
      return null;
    }
    if (!originHostMatches(origin, host)) {
      return crossSiteResponse(request, `origin=${origin} host=${host}`);
    }
    return null;
  }

  return null;
}

export const config = {
  matcher: ["/api/:path*"],
};
