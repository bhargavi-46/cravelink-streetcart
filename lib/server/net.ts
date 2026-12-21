import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const UA = "cravelink-prototype/1.0";

/** Loopback, private, link-local and other addresses a public link must never reach. */
function isPrivate(ip: string): boolean {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
  }
  const x = ip.toLowerCase();
  return !/^[23]/.test(x);
}

async function check(raw: string): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Only web links work here");
  if (u.port && u.port !== "80" && u.port !== "443") throw new Error("Unusual port");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(isPrivate)) throw new Error("Private address");
  return u;
}

/** Fetches a link someone pasted. Every redirect is checked again, and the body is cut off at maxBytes. */
export async function fetchPublic(raw: string, { maxBytes, accept, partial = false }: { maxBytes: number; accept: string; partial?: boolean }) {
  let url = raw;
  for (let hop = 0; hop < 5; hop++) {
    const u = await check(url);
    const res = await fetch(u, { redirect: "manual", headers: { "User-Agent": `Mozilla/5.0 (compatible; ${UA})`, Accept: accept, "Accept-Language": "en-IN,en;q=0.9,hi;q=0.7" }, signal: AbortSignal.timeout(9000) });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) { url = new URL(next, u).href; continue; }
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const parts: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      parts.push(value);
      if (size > maxBytes) { await reader.cancel(); if (partial) break; throw new Error("Too large"); }
    }
    return { url: u.href, type: res.headers.get("content-type") ?? "", body: Buffer.concat(parts) };
  }
  throw new Error("Too many redirects");
}

/** Asks one of the open data services we rely on. */
export async function askJson<T>(url: string, ms = 9000): Promise<T> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export const cached = (data: unknown, seconds: number) => Response.json(data, { headers: { "Cache-Control": `public, max-age=300, s-maxage=${seconds}, stale-while-revalidate=${seconds}` } });
export const failed = (error: string, status = 502) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
