import type { Temp } from "./catalog";

/** What one shop's own delivery costs, and what one rider on a shared lane costs. */
export const SHOP_FEE = 45;
export const LANE_FEE = 36;
/** Shops this close together along the lane can share one rider. */
export const LANE_SPAN = 500;

export interface PlanLine {
  id: string;
  name: string;
  restaurantId: string;
  restaurant: string;
  laneX: number;
  price: number;
  quantity: number;
  temp: Temp;
  prep: number;
}

export interface PlanShop {
  id: string;
  name: string;
  laneX: number;
  lines: PlanLine[];
  subtotal: number;
  /** The coldest thing this shop sends decides how late it is picked up. */
  temp: Temp;
  prep: number;
  onLane: boolean;
}

export interface CartPlan {
  shops: PlanShop[];
  /** Pickup order for the shared rider: hot mains first, snacks next, cold last. */
  pickup: PlanShop[];
  laneShops: number;
  streetCart: boolean;
  /** How far the rider walks between the first and last lane shop. */
  laneSpan: number;
  subtotal: number;
  separateFees: number;
  fees: number;
  savings: number;
  credit: number;
  total: number;
}

const RANK: Record<Temp, number> = { hot: 0, snack: 1, cold: 2 };

/** Finds the biggest group of shops that all sit within LANE_SPAN of each other. */
function laneGroup(shops: PlanShop[]): Set<string> {
  const sorted = [...shops].sort((a, b) => a.laneX - b.laneX);
  let best: PlanShop[] = [];
  for (let start = 0; start < sorted.length; start++) {
    const group = sorted.filter((shop, index) => index >= start && shop.laneX - sorted[start]!.laneX <= LANE_SPAN);
    if (group.length > best.length) best = group;
  }
  return new Set(best.map((shop) => shop.id));
}

/**
 * Works out the StreetCart for whatever is in the cart: which shops share one rider, in what order
 * the rider picks up, and what that saves against one delivery fee per shop. `credit` is Mess Wallet
 * money the student chose to apply; it never takes the total below zero.
 */
export function planCart(lines: PlanLine[], credit = 0): CartPlan {
  const byShop = new Map<string, PlanLine[]>();
  for (const line of lines) {
    if (line.quantity <= 0) continue;
    byShop.set(line.restaurantId, [...(byShop.get(line.restaurantId) ?? []), line]);
  }
  const shops: PlanShop[] = [...byShop.values()].map((items) => ({
    id: items[0]!.restaurantId,
    name: items[0]!.restaurant,
    laneX: items[0]!.laneX,
    lines: items,
    subtotal: items.reduce((sum, line) => sum + line.price * line.quantity, 0),
    temp: items.reduce<Temp>((coldest, line) => (RANK[line.temp] > RANK[coldest] ? line.temp : coldest), "hot"),
    prep: Math.max(...items.map((line) => line.prep)),
    onLane: false,
  }));

  const lane = shops.length >= 2 ? laneGroup(shops) : new Set<string>();
  const streetCart = lane.size >= 2;
  for (const shop of shops) shop.onLane = streetCart && lane.has(shop.id);

  const laneShops = shops.filter((shop) => shop.onLane);
  const pickup = [...laneShops].sort((a, b) => RANK[a.temp] - RANK[b.temp] || b.prep - a.prep || a.laneX - b.laneX);
  const xs = laneShops.map((shop) => shop.laneX);
  const subtotal = shops.reduce((sum, shop) => sum + shop.subtotal, 0);
  const separateFees = shops.length * SHOP_FEE;
  const fees = streetCart ? LANE_FEE + (shops.length - laneShops.length) * SHOP_FEE : separateFees;
  const applied = Math.max(0, Math.min(credit, subtotal + fees));

  return {
    shops,
    pickup,
    laneShops: laneShops.length,
    streetCart,
    laneSpan: xs.length ? Math.max(...xs) - Math.min(...xs) : 0,
    subtotal,
    separateFees,
    fees,
    savings: separateFees - fees,
    credit: applied,
    total: subtotal + fees - applied,
  };
}

/* ───────── After the order: one rider's route, kitchen delays and cancelled pickups ───────── */

/** Minutes for the rider to walk from one shop to the next on the lane, and from the last shop to the door. */
export const HOP_MIN = 2;
export const TO_DOOR_MIN = 8;
/** When the rider reaches the first shop. */
const FIRST_ARRIVAL_MIN = 4;

export interface TrackStop {
  id: string;
  name: string;
  temp: Temp;
  prep: number;
  /** Extra minutes the kitchen needs. */
  delay: number;
  cancelled: boolean;
  /** What the student paid this shop for its items. */
  subtotal: number;
  lines: PlanLine[];
}

export interface TrackedOrder {
  id: string;
  stops: TrackStop[];
  streetCart: boolean;
  fees: number;
  upiPaid: number;
  walletPaid: number;
  refunded: { upi: number; wallet: number };
  placedAt: number;
  notes: string[];
}

export function startTracking(id: string, plan: CartPlan, paid: { upi: number; wallet: number }, now: number): TrackedOrder {
  return {
    id,
    stops: plan.shops.map((shop) => ({ id: shop.id, name: shop.name, temp: shop.temp, prep: shop.prep, delay: 0, cancelled: false, subtotal: shop.subtotal, lines: shop.lines })),
    streetCart: plan.streetCart,
    fees: plan.fees,
    upiPaid: paid.upi,
    walletPaid: paid.wallet,
    refunded: { upi: 0, wallet: 0 },
    placedAt: now,
    notes: [],
  };
}

const readyAt = (stop: TrackStop) => stop.prep + stop.delay;

/**
 * The rider's route: cold food always last so it stays cold; otherwise whichever kitchen is ready first,
 * so a late kitchen doesn't keep the others' food waiting. Times are minutes after the order.
 */
export function route(order: TrackedOrder): { stops: TrackStop[]; pickAt: Record<string, number>; eta: number } {
  const live = order.stops.filter((stop) => !stop.cancelled);
  const stops = [...live].sort((a, b) => (a.temp === "cold" ? 1 : 0) - (b.temp === "cold" ? 1 : 0) || readyAt(a) - readyAt(b) || RANK[a.temp] - RANK[b.temp]);
  const pickAt: Record<string, number> = {};
  let clock = FIRST_ARRIVAL_MIN - HOP_MIN;
  for (const stop of stops) {
    clock = Math.max(readyAt(stop), clock + HOP_MIN);
    pickAt[stop.id] = clock;
  }
  return { stops, pickAt, eta: stops.length ? clock + TO_DOOR_MIN : 0 };
}

/** A kitchen runs late: the route is worked out again and the student is told what changed. */
export function delayStop(order: TrackedOrder, shopId: string, minutes: number): TrackedOrder {
  const before = route(order).eta;
  const stops = order.stops.map((stop) => (stop.id === shopId && !stop.cancelled ? { ...stop, delay: stop.delay + minutes } : stop));
  const next = { ...order, stops };
  const after = route(next).eta;
  const shop = order.stops.find((stop) => stop.id === shopId)?.name ?? "A kitchen";
  const note = after > before ? `${shop} is running ${minutes} min late. Arrival moves from ${before} to ${after} min.` : `${shop} is running ${minutes} min late. The rider collects the others first, so arrival stays at ${after} min.`;
  return { ...next, notes: [...order.notes, note] };
}

/**
 * A shop cancels its pickup: its items are refunded the way the order was paid, split between UPI and the
 * Mess Wallet in the same proportion, and the rider carries on with the rest. The delivery fee already paid is
 * never raised; if every shop cancels, it is refunded too. Neither side ever gets back more than it paid.
 */
export function cancelStop(order: TrackedOrder, shopId: string): { order: TrackedOrder; refund: { upi: number; wallet: number } } {
  const stop = order.stops.find((item) => item.id === shopId);
  if (!stop || stop.cancelled) return { order, refund: { upi: 0, wallet: 0 } };
  const stops = order.stops.map((item) => (item.id === shopId ? { ...item, cancelled: true } : item));
  const allGone = stops.every((item) => item.cancelled);
  const owed = stop.subtotal + (allGone ? order.fees : 0);
  const upiLeft = order.upiPaid - order.refunded.upi;
  const walletLeft = order.walletPaid - order.refunded.wallet;
  const paid = order.upiPaid + order.walletPaid;
  const share = paid > 0 ? order.upiPaid / paid : 1;
  const walletShare = Math.min(Math.max(0, walletLeft), owed - Math.min(Math.max(0, upiLeft), Math.round(owed * share)));
  const upi = Math.min(Math.max(0, upiLeft), owed - walletShare);
  const wallet = Math.min(Math.max(0, walletLeft), owed - upi);
  const note = `${stop.name} cancelled its pickup. ${upi + wallet > 0 ? `₹${upi + wallet} refunded${upi ? ` (₹${upi} to UPI` : " ("}${upi && wallet ? ", " : ""}${wallet ? `₹${wallet} to your Mess Wallet` : ""}).` : ""}${allGone ? " Nothing is left to deliver." : " The rider carries on with the rest, and your delivery fee stays the same."}`;
  return {
    order: { ...order, stops, refunded: { upi: order.refunded.upi + upi, wallet: order.refunded.wallet + wallet }, notes: [...order.notes, note] },
    refund: { upi, wallet },
  };
}
