import { between, metres, span, toDoor } from "./geo";
import type { CartLine, LatLng, Match, Place, Shop, Temp } from "./types";

export const LANE_LIMIT_M = 400;
export const MAX_SHOPS = 3;
/** Assumptions, shown to the person beside the plan. */
export const LANE_M_PER_MIN = 87.5;
export const HANDOVER_MIN = 0.6;
export const ROAD_M_PER_MIN = 300;
/** Roads wander, so straight-line distance is stretched by this much. */
const WINDING = 1.3;

export const DELIVERY_FEE = 28;
export const PLATFORM_FEE = 18;
export const SINGLE_FEE = DELIVERY_FEE + PLATFORM_FEE;
export const IM_FEE = 35;
/** Proposed fee: ₹25 for the trip plus ₹7 for each extra shop. */
export const laneFee = (shops: number) => (shops <= 1 ? SINGLE_FEE : 25 + 7 * (shops - 1));

export interface Stop { shop: Shop; names: string[]; prep: number; temp: Temp; fromPrevM: number; startAt: number; pickupAt: number; bagMin: number }
export interface RoutePlan { stops: Stop[]; dropAt: number; detourM: number; detourMin: number; spanM: number }
export interface Group { shop: Shop; names: string[]; prep: number; temp: Temp }

const permutations = <T,>(xs: T[]): T[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])));

/** Times one visiting order. Each kitchen starts late enough that food is ready as the rider walks up. */
function timeRoute(place: Place, order: Group[]): RoutePlan {
  const legs = order.map((g, i) => (i ? between(order[i - 1].shop, g.shop) : 0));
  const offsets: number[] = [];
  legs.forEach((m, i) => offsets.push(i ? offsets[i - 1] + HANDOVER_MIN + m / LANE_M_PER_MIN : 0));
  const first = Math.max(...order.map((g, i) => g.prep - offsets[i]));
  const dropAt = first + offsets.at(-1)! + HANDOVER_MIN + (toDoor(place, order.at(-1)!.shop) * WINDING) / ROAD_M_PER_MIN;
  const detourM = legs.reduce((a, b) => a + b, 0);
  return {
    stops: order.map((g, i) => ({ ...g, fromPrevM: legs[i], pickupAt: first + offsets[i], startAt: first + offsets[i] - g.prep, bagMin: dropAt - first - offsets[i] })),
    dropAt, detourM, detourMin: detourM / LANE_M_PER_MIN, spanM: span(order.map((g) => g.shop)),
  };
}
/** A minute in the bag hurts a cold item five times as much as a hot one. */
const score = (p: RoutePlan) => p.dropAt + p.stops.reduce((s, x) => s + x.bagMin * (x.temp === "cold" ? 1.5 : 0.3), 0);

export function planRoute(place: Place, groups: Group[]): RoutePlan | null {
  if (!groups.length || groups.length > 5 || groups.some((g) => !g.shop.at)) return null;
  return permutations(groups).map((o) => timeRoute(place, o)).reduce((a, b) => (score(b) < score(a) ? b : a));
}

export function groupLines(lines: Pick<CartLine, "shop" | "name" | "prepMin" | "temp">[]): Group[] {
  const map = new Map<string, Group>();
  for (const l of lines) {
    if (!l.shop) continue;
    const g = map.get(l.shop.id) ?? { shop: l.shop, names: [], prep: 0, temp: "hot" as Temp };
    if (!g.names.includes(l.name)) g.names.push(l.name);
    g.prep = Math.max(g.prep, l.prepMin);
    if (l.temp === "cold") g.temp = "cold";
    map.set(l.shop.id, g);
  }
  return [...map.values()];
}

/** How sure we are of each shop, and how much a generic kitchen claiming many unlike dishes is doubted. */
const DOUBT = { sure: 0, likely: 1, ask: 3 };
export const laneScore = (place: Place, picks: Match[]) => {
  const shops = [...new Map(picks.map((m) => [m.shop.id, m.shop])).values()];
  const spanM = span(shops), door = Math.max(...shops.map((s) => toDoor(place, s)));
  const fits = spanM <= LANE_LIMIT_M;
  // One "likely" kitchen for momos, dosa and cold coffee is a guess, not a plan, so each extra kind of dish there costs more.
  const stretch = shops.reduce((n, s) => { const mine = picks.filter((m) => m.shop.id === s.id); return mine.every((m) => m.fit === "sure") ? n : n + Math.max(0, new Set(mine.map((m) => m.dish)).size - 1) * 1.2; }, 0);
  return { spanM, fits, s: (fits ? 0 : 50 + spanM / 60) + spanM / 250 + door / 700 + stretch + picks.reduce((n, m) => n + DOUBT[m.fit] + (m.guess ? 0.8 : 0), 0) };
};

/** One shop per dish. Prefers shops known for each dish, a set within 400 m, then the closest set there is. */
export function pickLane(place: Place, options: Match[][]): { picks: Match[]; spanM: number; fits: boolean } | null {
  if (!options.length || options.some((o) => !o.length)) return null;
  let best: { picks: Match[]; spanM: number; fits: boolean; s: number } | null = null;
  const walk = (i: number, picks: Match[]) => {
    if (i === options.length) {
      const { spanM, fits, s } = laneScore(place, picks);
      if (!best || s < best.s) best = { picks, spanM, fits, s };
      return;
    }
    for (const m of options[i]) walk(i + 1, [...picks, m]);
  };
  walk(0, []);
  return best;
}

export const soloEta = (place: Place, m: Match) => (m.shop.at ? Math.round(m.item.prepMin + HANDOVER_MIN + (toDoor(place, m.shop) * WINDING) / ROAD_M_PER_MIN) : null);

export interface Bill { foodItems: number; imItems: number; shops: number; isLane: boolean; foodFee: number; separateFee: number; imFee: number; saved: number; total: number; count: number; spanM: number }
export function billFor(lines: CartLine[]): Bill {
  const sum = (ls: CartLine[]) => ls.reduce((s, l) => s + l.price * l.qty, 0);
  const food = lines.filter((l) => l.kind === "food"), im = lines.filter((l) => l.kind === "im");
  const shops = groupLines(food).map((g) => g.shop);
  const spanM = span(shops);
  const isLane = shops.length > 1 && shops.length <= MAX_SHOPS && spanM <= LANE_LIMIT_M;
  const separateFee = SINGLE_FEE * shops.length;
  const foodFee = isLane ? laneFee(shops.length) : separateFee;
  const imFee = im.length ? IM_FEE : 0;
  return { foodItems: sum(food), imItems: sum(im), shops: shops.length, isLane, foodFee, separateFee, imFee, spanM, saved: separateFee - foodFee, total: sum(lines) + foodFee + imFee, count: lines.reduce((s, l) => s + l.qty, 0) };
}

/** A point part-way along a path, for the moving rider. */
export function along(path: LatLng[], t: number): LatLng {
  const legs = path.slice(1).map((p, i) => metres(path[i], p));
  let left = legs.reduce((a, b) => a + b, 0) * Math.min(1, Math.max(0, t));
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i] || i === legs.length - 1) { const k = legs[i] ? Math.min(1, left / legs[i]) : 0; return { lat: path[i].lat + (path[i + 1].lat - path[i].lat) * k, lng: path[i].lng + (path[i + 1].lng - path[i].lng) * k }; }
    left -= legs[i];
  }
  return path[0];
}
