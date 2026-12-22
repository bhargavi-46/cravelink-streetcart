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
