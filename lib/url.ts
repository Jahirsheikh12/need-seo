import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  return (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80")
  );
}

function isRedirectStatus(status: number): boolean {
  return status >= 300 && status < 400;
}

export function normalizeUrl(raw: string): string {
  const input = raw.trim();
  const withProto = /^[a-z][a-z0-9+\-.]*:\/\//i.test(input) ? input : `https://${input}`;
  const parsed = new URL(withProto);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Username/password in URL is not allowed");
  }
  parsed.hash = "";
  if (!parsed.pathname) parsed.pathname = "/";
  return parsed.toString();
}

export async function assertSafeFetchUrl(url: string): Promise<void> {
  const parsed = new URL(url);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  }

  if (BLOCKED_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error("Blocked hostname");
  }

  const literalIp = net.isIP(parsed.hostname);
  if (literalIp === 4 && isPrivateIPv4(parsed.hostname)) {
    throw new Error("Private IPv4 addresses are blocked");
  }
  if (literalIp === 6 && isPrivateIPv6(parsed.hostname)) {
    throw new Error("Private IPv6 addresses are blocked");
  }

  if (!literalIp) {
    const records = await dns.lookup(parsed.hostname, { all: true });
    for (const record of records) {
      if (record.family === 4 && isPrivateIPv4(record.address)) {
        throw new Error("Resolved to private IPv4 address");
      }
      if (record.family === 6 && isPrivateIPv6(record.address)) {
        throw new Error("Resolved to private IPv6 address");
      }
    }
  }
}

export async function fetchWithSafeRedirects(
  input: string,
  init: RequestInit = {},
  maxRedirects = 5,
): Promise<Response> {
  let current = input;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    await assertSafeFetchUrl(current);
    const response = await fetch(current, { ...init, redirect: "manual" });
    if (!isRedirectStatus(response.status)) {
      if (response.url && response.url !== current) {
        await assertSafeFetchUrl(response.url);
      }
      return response;
    }

    const location = response.headers.get("location");
    if (!location) {
      return response;
    }

    current = new URL(location, current).toString();
  }

  throw new Error(`Too many redirects (>${maxRedirects})`);
}
