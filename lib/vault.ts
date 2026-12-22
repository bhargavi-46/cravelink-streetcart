import type { DishId, Match, Shop } from "./types";

/**
 * Swiggy Vault: on a buy-one-get-one deal, eat one today and bank the second as a 14-day token.
 * Offers here are samples on real nearby shops. Real ones would come from Swiggy's Food MCP.
 */
export const VAULT_DAYS = 14;
export const ADDON_PRICE = 60;
const DAY = 86_400_000;

export interface Token {
  id: string;
  code: string;
  dish: DishId;
  name: string;
  shop: Shop;
  price: number;
  madeAt: number;
  expires: number;
  state: "banked" | "redeemed" | "sent";
  from?: string;
  /** Redeemed with a drink added, the upsell the pitch counts on. */
  addon?: boolean;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** About one shop in three runs a BOGO on a dish it is known or likely to make. Same answer every time for the same shop. */
export const hasOffer = (m: Pick<Match, "shop" | "dish" | "fit">) => m.fit !== "ask" && hash(`${m.shop.id}|${m.dish}`) % 3 === 0;

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => LETTERS[n % LETTERS.length]).join("").replace(/^(.{4})/, "$1-");

export function mint(l: { dish: DishId; name: string; shop: Shop; price: number }, now = Date.now()): Token {
  return { id: crypto.randomUUID(), code: `SV-${code()}`, dish: l.dish, name: l.name, shop: l.shop, price: l.price, madeAt: now, expires: now + VAULT_DAYS * DAY, state: "banked" };
}
export const daysLeft = (t: Token, now = Date.now()) => Math.max(0, Math.ceil((t.expires - now) / DAY));
export const live = (t: Token, now = Date.now()) => t.state === "banked" && t.expires > now;

const KEY = "cravelink.vault";
export function loadVault(): Token[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Token[]; return Array.isArray(v) ? v.filter((t) => t?.code && t.shop) : []; } catch { return []; }
}
export function saveVault(v: Token[]) { try { localStorage.setItem(KEY, JSON.stringify(v.slice(0, 40))); } catch { /* storage off */ } }

/* A gift travels inside the link itself, so a friend on another phone can open it without an account. */
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
export function giftLink(t: Token, from: string) {
  const g = { c: t.code, d: t.dish, n: t.name, p: t.price, e: t.expires, f: from, s: { id: t.shop.id, name: t.shop.name, kind: t.shop.kind, street: t.shop.street, at: t.shop.at } };
  return `${location.origin}/classic?gift=${b64(JSON.stringify(g))}`;
}
export function readGift(param: string): Token | null {
  try {
    const g = JSON.parse(unb64(param)) as { c: string; d: string; n: string; p: number; e: number; f: string; s: Shop };
    if (!g.c || !g.s?.name || !(g.e > Date.now())) return null;
    return { id: crypto.randomUUID(), code: g.c, dish: g.d, name: g.n, shop: g.s, price: +g.p || 0, madeAt: Date.now(), expires: g.e, state: "banked", from: String(g.f || "A friend").slice(0, 24) };
  } catch { return null; }
}
export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** What one banked token is worth to Swiggy, as the model in the team's pitch describes it. Estimates. */
export function economics(tokens: Token[]) {
  const mine = tokens.filter((t) => !t.from);
  return {
    upfront: mine.reduce((s, t) => s + t.price, 0),
    waiting: tokens.filter((t) => live(t)).length,
    visits: tokens.filter((t) => t.state === "redeemed").length,
    addon: tokens.filter((t) => t.addon).length * ADDON_PRICE,
    shared: tokens.filter((t) => t.state === "sent").length,
  };
}
