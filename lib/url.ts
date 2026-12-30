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

/** Public IPv6 addresses are all in 2000::/3; 2002: can wrap a private IPv4 address. */
function isPrivateIPv6(ip: string): boolean {
  return !/^[23][0-9a-f]{3}:/i.test(ip) || /^2002:/i.test(ip);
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

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTS.has(hostname)) {
    throw new Error("Blocked hostname");
  }

  const literalIp = net.isIP(hostname);
  if (literalIp === 4 && isPrivateIPv4(hostname)) {
    throw new Error("Private IPv4 addresses are blocked");
  }
  if (literalIp === 6 && isPrivateIPv6(hostname)) {
    throw new Error("Private IPv6 addresses are blocked");
  }

  if (!literalIp) {
    const records = await dns.lookup(hostname, { all: true });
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

/** Follows redirects, checking every address on the way. `url` is the address that answered. */
export async function safeFetch(
  input: string,
  init: RequestInit = {},
  maxRedirects = 5,
): Promise<{ response: Response; url: string }> {
  let current = input;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    await assertSafeFetchUrl(current);
    const response = await fetch(current, { ...init, redirect: "manual" });
    const location = isRedirectStatus(response.status) ? response.headers.get("location") : null;
    if (!location) {
      if (response.url && response.url !== current) {
        await assertSafeFetchUrl(response.url);
      }
      return { response, url: current };
    }
    // Workers allow few open connections, so free this one
    await response.body?.cancel().catch(() => {});
    current = new URL(location, current).toString();
  }

  throw new Error(`Too many redirects (>${maxRedirects})`);
}
