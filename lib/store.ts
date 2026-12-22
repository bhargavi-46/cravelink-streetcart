import { useSyncExternalStore } from "react";
import type { LinkInfo } from "@/app/api/link/route";
import { INGREDIENTS, customDish, getDish, givePhoto, type Ingredient } from "@/data/dishes";
import { loadImageUrl, openPicture, type Dropped } from "./intake";
import { createClient } from "./mcp/client";
import type { MenuItemSummary } from "./mcp/contract";
import { dishWord, learn } from "./mcp/sandbox";
import { findUrl, leftover, readCraving, readDishes, wantsVeg, type Craving } from "./parse";
import { dishPhoto, placeAt, placeForPin, placesNamed, shopsNear, type PlaceInfo, type RawShop } from "./open-data";
import { LANE_LIMIT_M, billFor, groupLines, laneScore, pickLane, planRoute } from "./plan";
import { matchesFor } from "./shops";
import type { CartLine, DishId, Match, Mode, Place, Setup, Shop, TraceEntry } from "./types";
import { ADDON_PRICE, giftLink, hasOffer, loadVault, mint, readGift, saveVault, whatsapp, type Token } from "./vault";

export interface Share { kind: "link" | "photo" | "voice" | "text" | "pick"; source: string; title: string; author?: string; image?: string; href?: string }
export interface Wish { id: number; who: string; dish: DishId }
export interface Lane { picks: { wish: Wish; match: Match }[]; spanM: number; fits: boolean; options: Record<DishId, Match[]> }
export interface Order { id: string; place: Place; lines: CartLine[]; total: number; stage: number; stops: Shop[]; riders: number; groceries: boolean; banked: number }
type View = "crave" | "street" | "order" | "vault";

export interface State {
  ready: boolean;
  place: Place | null;
  placeBusy: boolean;
  placeError: string | null;
  recent: PlaceInfo[];
  view: View;
  mode: Mode;
  share: Share | null;
  phase: "idle" | "reading" | "ask" | "ready";
  reading: string;
  note: string | null;
  error: string | null;
  cravings: Craving[];
  vegOnly: boolean;
  options: Record<DishId, Match[]>;
  path: "order" | "make";
  setup: Setup;
  wishes: Wish[];
  streetBusy: boolean;
  lane: Lane | null;
  cart: CartLine[];
  cartOpen: boolean;
  placing: boolean;
  orderError: string | null;
  order: Order | null;
  trace: TraceEntry[];
  traceOpen: boolean;
  vault: Token[];
  gift: Token | null;
}

const HOME: PlaceInfo = { name: "Diu", area: "Diu, Daman & Diu", pin: "362520", lat: 20.7144, lng: 70.9874 };
const initial: State = {
  ready: false, place: null, placeBusy: true, placeError: null, recent: [], view: "crave", mode: "sandbox",
  share: null, phase: "idle", reading: "", note: null, error: null, cravings: [], vegOnly: false, options: {}, path: "order", setup: "kitchen",
  wishes: [{ id: 1, who: "You", dish: "chicken-biryani" }, { id: 2, who: "Roommate", dish: "hakka-noodles" }, { id: 3, who: "Friend", dish: "cold-coffee" }],
  streetBusy: false, lane: null, cart: [], cartOpen: false, placing: false, orderError: null, order: null, trace: [], traceOpen: false, vault: [], gift: null,
};

let state = initial;
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useApp = () => useSyncExternalStore(subscribe, () => state, () => initial);
export const getState = () => state;

const client = createClient(() => state.mode, (e) => {
  const i = state.trace.findIndex((t) => t.id === e.id);
  set({ trace: i < 0 ? [...state.trace.slice(-60), e] : state.trace.map((t) => (t.id === e.id ? e : t)) });
});

/* A newer action makes older tickets stale, so late answers are dropped. */
let placeTicket = 0, craveTicket = 0, streetTicket = 0, orderTicket = 0, wishSeq = 10;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const toTop = () => requestAnimationFrame(() => window.scrollTo({ top: 0 }));

async function ask<T>(url: string): Promise<T> {
  const res = await fetch(url).catch(() => null);
  if (!res) throw new Error("You seem to be offline. Check your connection and try again");
  const j = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(j.error ?? "That didn’t work. Try again in a moment"), { final: res.status === 400 });
  return j;
}
/** Asks our server, and lets this browser ask the open service itself when the server is refused or slow. */
async function askEither<T>(url: string, direct: () => Promise<T>, after = 6000): Promise<T> {
  const server = ask<T>(url);
  const self = (async () => {
    const early = await Promise.race([server.then(() => "ok", (e: { final?: boolean }) => (e.final ? "final" : "failed")), new Promise<string>((ok) => setTimeout(ok, after, "slow"))]);
    if (early === "ok" || early === "final") return server;
    return direct();
  })();
  try { return await Promise.any([server, self]); } catch { return server; }
}

/* ---------- Place ---------- */

const KEY = "cravelink.v2";
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ recent: state.recent, setup: state.setup, cart: state.cart, at: state.place?.at })); } catch { /* private mode */ } };

export function start() {
  if (state.ready) return;
  let recent: PlaceInfo[] = [];
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { recent?: PlaceInfo[]; setup?: Setup; cart?: CartLine[] };
    recent = Array.isArray(s.recent) ? s.recent.filter((p) => p?.name && Number.isFinite(p.lat)) : [];
    set({ setup: s.setup ?? "kitchen", cart: Array.isArray(s.cart) ? s.cart : [] });
  } catch { /* start fresh */ }
  const vault = loadVault();
  const url = new URL(location.href), g = url.searchParams.get("gift");
  const gift = g ? readGift(g) : null;
  if (g) { url.searchParams.delete("gift"); history.replaceState(null, "", url); }
  if (gift && !vault.some((t) => t.code === gift.code)) vault.unshift(gift);
  set({ ready: true, recent, vault, gift, view: gift ? "vault" : state.view });
  if (gift) saveVault(vault);
  void setPlace(recent[0] ?? HOME, true);
}

export const searchPlaces = async (q: string) => (await askEither<{ places: PlaceInfo[] }>(`/api/place?q=${encodeURIComponent(q)}`, async () => { const pin = q.replace(/\s/g, ""); return { places: /^\d{6}$/.test(pin) ? await placeForPin(pin) : await placesNamed(q) }; })).places;
export function locate(): Promise<PlaceInfo> {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error("This browser can’t share your location. Type your pincode"));
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => askEither<{ places: PlaceInfo[] }>(`/api/place?lat=${c.latitude.toFixed(4)}&lng=${c.longitude.toFixed(4)}`, async () => ({ places: [await placeAt(+c.latitude.toFixed(4), +c.longitude.toFixed(4))] })).then((r) => ok(r.places[0]), no),
      () => no(new Error("Location is off for this site. Type your pincode instead")), { timeout: 10_000, maximumAge: 300_000 });
  });
}

const SHELF = "cravelink.shops";
/** Shops found once are kept on this device for a week, so a favourite place opens at once and survives an outage. */
async function shopsFor(lat: number, lng: number): Promise<RawShop[]> {
  const key = `${lat},${lng}`;
  let shelf: [string, number, RawShop[]][] = [];
  try { shelf = JSON.parse(localStorage.getItem(SHELF) ?? "[]"); } catch { /* start fresh */ }
  const had = shelf.find((x) => x[0] === key);
  if (had && Date.now() - had[1] < 604_800_000) return had[2];
  try {
    const { shops } = await askEither<{ shops: RawShop[] }>(`/api/shops?lat=${lat}&lng=${lng}`, async () => ({ shops: await shopsNear(lat, lng) }));
    if (shops.length) try { localStorage.setItem(SHELF, JSON.stringify([[key, Date.now(), shops], ...shelf.filter((x) => x[0] !== key)].slice(0, 6))); } catch { /* storage is full or off */ }
    return shops;
  } catch (e) { if (had) return had[2]; throw e; }
}

export async function setPlace(p: PlaceInfo, quiet = false) {
  const t = ++placeTicket;
  craveTicket++; streetTicket++; orderTicket++;
  const place: Place = { name: p.name, area: p.area, pin: p.pin, at: { lat: p.lat, lng: p.lng }, shops: [] };
  const moved = !quiet && !!state.place;
  const recent = [p, ...state.recent.filter((r) => r.name !== p.name || r.pin !== p.pin)].slice(0, 5);
  set({ place, placeBusy: true, placeError: null, recent, options: {}, lane: null, ...(moved ? { cart: [], cartOpen: false, order: null, view: state.view === "order" ? "crave" : state.view } : {}) });
  save();
  try {
    const shops = await shopsFor(+p.lat.toFixed(3), +p.lng.toFixed(3));
    if (t !== placeTicket) return;
    client.layer("nearby_shops", `Load real places around ${p.pin ?? p.name}`, { lat: p.lat, lng: p.lng, source: "OpenStreetMap" }, { shops: shops.length, nearest: shops.slice(0, 5).map((s) => s.name) });
    set({ place: { ...place, shops: shops.map((s) => ({ id: s.id, name: s.name, kind: s.kind, street: s.street, at: { lat: s.lat, lng: s.lng } })) }, placeBusy: false });
  } catch (e) {
    if (t !== placeTicket) return;
    set({ placeBusy: false, placeError: (e as Error).message });
    return;
  }
  if (state.cravings.length) void resolve(state.cravings);
  if (state.view === "street") void buildStreet();
}
export const retryPlace = () => { if (state.place) void setPlace({ ...state.place, ...state.place.at }, true); };
const untilPlace = async (t: number) => { while (state.placeBusy && t === craveTicket) await sleep(60); };

/* ---------- Screens ---------- */

export function setView(view: View) {
  set({ view, cartOpen: false });
  toTop();
  if (view === "street" && !state.lane && !state.streetBusy) void buildStreet();
}
export const openCart = () => set({ cartOpen: true, orderError: null });
export const closeCart = () => set({ cartOpen: false });
export const setTrace = (traceOpen: boolean) => set({ traceOpen });
export const setMode = (mode: Mode) => set({ mode });
export const setPath = (path: State["path"]) => set({ path });
export function setSetup(setup: Setup) { set({ setup }); save(); }
export const clearError = () => { if (state.error) set({ error: null }); };

/* ---------- CraveLink ---------- */

const dropImage = () => { if (state.share?.image?.startsWith("blob:")) URL.revokeObjectURL(state.share.image); };
export function goHome() {
  craveTicket++;
  dropImage();
  set({ view: "crave", share: null, phase: "idle", note: null, error: null, cravings: [], options: {}, path: "order", cartOpen: false });
  toTop();
}
function begin(share: Share, reading: string) {
  if (share.image !== state.share?.image) dropImage();
  set({ view: "crave", share, phase: "reading", reading, note: null, error: null, cravings: [], options: {}, vegOnly: false, path: "order" });
  toTop();
  return ++craveTicket;
}
const askFor = (note: string) => set({ phase: "ask", note });

/** Anything typed, spoken or pasted. A link is opened and read; plain words are searched. */
export async function submitText(raw: string, voice = false): Promise<void> {
  const text = raw.trim();
  if (!text) { set({ error: "Paste a link, drop a photo, or type a dish" }); return; }
  const link = findUrl(text);
  if (link) return submitLink(link, text.replace(link, " "));
  const parsed = readCraving(text);
  const t = begin({ kind: voice ? "voice" : "text", source: voice ? "You said" : "You typed", title: text }, "Finding it near you");
  client.layer("read_craving", "Understand the words", { text }, parsed);
  set({ vegOnly: parsed.vegOnly });
  if (!parsed.cravings.length) return askFor("Which dish should we look for?");
  if (t === craveTicket) await resolve(parsed.cravings);
}

async function submitLink(link: string, around: string) {
  const host = link.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  const t = begin({ kind: "link", source: host, title: "", href: /^https?:/i.test(link) ? link : `https://${link}` }, `Opening the link on ${host}`);
  let info: LinkInfo | null = null;
  let why = "";
  try { info = await ask<LinkInfo>(`/api/link?url=${encodeURIComponent(link)}`); } catch (e) { why = (e as Error).message; }
  if (t !== craveTicket) return;
  // The title is the best clue, then words typed beside the link, then the description and tags.
  const clues = [around, info?.title ?? "", info?.text ?? "", decodeURIComponent(link.split(/[?#]/)[0]).replace(/[-_/.]+/g, " ")];
  const found = clues.map((c) => readDishes(c)).find((c) => c.length) ?? [];
  client.layer("read_link", `Read the post on ${info?.site ?? host}`, { url: link }, info ? { title: info.title, about: info.text.slice(0, 280), dishes: found } : { error: why });
  const image = info?.image && !info.image.includes("i.ytimg.com") ? `/api/image?url=${encodeURIComponent(info.image)}` : info?.image;
  set({ share: { kind: "link", source: info?.site ?? host, title: info?.title ?? "", author: info?.author, image, href: state.share?.href }, vegOnly: wantsVeg(`${info?.title} ${around}`) });
  if (found.length) return resolve(found);
  askFor(info ? "The post doesn’t name the dish. What do you see in it?" : `${why}. Tell us the dish, or drop a screenshot here`);
}

/** Any picture or video, from a file, a paste, or another website. */
export async function submitDrop(d: Dropped): Promise<void> {
  if (!d.file && !d.imageUrl) return d.text ? submitText(d.text) : undefined;
  const t = begin({ kind: "photo", source: "Your photo", title: "" }, "Opening your photo");
  try {
    const blob = d.file ?? (await loadImageUrl(d.imageUrl!));
    const pic = await openPicture(blob);
    if (t !== craveTicket) { URL.revokeObjectURL(pic.url); return; }
    const found = readDishes(d.hint);
    client.layer("read_photo", "Open the photo and read any words that came with it", { type: blob.type || "unknown", kb: Math.round(blob.size / 1024), words: leftover(d.hint) }, { size: `${pic.width}×${pic.height}`, dishes: found });
    set({ share: { kind: "photo", source: "Your photo", title: "", image: pic.url } });
    if (found.length) { await resolve(found); return; }
    askFor("What’s in this photo?");
  } catch {
    if (t !== craveTicket) return;
    // Never a dead end: even a file the browser can't draw may carry the dish in its name.
    const found = readDishes(d.hint);
    if (found.length) { await resolve(found); return; }
    askFor("We can’t show that file, but tell us the dish and we’ll find it");
  }
}

export function pickDish(id: DishId) {
  const d = getDish(id);
  const keep = state.phase === "ask" && state.share;
  if (!keep) begin({ kind: "pick", source: "You picked", title: d.name, image: d.photo }, "Finding it near you");
  return resolve([{ dish: id, notes: [] }]);
}
export const pickWords = (words: string) => pickDish(readCraving(words).cravings[0]?.dish ?? customDish(words).id);
export function addCraving(id: DishId) {
  if (state.cravings.some((c) => c.dish === id) || state.cravings.length >= 3) return;
  void resolve([...state.cravings, { dish: id, notes: [] }]);
}
export function dropCraving(id: DishId) {
  const rest = state.cravings.filter((c) => c.dish !== id);
  if (!rest.length) { set({ cravings: [], phase: "ask", note: "What should we look for instead?" }); return; }
  void resolve(rest);
}

/** Photos for dishes outside our own list come from Wikipedia. */
async function fetchPhoto(id: DishId) {
  const d = getDish(id);
  if (d.photo) return;
  const p = await askEither<{ image?: string }>(`/api/dish?q=${encodeURIComponent(d.name)}`, () => dishPhoto(d.name)).catch(() => null);
  if (p?.image) { givePhoto(id, p.image); set({ cravings: [...state.cravings], wishes: [...state.wishes] }); }
}

async function findDish(place: Place, id: DishId): Promise<Match[]> {
  const where = { latitude: place.at.lat, longitude: place.at.lng };
  const local = matchesFor(place, id);
  local.forEach(learn);
  const res = await client.call<{ items: MenuItemSummary[] }>("food", "search_menu", { query: dishWord(id), ...where, ...(state.vegOnly ? { vegFilter: 1 as const } : {}) }, place, `Find ${getDish(id).name.toLowerCase()} near ${place.pin ?? place.name}`);
  if (res.source === "sandbox") return local;
  const d = getDish(id);
  return (res.data?.items ?? []).flatMap((i): Match[] => (i.inStock === 0 || !i.menu_item_id || !i.restaurant_id || !i.price ? [] : [{ dish: id, source: "live", fit: "sure", shop: { id: i.restaurant_id, name: i.restaurant_name ?? "Restaurant", kind: "restaurant", street: "" }, item: { id: i.menu_item_id, dish: id, name: i.name, price: i.price, veg: !!i.isVeg, prepMin: d.prep, temp: d.temp } }]));
}

async function resolve(cravings: Craving[]) {
  const t = ++craveTicket;
  set({ cravings, phase: "reading", reading: state.placeBusy ? `Loading places near ${state.place?.name ?? "you"}` : "Finding it near you", note: null });
  cravings.forEach((c) => void fetchPhoto(c.dish));
  await untilPlace(t);
  if (t !== craveTicket || !state.place) return;
  const place = state.place;
  const lists = await Promise.all(cravings.map((c) => findDish(place, c.dish)));
  if (t !== craveTicket) return;
  set({ phase: "ready", options: Object.fromEntries(cravings.map((c, i) => [c.dish, lists[i]])) });
}

/* ---------- Cart ---------- */

const foodLine = (m: Match, who?: string): CartLine => ({ key: `food:${m.item.id}`, kind: "food", name: m.item.name, price: m.item.price, qty: 1, veg: m.item.veg, prepMin: m.item.prepMin, temp: m.item.temp, itemId: m.item.id, dish: m.dish, shop: m.shop, who, bogo: !who && hasOffer(m) ? true : undefined });
const setCart = (cart: CartLine[], more: Partial<State> = {}) => { set({ cart, ...more }); save(); };
export function addMatch(m: Match) {
  learn(m);
  const key = `food:${m.item.id}`;
  const had = state.cart.some((l) => l.key === key);
  setCart(had ? state.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(l.qty + 1, 9) } : l)) : [...state.cart, foodLine(m)]);
}
export function setQty(key: string, qty: number) {
  const cart = qty < 1 ? state.cart.filter((l) => l.key !== key) : state.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, 9) } : l));
  setCart(cart, { cartOpen: cart.length ? state.cartOpen : false });
}
export const setBank = (key: string, bank: boolean) => setCart(state.cart.map((l) => (l.key === key ? { ...l, bank } : l)));

/* ---------- Vault ---------- */

const setVault = (vault: Token[], more: Partial<State> = {}) => { set({ vault, ...more }); saveVault(vault); };
/** Puts a banked item in the cart at no food cost, with an optional drink: the second visit the pitch is built on. */
export function redeem(id: string, addon: boolean) {
  const t = state.vault.find((x) => x.id === id);
  if (!t) return;
  const d = getDish(t.dish);
  const base = { kind: "food" as const, qty: 1, veg: d.veg, prepMin: d.prep, temp: d.temp, shop: t.shop, dish: t.dish, token: t.id };
  const lines: CartLine[] = [{ ...base, key: `vault:${t.id}`, name: t.name, detail: `from your Vault, ${t.code}`, price: 0, itemId: `vault_${t.code}` }];
  if (addon) lines.push({ ...base, token: undefined, key: `addon:${t.id}`, name: "A cold drink", detail: "added to your Vault visit", price: ADDON_PRICE, temp: "cold", veg: true, prepMin: 2, itemId: `addon_${t.id}`, dish: "cold-drink" });
  setCart([...state.cart.filter((l) => l.token !== t.id && l.key !== `addon:${t.id}`), ...lines], { cartOpen: true, orderError: null });
}
export function sendToken(id: string, from: string) {
  const t = state.vault.find((x) => x.id === id);
  if (!t) return "";
  const link = giftLink(t, from.trim() || "A friend");
  setVault(state.vault.map((x) => (x.id === id ? { ...x, state: "sent" } : x)), { cart: state.cart.filter((l) => l.token !== id && l.key !== `addon:${id}`) });
  save();
  return whatsapp(`${from.trim() || "Your friend"} sent you a ${t.name.toLowerCase()} from ${t.shop.name}, already paid for. Open it within ${Math.max(1, Math.ceil((t.expires - Date.now()) / 86_400_000))} days: ${link}`);
}
export const dropGift = () => set({ gift: null });
/** Adds a buy-one-get-one deal with the Vault switch already on, and shows the cart so the choice is visible. */
export function addDeal(m: Match) {
  addMatch(m);
  setCart(state.cart.map((l) => (l.key === `food:${m.item.id}` ? { ...l, bogo: true, bank: true } : l)), { cartOpen: true, orderError: null });
}
export const removeToken = (id: string) => setVault(state.vault.filter((t) => t.id !== id));
export const vaultOptions = (place: Place, dishes: DishId[]) => dishes.flatMap((d) => matchesFor(place, d, 14).filter(hasOffer).slice(0, 1));

export const ingredientsOf = (names: string[]): Ingredient[] => names.map((n) => INGREDIENTS.get(n)).filter((x) => !!x);
export function toggleIngredient(dish: DishId, i: Ingredient) {
  const key = `im:${i.name}`;
  if (state.cart.some((l) => l.key === key)) return setQty(key, 0);
  setCart([...state.cart, imLine(dish, i)]);
}
const imLine = (dish: DishId, i: Ingredient): CartLine => ({ key: `im:${i.name}`, kind: "im", name: i.name[0].toUpperCase() + i.name.slice(1), detail: i.size, price: i.price, qty: 1, veg: !/egg|chicken|mutton|fish|prawn|sausage/.test(i.name), prepMin: 0, temp: "hot", itemId: `spin_${i.name}`, dish });
export function addIngredients(dish: DishId, list: Ingredient[]) {
  const have = new Set(state.cart.map((l) => l.key));
  setCart([...state.cart, ...list.filter((i) => !have.has(`im:${i.name}`)).map((i) => imLine(dish, i))], { cartOpen: true });
}

/* ---------- StreetCart ---------- */

export function toStreet() {
  set({ wishes: state.cravings.map((c, i) => ({ id: ++wishSeq, who: i ? "Friend" : "You", dish: c.dish })), lane: null });
  setView("street");
}
const setWishes = (wishes: Wish[]) => { set({ wishes }); void buildStreet(); };
export const setWish = (id: number, dish: DishId) => setWishes(state.wishes.map((w) => (w.id === id ? { ...w, dish } : w)));
export const renameWish = (id: number, who: string) => set({ wishes: state.wishes.map((w) => (w.id === id ? { ...w, who } : w)), lane: state.lane && { ...state.lane, picks: state.lane.picks.map((p) => (p.wish.id === id ? { ...p, wish: { ...p.wish, who } } : p)) } });
export const addWish = (dish: DishId) => { if (state.wishes.length < 5) setWishes([...state.wishes, { id: ++wishSeq, who: state.wishes.length ? "Friend" : "You", dish }]); };
export const removeWish = (id: number) => setWishes(state.wishes.filter((w) => w.id !== id));

export async function buildStreet() {
  const t = ++streetTicket;
  if (!state.wishes.length) { set({ lane: null, streetBusy: false }); return; }
  set({ streetBusy: true });
  while (state.placeBusy && t === streetTicket) await sleep(60);
  const place = state.place;
  if (t !== streetTicket || !place) return;
  const { wishes } = state;
  wishes.forEach((w) => void fetchPhoto(w.dish));
  const dishes = [...new Set(wishes.map((w) => w.dish))];
  // Five different dishes would mean half a million combinations, so each list gets shorter as dishes are added.
  const depth = [14, 14, 14, 14, 9, 6][dishes.length] ?? 6;
  await Promise.all(dishes.map((d) => client.call("food", "search_restaurants", { query: dishWord(d), latitude: place.at.lat, longitude: place.at.lng }, place, `Find shops for ${getDish(d).name.toLowerCase()}`)));
  if (t !== streetTicket) return;
  const options = dishes.map((d) => matchesFor(place, d, depth));
  options.flat().forEach(learn);
  const lane = pickLane(place, options);
  const picks = lane ? wishes.map((wish) => ({ wish, match: lane.picks[dishes.indexOf(wish.dish)] })) : [];
  if (lane) {
    client.layer("lane_cluster", `Pick shops within ${LANE_LIMIT_M} m of each other`, { limitM: LANE_LIMIT_M, considered: options.flat().length }, { kept: [...new Set(lane.picks.map((m) => m.shop.name))], spanM: Math.round(lane.spanM), fits: lane.fits });
    const plan = planRoute(place, groupLines(picks.map((p) => foodLine(p.match))));
    if (plan) client.layer("prep_sync", "Order the stops so cold items wait least", { rule: "A minute in the bag counts 5x for cold items" }, { stops: plan.stops.map((s) => ({ shop: s.shop.name, startCookingMin: +s.startAt.toFixed(1), pickupMin: +s.pickupAt.toFixed(1) })), atDoorMin: +plan.dropAt.toFixed(1) });
  }
  set({ streetBusy: false, lane: lane ? { picks, spanM: lane.spanM, fits: lane.fits, options: Object.fromEntries(dishes.map((d, i) => [d, options[i]])) } : null });
}

/** Swaps the shop for one dish. Everyone who wants that dish gets it from the new shop. */
export function pickShop(dish: DishId, match: Match) {
  const lane = state.lane, place = state.place;
  if (!lane || !place) return;
  const picks = lane.picks.map((p) => (p.wish.dish === dish ? { ...p, match } : p));
  const { spanM, fits } = laneScore(place, picks.map((p) => p.match));
  set({ lane: { ...lane, picks, spanM, fits } });
}

/** Lines for a group order. Two people wanting the same thing become one line of two. */
export function laneLines(lane: Lane): CartLine[] {
  const map = new Map<string, CartLine>();
  for (const { wish, match } of lane.picks) {
    const l = foodLine(match, wish.who), had = map.get(l.key);
    map.set(l.key, had ? { ...had, qty: had.qty + 1, who: `${had.who}, ${l.who}` } : l);
  }
  return [...map.values()];
}
export function addLane() {
  if (!state.lane) return;
  const lines = laneLines(state.lane), keys = new Set(lines.map((l) => l.key));
  setCart([...state.cart.filter((l) => !keys.has(l.key)), ...lines], { cartOpen: true });
}

/* ---------- Order ---------- */

export async function placeOrder() {
  const place = state.place;
  if (state.placing || !state.cart.length || !place) return;
  const t = ++orderTicket;
  const lines = state.cart, bill = billFor(lines);
  set({ placing: true, orderError: null });
  const stop = (where: string) => set({ placing: false, orderError: `${where} didn’t take the order. Try again` });
  lines.forEach((l) => { if (l.shop) learn({ dish: l.dish ?? "", shop: l.shop, fit: "likely", source: "sandbox", item: { id: l.itemId, dish: l.dish ?? "", name: l.name, price: l.price, veg: l.veg, prepMin: l.prepMin, temp: l.temp } }); });

  const groups = groupLines(lines.filter((l) => l.kind === "food"));
  const shops = planRoute(place, groups)?.stops.map((s) => s.shop) ?? groups.map((g) => g.shop);
  let id = "";
  // Swiggy allows one restaurant per cart, so each shop is its own order. StreetCart ties them to one rider.
  for (const shop of shops) {
    const cartItems = lines.filter((l) => l.shop?.id === shop.id).map((l) => ({ menu_item_id: l.itemId, quantity: l.qty }));
    await client.call("food", "update_food_cart", { restaurantId: shop.id, restaurantName: shop.name, cartItems }, place, `Build the ${shop.name} cart`);
    const placed = await client.call<{ orderId: string }>("food", "place_food_order", { addressId: "addr_here", paymentMethod: "Cash" }, place, `Place the ${shop.name} order`);
    if (t !== orderTicket) return;
    if (!placed.ok) return stop(shop.name);
    id ||= placed.data?.orderId ?? "";
  }
  if (bill.isLane) client.layer("streetcart_bundle", "Tie the orders to one rider and one fee", { orders: shops.map((s) => s.name) }, { riders: 1, laneFee: bill.foodFee, separateFees: bill.separateFee, saved: bill.saved, note: "Swiggy has no bundling tool. This step would run inside Swiggy." });
  const im = lines.filter((l) => l.kind === "im");
  if (im.length) {
    await client.call("im", "update_cart", { items: im.map((l) => ({ skuId: l.itemId.replace("spin_", "sku_"), spinId: l.itemId, quantity: l.qty })) }, place, "Build the Instamart cart");
    const placed = await client.call<{ orderId: string }>("im", "checkout", { addressId: "addr_here", paymentMethod: "Cash" }, place, "Place the Instamart order");
    if (t !== orderTicket) return;
    if (!placed.ok) return stop("Instamart");
    id ||= placed.data?.orderId ?? "";
  }
  // Each banked deal becomes a token; each redeemed token is used up.
  const minted = lines.filter((l) => l.bogo && l.bank && l.shop && l.dish).flatMap((l) => Array.from({ length: l.qty }, () => mint({ dish: l.dish!, name: l.name, shop: l.shop!, price: l.price })));
  const used = new Map(lines.filter((l) => l.token).map((l) => [l.token!, lines.some((x) => x.key === `addon:${l.token}`)]));
  if (minted.length || used.size) setVault([...minted, ...state.vault.map((t) => (used.has(t.id) ? { ...t, state: "redeemed" as const, addon: used.get(t.id) } : t))]);
  setCart([], { placing: false, cartOpen: false, view: "order", order: { id, place, lines, total: bill.total, stage: 0, stops: shops, groceries: im.length > 0, riders: (bill.isLane ? 1 : shops.length) + (im.length ? 1 : 0), banked: minted.length } });
  toTop();
  const last = shops.length + (im.length ? 1 : 0) + 1;
  for (let stage = 1; stage <= last; stage++) {
    await sleep(3200);
    if (t !== orderTicket || !state.order) return;
    if (shops.length) await client.call("food", "get_food_delivery_status", { orderId: id }, place, "Ask where the rider is");
    if (t !== orderTicket || !state.order) return;
    set({ order: { ...state.order, stage } });
  }
}
export function finishOrder() { orderTicket++; set({ order: null }); goHome(); }
