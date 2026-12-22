import type { CityId } from "./catalog";

/**
 * Swiggy Vault: on a buy-one-get-one deal, eat one today and bank the second as a 14-day token.
 * A token can be redeemed once (in a bag or at the counter), sent to a friend once, or left to expire.
 * Pure functions: every change returns a new list, and refuses anything that would double-spend a token.
 */
export const VAULT_DAYS = 14;
export const ADDON_PRICE = 60;
const DAY = 86_400_000;

export type TokenState = "banked" | "in-bag" | "redeemed" | "sent" | "void";

export interface VaultToken {
  /** Unique code printed under the QR, like SV-7KQ2-M9XA. */
  id: string;
  dishId: string;
  name: string;
  image: string;
  emoji: string;
  restaurantId: string;
  restaurant: string;
  city: CityId;
  /** Menu price of the banked dish, already paid for. */
  value: number;
  channel: "food" | "dineout";
  /** The order that paid for it. */
  orderId: string;
  mintedAt: number;
  expiresAt: number;
  state: TokenState;
  /** Set when the token arrived as a gift. */
  from?: string;
  /** Who it was sent to, when sent. */
  sentTo?: string;
  redemption?: { id: string; at: number; how: "bag" | "counter"; addon: boolean; orderId?: string };
  voidReason?: string;
}

export type Result = { ok: true; tokens: VaultToken[] } | { ok: false; error: string };

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** A fresh code. `random` is injectable so tests can force a clash. */
export function newCode(prefix: string, taken: Set<string>, random: () => number = Math.random): string {
  for (let tries = 0; tries < 50; tries++) {
    const chars = Array.from({ length: 8 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
    const code = `${prefix}-${chars.slice(0, 4)}-${chars.slice(4)}`;
    if (!taken.has(code)) return code;
  }
  throw new Error("Could not make a unique code");
}

export type Bankable = Pick<VaultToken, "dishId" | "name" | "image" | "emoji" | "restaurantId" | "restaurant" | "city" | "value" | "channel"> & { quantity: number };

/** One token for each banked item of each line. */
export function mintTokens(existing: VaultToken[], lines: Bankable[], orderId: string, now: number, random?: () => number): VaultToken[] {
  const taken = new Set(existing.map((token) => token.id));
  const minted: VaultToken[] = [];
  for (const line of lines) {
    for (let i = 0; i < line.quantity; i++) {
      const id = newCode("SV", taken, random);
      taken.add(id);
      minted.push({ dishId: line.dishId, name: line.name, image: line.image, emoji: line.emoji, restaurantId: line.restaurantId, restaurant: line.restaurant, city: line.city, value: line.value, channel: line.channel, id, orderId, mintedAt: now, expiresAt: now + VAULT_DAYS * DAY, state: "banked" });
    }
  }
  return minted;
}

export const expired = (token: VaultToken, now: number) => now >= token.expiresAt;
export const daysLeft = (token: VaultToken, now: number) => Math.max(0, Math.ceil((token.expiresAt - now) / DAY));
/** Banked, or held in a bag, and not yet expired. */
export const usable = (token: VaultToken, now: number) => (token.state === "banked" || token.state === "in-bag") && !expired(token, now);

export function statusOf(token: VaultToken, now: number): "ready" | "in-bag" | "redeemed" | "sent" | "expired" | "void" {
  if (token.state === "redeemed" || token.state === "sent" || token.state === "void") return token.state;
  if (expired(token, now)) return "expired";
  return token.state === "in-bag" ? "in-bag" : "ready";
}

const change = (tokens: VaultToken[], id: string, edit: (token: VaultToken) => VaultToken | string): Result => {
  const token = tokens.find((item) => item.id === id);
  if (!token) return { ok: false, error: "That token isn’t in your Vault" };
  const next = edit(token);
  if (typeof next === "string") return { ok: false, error: next };
  return { ok: true, tokens: tokens.map((item) => (item.id === id ? next : item)) };
};

const why = (token: VaultToken, now: number): string | null => {
  if (token.state === "redeemed") return `Already redeemed${token.redemption ? ` (${token.redemption.id})` : ""}`;
  if (token.state === "sent") return `Already sent${token.sentTo ? ` to ${token.sentTo}` : ""}`;
  if (token.state === "void") return token.voidReason ?? "This token was cancelled";
  if (expired(token, now)) return "This token has expired";
  return null;
};

/** Holds a token in the bag, so it can't be added twice or sent while it waits. */
export function reserve(tokens: VaultToken[], id: string, now: number): Result {
  return change(tokens, id, (token) => why(token, now) ?? (token.state === "in-bag" ? "Already in your bag" : { ...token, state: "in-bag" }));
}

/** Gives a held token back when its line leaves the bag. */
export function release(tokens: VaultToken[], id: string): VaultToken[] {
  return tokens.map((token) => (token.id === id && token.state === "in-bag" ? { ...token, state: "banked" } : token));
}

/** Uses a token once. A second try is refused with the first redemption's ID. */
export function redeem(tokens: VaultToken[], id: string, how: "bag" | "counter", { now, redemptionId, addon = false, orderId }: { now: number; redemptionId: string; addon?: boolean; orderId?: string }): Result {
  return change(tokens, id, (token) => {
    const problem = why(token, now);
    if (problem) return problem;
    if (how === "bag" && token.state !== "in-bag") return "Add it to your bag first";
    if (how === "counter" && token.state === "in-bag") return "It’s in your bag: remove it there to collect at the counter";
    return { ...token, state: "redeemed", redemption: { id: redemptionId, at: now, how, addon, orderId } };
  });
}

/** Sends a token to a friend: it leaves this Vault for good. */
export function send(tokens: VaultToken[], id: string, to: string, now: number): Result {
  return change(tokens, id, (token) => {
    const problem = why(token, now);
    if (problem) return problem;
    if (token.state === "in-bag") return "It’s in your bag: remove it there first";
    if (token.from) return "A gift can’t be passed on again";
    return { ...token, state: "sent", sentTo: to.trim().slice(0, 24) || "a friend" };
  });
}

/** When the shop cancels, its banked tokens die with the order, and tokens it was redeeming come back. */
export function afterCancel(tokens: VaultToken[], orderId: string, restaurantId: string): VaultToken[] {
  return tokens.map((token) => {
    if (token.orderId === orderId && token.restaurantId === restaurantId && token.state === "banked") return { ...token, state: "void", voidReason: "The shop cancelled the order, and you were refunded" };
    if (token.redemption?.orderId === orderId && token.restaurantId === restaurantId && token.state === "redeemed") return { ...token, state: "banked", redemption: undefined };
    return token;
  });
}

/* A gift travels inside the link itself, so a friend on another phone can open it without an account. */
type Gift = Pick<VaultToken, "id" | "dishId" | "name" | "image" | "emoji" | "restaurantId" | "restaurant" | "city" | "value" | "channel" | "expiresAt"> & { from: string };

const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64 = (text: string) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0)));

export function giftParam(token: VaultToken, from: string): string {
  const gift: Gift = { id: token.id, dishId: token.dishId, name: token.name, image: token.image, emoji: token.emoji, restaurantId: token.restaurantId, restaurant: token.restaurant, city: token.city, value: token.value, channel: token.channel, expiresAt: token.expiresAt, from: from.trim().slice(0, 24) || "A friend" };
  return toBase64(JSON.stringify(gift));
}

/** Adds a gift from a link, once. Opening the same link again changes nothing. */
export function receiveGift(tokens: VaultToken[], param: string, now: number): Result {
  let gift: Gift;
  try {
    gift = JSON.parse(fromBase64(param)) as Gift;
  } catch {
    return { ok: false, error: "That gift link is broken" };
  }
  if (!gift?.id || !gift.name || !gift.restaurantId) return { ok: false, error: "That gift link is broken" };
  if (tokens.some((token) => token.id === gift.id)) return { ok: false, error: "This gift is already in your Vault" };
  if (now >= gift.expiresAt) return { ok: false, error: "This gift has expired" };
  const { from, ...rest } = gift;
  const token: VaultToken = { ...rest, value: Number(rest.value) || 0, orderId: "gift", mintedAt: now, state: "banked", from: String(from).slice(0, 24) };
  return { ok: true, tokens: [token, ...tokens] };
}

/**
 * What the Vault is worth to Swiggy, from the student's own tokens. Estimates for the pitch:
 * the full ticket is collected on day one, the second visit brings an add-on, and without the
 * Vault a solo student usually closes the app and the cart is lost.
 */
export function economics(tokens: VaultToken[], now: number) {
  const own = tokens.filter((token) => !token.from && token.state !== "void");
  const fullTicket = own.reduce((sum, token) => sum + token.value, 0);
  const secondVisits = tokens.filter((token) => token.state === "redeemed").length;
  const upsell = tokens.filter((token) => token.redemption?.addon).length * ADDON_PRICE;
  const float = tokens.filter((token) => !token.from && usable(token, now)).reduce((sum, token) => sum + token.value, 0);
  const breakage = own.filter((token) => statusOf(token, now) === "expired").reduce((sum, token) => sum + token.value, 0);
  const gifted = tokens.filter((token) => token.state === "sent").length;
  return { fullTicket, secondVisits, upsell, float, breakage, gifted, withVault: fullTicket + upsell, lostSoloCart: fullTicket };
}

export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
