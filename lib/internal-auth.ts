import type { NextRequest } from "next/server";

export function extractBearerOrHeaderToken(
  request: NextRequest,
  headerName: string,
): string | undefined {
  const headerValue = request.headers.get(headerName) ?? request.headers.get("authorization") ?? "";
  if (!headerValue) return undefined;
  if (headerValue.toLowerCase().startsWith("bearer ")) {
    return headerValue.slice(7).trim() || undefined;
  }
  return headerValue.trim() || undefined;
}
