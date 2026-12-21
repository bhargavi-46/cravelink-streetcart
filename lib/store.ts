import { useSyncExternalStore } from "react";
import { CAMPUSES } from "@/data/campuses";
import { DISHES } from "@/data/dishes";
import { PRODUCTS, recipeFor } from "@/data/recipes";
import { HINGLISH, SAMPLES, type Sample } from "@/data/samples";
import { laneSpan, metresBetween, shopLatLng } from "./geo";
import { createClient } from "./mcp/client";
import type { FoodCart, MenuItemSummary, SearchProduct } from "./mcp/contract";
import { learnPrice, learnShop, resetSandbox } from "./mcp/sandbox";
import { guessFromColour, linkKind, parseCraving, type Craving } from "./parse";
import { LANE_LIMIT_M, billFor, groupLines, pickLane, planRoute } from "./plan";
import type { Campus, CampusId, CartLine, DishId, Match, MenuItem, Mode, Setup, Shop, TraceEntry } from "./types";

export interface Share { kind: "link" | "photo" | "voice" | "text"; source: string; text: string; image?: string; art?: DishId }
export interface Wish { id: number; who: string; dish: DishId }
export interface Basket { dish: DishId; setup: Setup; lines: CartLine[] }
export interface Order { id: string; lines: CartLine[]; campus: CampusId; total: number; stage: number; stops: string[]; riders: number }

export interface State {
  campus: CampusId;
  mode: Mode;
  setup: Setup;
  view: "crave" | "street" | "order";
  share: Share | null;
  phase: "idle" | "reading" | "confirm" | "ready";
  guesses: DishId[];
  inputError: string | null;
  cravings: Craving[];
  vegOnly: boolean;
  matches: Match[];
  missing: DishId[];
  path: "order" | "make";
  baskets: Basket[];
  basketsBusy: boolean;
  imGate: string | null;
  wishes: Wish[];
  streetBusy: boolean;
  picks: { wish: Wish; match: Match }[] | null;
  tooFar: { shop: Shop; metres: number }[];
  coldFirst: boolean;
  cart: CartLine[];
  cartOpen: boolean;
  placing: boolean;
  orderError: string | null;
  order: Order | null;
  trace: TraceEntry[];
  scenario: number | null;
  beat: number;
  running: boolean;
  bar: boolean;
  inspector: boolean;
  tab: "trace" | "lane";
}

const ROOM: Wish[] = [
  { id: 1, who: "Aarav", dish: "biryani" },
  { id: 2, who: "Meera", dish: "momos" },
  { id: 3, who: "Kabir", dish: "shake" },
];

const initial: State = {
  campus: "diu", mode: "sandbox", setup: "kettle", view: "crave",
  share: null, phase: "idle", guesses: [], inputError: null, cravings: [], vegOnly: false, matches: [], missing: [],
  path: "order", baskets: [], basketsBusy: false, imGate: null,
  wishes: ROOM, streetBusy: false, picks: null, tooFar: [], coldFirst: false,
  cart: [], cartOpen: false, placing: false, orderError: null, order: null, trace: [],
  scenario: null, beat: 0, running: false, bar: true, inspector: true, tab: "trace",
};

let state = initial;
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useApp = () => useSyncExternalStore(subscribe, () => state, () => initial);
export const getState = () => state;
export const campusOf = (s: State): Campus => CAMPUSES[s.campus];

const client = createClient(
  () => state.mode,
  (e) => {
    const i = state.trace.findIndex((t) => t.id === e.id);
    set({ trace: i < 0 ? [...state.trace, e] : state.trace.map((t) => (t.id === e.id ? e : t)) });
  },
);

/* Each async flow holds a ticket. A newer action makes older tickets stale, so late answers are dropped. */
let craveTicket = 0, basketTicket = 0, streetTicket = 0, orderTicket = 0, scriptTicket = 0;
let wishSeq = 10;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const reveal = (id: string) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}));

const dropImage = () => { if (state.share?.image) URL.revokeObjectURL(state.share.image); };

/* ---------- Stage ---------- */

export const setInspector = (on: boolean) => set({ inspector: on });
export const setBar = (on: boolean) => set({ bar: on });
export const setTab = (tab: State["tab"]) => set({ tab });
export const setMode = (mode: Mode) => set({ mode });
export const clearTrace = () => set({ trace: [] });
export const setColdFirst = (coldFirst: boolean) => set({ coldFirst });
export const openCart = () => set({ cartOpen: true, orderError: null });
export const clearInputError = () => { if (state.inputError) set({ inputError: null }); };
export const closeCart = () => set({ cartOpen: false });

export function setView(view: State["view"]) {
  set({ view, cartOpen: false });
  if (view === "street" && !state.picks && !state.streetBusy) void buildStreet();
}

/** A new pin code means new shops, so nothing from the old one survives. */
export function setCampus(campus: CampusId) {
  if (campus === state.campus) return;
  const { share, cravings, phase, view, wishes } = state;
  craveTicket++; basketTicket++; streetTicket++; orderTicket++;
  resetSandbox();
  set({ campus, cart: [], cartOpen: false, placing: false, order: null, picks: null, tooFar: [], matches: [], missing: [], baskets: [], basketsBusy: false, streetBusy: false, imGate: null, coldFirst: false, wishes, view: view === "order" ? "crave" : view });
  if (cravings.length && share && (phase === "ready" || phase === "reading")) void resolve(cravings);
  if (state.view === "street") void buildStreet();
}

function resetAll(patch: Partial<State> = {}) {
  craveTicket++; basketTicket++; streetTicket++; orderTicket++;
  dropImage();
  resetSandbox();
  const { bar, inspector, mode } = state;
  set({ ...initial, bar, inspector, mode, ...patch });
}
export function restart() { scriptTicket++; resetAll({ campus: state.campus }); }

/* ---------- CraveLink ---------- */

export function clearCraving() {
  craveTicket++; basketTicket++;
  dropImage();
  set({ share: null, phase: "idle", guesses: [], inputError: null, cravings: [], matches: [], missing: [], baskets: [], basketsBusy: false, imGate: null, path: "order" });
}

function begin(share: Share) {
  dropImage();
  basketTicket++;
  set({ view: "crave", share, phase: "reading", inputError: null, guesses: [], cravings: [], matches: [], missing: [], baskets: [], basketsBusy: false, imGate: null, path: "order" });
  return ++craveTicket;
}

async function readText(share: Share) {
  const t = begin(share);
  await sleep(350);
  if (t !== craveTicket) return;
  const parsed = parseCraving(share.text);
  client.layer("craving_parser", "Read the dish, flavour and texture", { source: share.source, text: share.text }, parsed);
  if (!parsed.cravings.length) {
    set({ phase: "confirm", guesses: ["momos", "biryani", "roll", "shake", "coffee", "bhurji"] });
    return;
  }
  set({ vegOnly: parsed.vegOnly });
  await resolve(parsed.cravings);
}

/** Handles typed text and pasted links. */
export function submitText(raw: string, voice = false) {
  const text = raw.trim();
  if (!text) { set({ inputError: "Paste a link or type what you’re craving" }); return; }
  const link = linkKind(text);
  if (link === "other") { set({ inputError: "That link isn’t a Reel or a Short. Paste one of those, or type the dish" }); return; }
  if (link) {
    const known = SAMPLES.find((s) => s.url && text.includes(s.url));
    if (known) return submitSample(known);
    const rest = text.replace(/(?:https?:\/\/|www\.)\S+/gi, "").trim();
    return readText({ kind: "link", source: link, text: rest });
  }
  return readText({ kind: voice ? "voice" : "text", source: voice ? "Spoken" : "Typed", text });
}

export const submitSample = (s: Sample) => readText({ kind: s.kind, source: s.source, text: s.text, art: s.art });

export async function submitPhoto(file: File) {
  if (!file.type.startsWith("image/")) { set({ inputError: "That file isn’t a photo. Choose a JPG, PNG or WebP" }); return; }
  if (file.size > 12 * 1024 * 1024) { set({ inputError: "That photo is over 12 MB. Choose a smaller one" }); return; }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    // Sample the middle of the frame, where the food usually is.
    ctx.drawImage(img, img.naturalWidth * 0.2, img.naturalHeight * 0.2, img.naturalWidth * 0.6, img.naturalHeight * 0.6, 0, 0, 32, 32);
    const px = ctx.getImageData(0, 0, 32, 32).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
    const n = px.length / 4;
    const named = parseCraving(file.name.replace(/[_\-.]/g, " ")).cravings.map((x) => x.dish);
    const guesses = [...new Set([...named, ...guessFromColour(r / n, g / n, b / n)])].slice(0, 4);
    begin({ kind: "photo", source: "Your photo", text: "", image: url });
    client.layer("photo_shortlist", "Shortlist dishes by colour, then ask", { file: { type: file.type, size: file.size } }, { averageRgb: [r / n, g / n, b / n].map(Math.round), guesses });
    set({ phase: "confirm", guesses });
  } catch {
    URL.revokeObjectURL(url);
    set({ inputError: "This photo won’t open here. Try a JPG or PNG" });
  }
}

export function confirmDish(dish: DishId) {
  const d = DISHES[dish];
  craveTicket++;
  if (state.share) set({ share: { ...state.share, art: state.share.image ? undefined : dish } });
  void resolve([{ dish, flavour: d.flavour, texture: d.texture, ingredients: d.ingredients, heard: [] }]);
}

function toMatches(dish: DishId, items: MenuItemSummary[], campus: Campus, source: Mode): Match[] {
  return items.flatMap((i): Match[] => {
    if (i.inStock === 0 || !i.menu_item_id || !i.restaurant_id || !i.price) return [];
    const shop = campus.shops.find((s) => s.id === i.restaurant_id);
    const item = shop?.items.find((x) => x.id === i.menu_item_id);
    if (shop && item) return [{ dish, shop, item, source }];
    if (source === "sandbox") return [];
    // Live results carry no coordinates or prep time, so they can be shown but never joined into a lane.
    const found: MenuItem = { id: i.menu_item_id, dish, name: i.name, price: i.price, veg: !!i.isVeg, prepMin: 15, temp: DISHES[dish].temp };
    const liveShop: Shop = { id: i.restaurant_id, name: i.restaurant_name ?? "Restaurant", cuisines: [], area: "", rating: Number(i.rating) || 0, ratings: i.totalRatings ?? "", items: [found] };
    learnShop(liveShop);
    return [{ dish, source, shop: liveShop, item: found }];
  });
}

async function findDish(campus: Campus, dish: DishId, vegOnly: boolean): Promise<Match[]> {
  const where = state.mode === "live" ? { latitude: campus.origin.lat, longitude: campus.origin.lng } : { addressId: campus.addressId };
  const res = await client.call<{ items: MenuItemSummary[] }>("food", "search_menu", { query: DISHES[dish].words[0], ...where, ...(vegOnly ? { vegFilter: 1 as const } : {}) }, campus, `Find ${DISHES[dish].name.toLowerCase()} nearby`);
  return toMatches(dish, res.data?.items ?? [], campus, res.source);
}

async function resolve(cravings: Craving[]) {
  const t = ++craveTicket;
  const campus = campusOf(state);
  set({ phase: "reading", cravings, matches: [], missing: [], baskets: [], imGate: null });
  await client.call("food", "get_addresses", {}, campus, "Get the hostel address");
  if (t !== craveTicket) return;

  const [options] = await Promise.all([
    Promise.all(cravings.map((c) => findDish(campus, c.dish, state.vegOnly))),
    loadBaskets(cravings, campus),
  ]);
  if (t !== craveTicket) return;

  const lane = pickLane(campus, options.filter((o) => o.length));
  const matches = lane ?? options.flatMap((o) => o.slice(0, 1));

  // Quoting writes to the one real cart, so it only happens while that cart is empty.
  if (!state.cart.length) {
    for (const m of matches) {
      if (m.source === "live") continue;
      await client.call<{ data: FoodCart }>("food", "update_food_cart", { restaurantId: m.shop.id, restaurantName: m.shop.name, cartItems: [{ menu_item_id: m.item.id, quantity: 1 }], addressId: campus.addressId }, campus, `Get the full price at ${m.shop.name}`);
      if (t !== craveTicket) return;
    }
  }
  set({ phase: "ready", matches, missing: cravings.filter((_, i) => !options[i].length).map((c) => c.dish) });
}

/** Prices the "Make it" basket for the current hostel setup. */
async function loadBaskets(cravings: Craving[], campus: Campus) {
  const t = ++basketTicket;
  const setup = state.setup;
  set({ basketsBusy: true });
  const baskets: Basket[] = [];
  const where = state.mode === "live" ? { latitude: campus.origin.lat, longitude: campus.origin.lng } : { addressId: campus.addressId };

  if (!campus.instamart) {
    // One probe is enough. No serviceability tool exists, so a failed product search is the signal.
    const probe = await client.call("im", "search_products", { query: DISHES[cravings[0].dish].ingredients[0].toLowerCase(), ...where }, campus, `Check Instamart at ${campus.pin}`);
    if (t !== basketTicket) return;
    set({ imGate: probe.ok ? null : probe.error ?? "Instamart isn’t available here", basketsBusy: false });
    return;
  }
  for (const c of cravings) {
    const r = recipeFor(c.dish, setup);
    if ("reason" in r) continue;
    const found = await Promise.all(r.items.map((k) => client.call<{ products: SearchProduct[] }>("im", "search_products", { query: PRODUCTS[k].query, ...where }, campus, `Find ${PRODUCTS[k].name.toLowerCase()}`)));
    if (t !== basketTicket) return;
    const lines = found.flatMap((f, n): CartLine[] => {
      const v = f.data?.products?.[0]?.variations?.find((x) => x.isInStockAndAvailable);
      if (!v) return [];
      if (f.source === "live") learnPrice(v.skuId, v.price.offerPrice);
      return [{ product: r.items[n], key: `im:${c.dish}:${v.skuId}`, kind: "im", name: v.displayName, detail: v.quantityDescription, price: v.price.offerPrice, qty: 1, veg: true, prepMin: 0, temp: "hot", itemId: v.spinId, skuId: v.skuId, recipe: c.dish }];
    });
    baskets.push({ dish: c.dish, setup, lines });
  }
  if (t === basketTicket) set({ baskets, basketsBusy: false });
}

export function setPath(path: State["path"]) { set({ path }); reveal("paths"); }

export async function setSetup(setup: Setup) {
  if (setup === state.setup) return;
  set({ setup });
  if (!state.cravings.length || !campusOf(state).instamart) return;
  set({ baskets: [] });
  await loadBaskets(state.cravings, campusOf(state));
  if (state.setup !== setup) return;
  // A basket already in the cart follows the new setup.
  const inCart = new Set(state.cart.flatMap((l) => (l.recipe ? [l.recipe] : [])));
  if (inCart.size) set({ cart: [...state.cart.filter((l) => !l.recipe), ...state.baskets.filter((b) => inCart.has(b.dish)).flatMap((b) => b.lines)] });
}

/* ---------- Cart ---------- */

const foodLine = (m: Match, who?: string): CartLine => ({
  key: `food:${m.item.id}`, kind: "food", name: m.item.name, price: m.item.price, qty: 1, veg: m.item.veg,
  prepMin: m.item.prepMin, temp: m.item.temp, itemId: m.item.id, shop: m.shop, who,
});

export function addMatch(m: Match) { bump(foodLine(m)); }
export function addAddon(shop: Shop) {
  const item = shop.items.find((i) => i.dish === "addon");
  if (item) bump({ ...foodLine({ dish: "momos", shop, item, source: "sandbox" }) });
}
function bump(line: CartLine) {
  const has = state.cart.some((l) => l.key === line.key);
  set({ cart: has ? state.cart.map((l) => (l.key === line.key ? { ...l, qty: Math.min(l.qty + 1, 9) } : l)) : [...state.cart, line] });
}
export function setQty(key: string, qty: number) {
  const cart = qty < 1 ? state.cart.filter((l) => l.key !== key) : state.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, 9) } : l));
  set({ cart, cartOpen: cart.length ? state.cartOpen : false });
}
export function addBasket(b: Basket) {
  set({ cart: [...state.cart.filter((l) => l.recipe !== b.dish), ...b.lines] });
}

/* ---------- StreetCart ---------- */

export function toStreet() {
  const wishes = state.cravings.map((c): Wish => ({ id: ++wishSeq, who: "You", dish: c.dish }));
  set({ view: "street", wishes, picks: null, tab: "lane" });
  void buildStreet();
}
export function setWish(id: number, dish: DishId) {
  set({ wishes: state.wishes.map((w) => (w.id === id ? { ...w, dish } : w)) });
  void buildStreet();
}
export function addWish() {
  if (state.wishes.length >= 3) return;
  const taken = state.wishes.map((w) => w.dish);
  const dish = (["biryani", "momos", "shake", "roll"] as DishId[]).find((d) => !taken.includes(d))!;
  set({ wishes: [...state.wishes, { id: ++wishSeq, who: "Roommate", dish }] });
  void buildStreet();
}
export function removeWish(id: number) {
  if (state.wishes.length <= 1) return;
  set({ wishes: state.wishes.filter((w) => w.id !== id) });
  void buildStreet();
}

export async function buildStreet() {
  const t = ++streetTicket;
  const campus = campusOf(state);
  const { wishes } = state;
  set({ streetBusy: true, coldFirst: false });
  const dishes = [...new Set(wishes.map((w) => w.dish))];

  await Promise.all(dishes.map((d) => client.call("food", "search_restaurants", { query: DISHES[d].words[0], addressId: campus.addressId }, campus, `Find open shops for ${DISHES[d].name.toLowerCase()}`)));
  if (t !== streetTicket) return;
  const options = await Promise.all(dishes.map((d) => findDish(campus, d, false)));
  if (t !== streetTicket) return;

  const lane = pickLane(campus, options);
  const chosen = lane ? [...new Map(lane.map((m) => [m.shop.id, m.shop])).values()] : [];
  const all = [...new Map(options.flat().map((m) => [m.shop.id, m.shop])).values()];
  const tooFar = lane
    ? all.filter((s) => !chosen.includes(s)).map((shop) => ({ shop, metres: metresBetween(campus, chosen[0], shop) })).filter((x) => Number.isFinite(x.metres) && x.metres > LANE_LIMIT_M)
    : [];
  client.layer("lane_cluster", "Keep shops within 400 m of each other",
    { limitM: LANE_LIMIT_M, shops: all.map((s) => ({ id: s.id, name: s.name, ...(s.xy ? shopLatLng(campus, s.xy) : { coordinates: null }) })), note: "Swiggy’s MCP returns no shop coordinates. The sandbox supplies them here." },
    { kept: chosen.map((s) => s.name), spanM: Math.round(laneSpan(campus, chosen)), leftOut: tooFar.map((x) => ({ name: x.shop.name, metres: Math.round(x.metres) })) });

  const picks = lane ? wishes.map((wish) => ({ wish, match: lane[dishes.indexOf(wish.dish)] })) : null;
  if (picks) {
    const plan = planRoute(campus, groupLines(picks.map((p) => foodLine(p.match))));
    if (plan) client.layer("prep_sync", "Order the stops so cold items wait least", { rule: "Minutes in the bag count 5x for cold items" },
      { stops: plan.best.stops.map((s) => ({ shop: s.shop.name, startCookingMin: +s.startAt.toFixed(1), pickupMin: +s.pickupAt.toFixed(1), inBagMin: +s.bagMin.toFixed(1) })), extraRidingMin: +plan.best.detourMin.toFixed(1), atGateMin: +plan.best.dropAt.toFixed(1) });
  }
  set({ streetBusy: false, picks, tooFar });
}

export function addStreet() {
  if (!state.picks) return;
  const lines = new Map<string, CartLine>();
  for (const { wish, match } of state.picks) {
    const l = foodLine(match, wish.who);
    const had = lines.get(l.key);
    lines.set(l.key, had ? { ...had, qty: had.qty + 1, who: had.who === l.who ? had.who : `${had.who}, ${l.who}` } : l);
  }
  // Items already in the cart stay; the lane's own items are set to what the room asked for.
  set({ cart: [...state.cart.filter((l) => !lines.has(l.key)), ...lines.values()], cartOpen: true });
}

/* ---------- Order ---------- */

export async function placeOrder() {
  if (state.placing || !state.cart.length) return;
  const t = ++orderTicket;
  const campus = campusOf(state);
  const lines = state.cart;
  const bill = billFor(campus, lines);
  set({ placing: true, orderError: null });
  const stop = (where: string) => set({ placing: false, orderError: `${where} didn’t take the order. Nothing was placed there. Try again` });

  const plan = planRoute(campus, groupLines(lines.filter((l) => l.kind === "food")));
  const shops = plan ? plan.best.stops.map((s) => s.shop) : groupLines(lines).map((g) => g.shop);
  let id = "";
  // One restaurant per cart, so each shop is its own cart and order. StreetCart ties them to one rider.
  for (const shop of shops) {
    const cartItems = lines.filter((l) => l.shop?.id === shop.id).map((l) => ({ menu_item_id: l.itemId, quantity: l.qty }));
    await client.call("food", "update_food_cart", { restaurantId: shop.id, restaurantName: shop.name, cartItems, addressId: campus.addressId }, campus, `Build the ${shop.name} cart`);
    await client.call("food", "get_food_cart", { addressId: campus.addressId }, campus, "Check the bill");
    const placed = await client.call<{ orderId: string }>("food", "place_food_order", { addressId: campus.addressId, paymentMethod: "Cash" }, campus, `Place the ${shop.name} order`);
    if (t !== orderTicket) return;
    if (!placed.ok) return stop(shop.name);
    id ||= placed.data?.orderId ?? "";
  }
  if (bill.isLane) client.layer("streetcart_bundle", "Tie the orders to one rider and one fee", { orders: shops.map((s) => s.name) }, { riders: 1, laneFee: bill.foodFee, separateFees: bill.separateFee, saved: bill.saved, note: "Swiggy has no bundling tool. This step would run inside Swiggy." });

  const im = lines.filter((l) => l.kind === "im");
  if (im.length) {
    await client.call("im", "update_cart", { selectedAddressId: campus.addressId, items: im.map((l) => ({ skuId: l.skuId!, spinId: l.itemId, quantity: l.qty })) }, campus, "Build the Instamart cart");
    await client.call("im", "get_cart", {}, campus, "Check the bill");
    const placed = await client.call<{ orderId: string }>("im", "checkout", { addressId: campus.addressId, paymentMethod: "Cash" }, campus, "Place the Instamart order");
    if (t !== orderTicket) return;
    if (!placed.ok) return stop("Instamart");
    id ||= placed.data?.orderId ?? "";
  }
  if (t !== orderTicket) return;

  const stops = shops.map((s) => s.name);
  if (im.length) stops.push("Instamart store");
  set({ placing: false, cart: [], cartOpen: false, view: "order", order: { id, lines, campus: campus.id, total: bill.total, stage: 0, stops, riders: (bill.isLane ? 1 : shops.length) + (im.length ? 1 : 0) } });
  reveal("order-top");

  // Demo clock: each step is a real status call, sped up.
  for (let stage = 1; stage <= stops.length + 1; stage++) {
    await sleep(2200);
    if (t !== orderTicket || !state.order) return;
    if (shops.length) await client.call("food", "get_food_delivery_status", { orderId: id }, campus, "Ask where the rider is");
    if (t !== orderTicket || !state.order) return;
    set({ order: { ...state.order, stage } });
  }
}

export function finishOrder() {
  orderTicket++;
  set({ order: null });
  clearCraving();
  set({ view: "crave" });
}

/* ---------- Scenarios ---------- */

export interface Beat { label: string; run: () => void | Promise<void> }
export interface Scenario { title: string; place: string; start: () => void | Promise<void>; opening: string; beats: Beat[] }

export const SCENARIOS: Scenario[] = [
  {
    title: "Reel to order", place: "Diu 362520",
    opening: "Share a Reel: momos and iced chocolate",
    start: () => { resetAll({ campus: "diu" }); return submitSample(SAMPLES[0]); },
    beats: [
      { label: "Try Make it: Instamart isn’t here", run: () => setPath("make") },
      { label: "Add a local snack instead", run: () => { const m = state.matches[0]; if (m) addAddon(m.shop); } },
      { label: "Join both shops in one StreetCart", run: async () => { toStreet(); await untilIdle(); reveal("lane"); } },
      { label: "Put both shops in one cart", run: () => addStreet() },
      { label: "Place the order", run: () => void placeOrder() },
    ],
  },
  {
    title: "Photo to kettle", place: "Bengaluru 560034",
    opening: "Share a photo: paneer bhurji bowl",
    start: () => { resetAll({ campus: "blr", setup: "kitchen" }); return submitSample(SAMPLES[1]); },
    beats: [
      { label: "Open Make it with a full kitchen", run: () => setPath("make") },
      { label: "Switch to Kettle only", run: () => setSetup("kettle") },
      { label: "Add the kettle basket", run: () => { const b = state.baskets[0]; if (b) { addBasket(b); openCart(); } } },
      { label: "Place the order", run: () => void placeOrder() },
    ],
  },
  {
    title: "Three roommates", place: "Diu 362520",
    opening: "Biryani, momos and a shake from one lane",
    start: async () => { resetAll({ campus: "diu", view: "street", tab: "lane" }); await buildStreet(); reveal("lane"); },
    beats: [
      { label: "See what happens if the shake goes first", run: () => setColdFirst(true) },
      { label: "Back to cold last", run: () => setColdFirst(false) },
      { label: "Put 3 shops in one cart", run: () => addStreet() },
      { label: "Place the order", run: () => void placeOrder() },
    ],
  },
];

async function untilIdle() { for (let i = 0; i < 100 && (state.streetBusy || state.phase === "reading" || state.basketsBusy); i++) await sleep(60); }

export async function runScenario(i: number) {
  const t = ++scriptTicket;
  const start = SCENARIOS[i].start();
  set({ scenario: i, beat: 0, running: true });
  await start;
  await untilIdle();
  if (t === scriptTicket) set({ running: false });
}

export async function nextBeat() {
  const { scenario, beat, running } = state;
  if (scenario === null || running || state.placing) return;
  const b = SCENARIOS[scenario].beats[beat];
  if (!b) return;
  const t = scriptTicket;
  set({ running: true });
  await b.run();
  await untilIdle();
  if (t === scriptTicket) set({ running: false, beat: beat + 1 });
}

export const sayHinglish = () => submitText(HINGLISH, true);
