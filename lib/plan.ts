import { laneSpan, metresBetween, metresToHostel } from "./geo";
import type { Campus, CartLine, Match, Shop, Temp } from "./types";

export const LANE_LIMIT_M = 400;
export const MAX_SHOPS = 3;
/** Demo assumptions, shown in the inspector. */
export const LANE_M_PER_MIN = 87.5; // rider crawling a market lane
export const HANDOVER_MIN = 0.6; // collecting at each counter
export const ROAD_M_PER_MIN = 250; // lane to hostel

export const DELIVERY_FEE = 28;
export const PLATFORM_FEE = 18;
export const SINGLE_FEE = DELIVERY_FEE + PLATFORM_FEE;
export const IM_FEE = 35;

/** Proposed fee: ₹25 for the trip plus ₹7 for each extra shop. */
export const laneFee = (shops: number) => (shops <= 1 ? SINGLE_FEE : 25 + 7 * (shops - 1));

export interface Stop {
  shop: Shop;
  names: string[];
  prep: number;
  temp: Temp;
  fromPrevM: number;
  rideMin: number;
  startAt: number;
  pickupAt: number;
  bagMin: number;
}
export interface RoutePlan { stops: Stop[]; dropAt: number; detourM: number; detourMin: number; spanM: number }

interface Group { shop: Shop; names: string[]; prep: number; temp: Temp }

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
}

/** Times one visiting order. Each kitchen starts late enough that food is ready as the rider walks up. */
function timeRoute(campus: Campus, order: Group[]): RoutePlan {
  const offsets: number[] = [];
  const legs = order.map((g, i) => (i === 0 ? 0 : metresBetween(campus, order[i - 1].shop, g.shop)));
  legs.forEach((m, i) => offsets.push(i === 0 ? 0 : offsets[i - 1] + HANDOVER_MIN + m / LANE_M_PER_MIN));
  const first = Math.max(...order.map((g, i) => g.prep - offsets[i]));
  const last = order[order.length - 1];
  const dropAt = first + offsets[offsets.length - 1] + HANDOVER_MIN + metresToHostel(campus, last.shop) / ROAD_M_PER_MIN;
  const detourM = legs.reduce((a, b) => a + b, 0);
  return {
    stops: order.map((g, i) => ({
      ...g,
      fromPrevM: legs[i],
      rideMin: i === 0 ? 0 : legs[i] / LANE_M_PER_MIN + HANDOVER_MIN,
      pickupAt: first + offsets[i],
      startAt: first + offsets[i] - g.prep,
      bagMin: dropAt - first - offsets[i],
    })),
    dropAt,
    detourM,
    detourMin: detourM / LANE_M_PER_MIN,
    spanM: laneSpan(campus, order.map((g) => g.shop)),
  };
}

/** Minutes in the bag hurt cold items five times as much as hot ones. */
const score = (p: RoutePlan) => p.dropAt + p.stops.reduce((s, x) => s + x.bagMin * (x.temp === "cold" ? 1.5 : 0.3), 0);

export function planRoute(campus: Campus, groups: Group[]): { best: RoutePlan; coldFirst: RoutePlan | null } | null {
  if (!groups.length || groups.some((g) => !g.shop.xy)) return null;
  const all = permutations(groups).map((o) => timeRoute(campus, o));
  const best = all.reduce((a, b) => (score(b) < score(a) ? b : a));
  const cold = all.filter((p) => p.stops[0].temp === "cold" && p.stops.length > 1);
  const coldFirst = cold.length && best.stops[0].temp !== "cold" ? cold.reduce((a, b) => (b.dropAt < a.dropAt ? b : a)) : null;
  return { best, coldFirst };
}

export function groupLines(lines: Pick<CartLine, "shop" | "name" | "prepMin" | "temp">[]): Group[] {
  const map = new Map<string, Group>();
  for (const l of lines) {
    if (!l.shop) continue;
    const g = map.get(l.shop.id) ?? { shop: l.shop, names: [], prep: 0, temp: "hot" as Temp };
    g.names.push(l.name);
    g.prep = Math.max(g.prep, l.prepMin);
    if (l.temp === "cold") g.temp = "cold";
    map.set(l.shop.id, g);
  }
  return [...map.values()];
}

/** One shop per craving, all within 400 m, tightest lane first, then nearest the hostel. */
export function pickLane(campus: Campus, options: Match[][]): Match[] | null {
  if (options.some((o) => !o.length)) return null;
  const combos = options.reduce<Match[][]>((acc, opts) => acc.flatMap((c) => opts.map((o) => [...c, o])), [[]]);
  const scored = combos
    .map((c) => ({ c, span: laneSpan(campus, [...new Map(c.map((m) => [m.shop.id, m.shop])).values()]), far: Math.max(...c.map((m) => metresToHostel(campus, m.shop))) }))
    .filter((x) => x.span <= LANE_LIMIT_M)
    .sort((a, b) => a.span - b.span || a.far - b.far);
  return scored[0]?.c ?? null;
}

/** Null for live results, which carry no location to time from. */
export function soloEta(campus: Campus, m: Match): number | null {
  if (!m.shop.xy) return null;
  return Math.round(m.item.prepMin + HANDOVER_MIN + metresToHostel(campus, m.shop) / ROAD_M_PER_MIN);
}

export interface Bill {
  foodItems: number; imItems: number; shops: number; isLane: boolean;
  foodFee: number; separateFee: number; imFee: number; saved: number; total: number; count: number; spanM: number;
}

export function billFor(campus: Campus, lines: CartLine[]): Bill {
  const sum = (ls: CartLine[]) => ls.reduce((s, l) => s + l.price * l.qty, 0);
  const food = lines.filter((l) => l.kind === "food");
  const im = lines.filter((l) => l.kind === "im");
  const shops = groupLines(food).map((g) => g.shop);
  const spanM = laneSpan(campus, shops);
  const isLane = shops.length > 1 && shops.length <= MAX_SHOPS && spanM <= LANE_LIMIT_M;
  const separateFee = SINGLE_FEE * shops.length;
  const foodFee = isLane ? laneFee(shops.length) : separateFee;
  const imFee = im.length ? IM_FEE : 0;
  return {
    foodItems: sum(food), imItems: sum(im), shops: shops.length, isLane, foodFee, separateFee, imFee, spanM,
    saved: separateFee - foodFee,
    total: sum(lines) + foodFee + imFee,
    count: lines.reduce((s, l) => s + l.qty, 0),
  };
}
