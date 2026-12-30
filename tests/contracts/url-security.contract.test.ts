import { afterEach, describe, expect, it } from "bun:test";
import { assertSafeFetchUrl, safeFetch, normalizeUrl } from "../../lib/url";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("url security contracts", () => {
  it("normalizes missing protocol to https", () => {
    const value = normalizeUrl("example.com/path");
    expect(value).toBe("https://example.com/path");
  });

  it("rejects unsupported protocols and credentialed URLs", () => {
    expect(() => normalizeUrl("ftp://example.com")).toThrow("Only HTTP and HTTPS URLs are allowed");
    expect(() => normalizeUrl("https://user:pass@example.com")).toThrow("Username/password in URL is not allowed");
  });

  it("blocks localhost and private address targets", async () => {
    await expect(assertSafeFetchUrl("http://127.0.0.1/test")).rejects.toThrow("Blocked hostname");
    await expect(assertSafeFetchUrl("http://10.1.2.3/test")).rejects.toThrow("Private IPv4 addresses are blocked");
  });

  it("blocks private addresses in every IPv6 form, and allows public ones", async () => {
    for (const ip of ["::1", "::", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "fd00::1", "fe90::1", "64:ff9b::a00:1", "2002:7f00:1::"]) {
      await expect(assertSafeFetchUrl(`http://[${ip}]/`)).rejects.toThrow(/Blocked hostname|Private IPv6/);
    }
    await assertSafeFetchUrl("https://[2606:4700:4700::1111]/");
  });

  it("follows safe redirects and forces manual redirect mode", async () => {
    const calls: Array<{ url: string; redirect: RequestRedirect | undefined }> = [];
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, redirect: init?.redirect });
      if (url === "https://8.8.8.8/start") {
        return new Response(null, {
          status: 302,
          headers: { location: "https://1.1.1.1/final" },
        });
      }
      return new Response("ok", { status: 200 });
    }) as typeof fetch;

    const { response, url } = await safeFetch("https://8.8.8.8/start");
    expect(response.status).toBe(200);
    expect(url).toBe("https://1.1.1.1/final");
    expect(calls.length).toBe(2);
    expect(calls.every((call) => call.redirect === "manual")).toBe(true);
  });

  it("blocks redirects that point to private hosts", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1/internal" },
      });
    }) as typeof fetch;

    await expect(safeFetch("https://8.8.8.8/start")).rejects.toThrow("Blocked hostname");
    expect(calls).toBe(1);
  });
});
