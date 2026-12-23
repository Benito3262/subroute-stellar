import type { NextRequest } from "next/server";

export function publicResourceUrl(request: NextRequest) {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host") || request.nextUrl.host;
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto = forwardedProto || (isLocal ? "http" : request.nextUrl.protocol.replace(":", "") || "https");
  return `${proto}://${host}${request.nextUrl.pathname}${request.nextUrl.search}`;
}
