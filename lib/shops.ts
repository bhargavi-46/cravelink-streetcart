import { getDish, type Dish } from "@/data/dishes";
import { toDoor } from "./geo";
import type { DishId, Fit, Match, Place, Shop } from "./types";

/** What a shop's own name says it sells. */
const NAMES: [RegExp, string[]][] = [
  [/momo|dumpling/i, ["momo", "chinese"]],
  [/chin(a|ese)|wok|noodle|manchuri|schezwan|tibet|nepal|dragon|asian/i, ["chinese", "momo", "asian"]],
  [/sushi|japan|korea|thai|ramen/i, ["asian", "chinese"]],
  [/bir[iy]+ani|handi|\bdum\b|paradise/i, ["biryani", "north", "kebab"]],
  [/dosa|idl[iy]|udupi|south ind|madurai|tiffin|darshini|andhra|chettinad|kerala|malabar|naati|saravana|sagar/i, ["south", "breakfast", "thali"]],
  [/pizz|domino|la pino/i, ["pizza", "italian", "burger"]],
  [/burger|mcdonald|\bkfc\b|fried chicken/i, ["burger"]],
  [/\broll|frankie|kat?hi|shawarma|wrap|doner/i, ["roll", "kebab"]],
  [/sandwich|subway|toast/i, ["cafe", "burger"]],
  [/coffee|koffee|caf[eé]|starbucks|barista|roaster|\bbrew/i, ["coffee", "tea", "cafe", "shake", "burger", "italian", "bakery", "dessert", "breakfast"]],
  [/\bchai|\btea\b/i, ["tea", "snack", "coffee"]],
  [/juice|shake|smoothie/i, ["drink", "shake", "healthy"]],
  [/ice ?-?cream|gelato|kulfi|baskin|naturals|\bamul\b|havmor|vadilal/i, ["icecream", "shake"]],
  [/bak(er|ing|e)|cake|pastr|patisserie|chocolate|do(ugh)?nut|cookie|monginis/i, ["bakery", "dessert"]],
  [/sweet|mith?ai|misth?an|halwai|farsan|namkeen|haldiram|bikaner/i, ["sweet", "snack", "street"]],
  [/chaat|pani ?puri|vada|pav\b|bhaji|kachori|samosa|poha|fafda|snack|nasta/i, ["street", "snack", "breakfast"]],
  [/dhaba|punjab|mughal|delhi|north ind|amritsar|kitchen|family/i, ["north", "kebab", "biryani", "thali"]],
  [/thali|bhoj|rasoi|annapurna|khana/i, ["thali", "north", "south"]],
  [/fish|sea ?food|coast|goan/i, ["seafood", "north"]],
  [/kebab|kabab|bbq|barbe|grill|tandoor|chicken/i, ["kebab", "north", "biryani"]],
  [/\begg|\banda\b/i, ["egg"]],
  [/mexic|taco/i, ["mexican"]],
];
/** Chains whose menus are well known, so nothing else is guessed for them. */
const CHAINS: [RegExp, string[]][] = [
  [/starbucks|caf[eé] coffee day|\bccd\b|costa coffee|blue tokai|third wave|barista/i, ["coffee", "tea", "bakery", "dessert", "cafe"]],
  [/mc ?donald/i, ["burger", "coffee", "shake", "icecream"]], [/\bkfc\b|burger king/i, ["burger"]], [/domino|pizza hut|la pino/i, ["pizza", "italian"]],
  [/indira canteen|amma unavagam|akshaya patra/i, ["south", "breakfast", "thali"]],
  [/subway/i, ["cafe", "roll", "healthy"]], [/baskin|naturals|havmor|\bamul\b/i, ["icecream", "shake"]], [/wow!? momo/i, ["momo"]], [/haldiram|bikaner/i, ["sweet", "snack", "street", "thali", "north", "south"]],
];
const KINDS: Record<string, string[]> = {
  restaurant: ["north", "chinese", "biryani", "thali", "kebab", "south", "egg", "breakfast", "drink", "snack"],
  fast_food: ["roll", "burger", "chinese", "momo", "street", "snack", "pizza", "egg", "tea", "cafe"],
  cafe: ["coffee", "tea", "cafe", "shake", "burger", "italian", "pizza", "bakery", "breakfast", "dessert", "snack", "mexican", "healthy"],
  ice_cream: ["icecream", "shake"], bakery: ["bakery", "dessert", "snack"], pastry: ["bakery", "dessert"], confectionery: ["sweet", "bakery", "snack"],
  food_court: ["north", "south", "chinese", "burger", "pizza", "biryani", "roll", "street", "drink", "shake", "momo"],
};
const BROAD = new Set(["north", "thali", "kebab", "biryani"]);
const VEG_ONLY = /\bveg\b|vegetarian|jain|sweet|mith?ai|bhoj|annapurna|iyengar|udupi/i;

function fitOf(shop: Shop, dish: Dish): Fit | "guess" | null {
  if (!dish.veg && VEG_ONLY.test(shop.name) && !/non.?veg/i.test(shop.name)) return null;
  const name = shop.name.toLowerCase();
  if ([...dish.words, ...(dish.plain ?? [])].some((w) => w.length > 3 && name.includes(w))) return "sure";
  const chain = CHAINS.find(([re]) => re.test(shop.name));
  if (chain) return chain[1].includes(dish.group) ? "likely" : null;
  if (dish.custom) return ["restaurant", "food_court"].includes(shop.kind) ? "ask" : null;
  const said = NAMES.flatMap(([re, g]) => (re.test(shop.name) ? g : []));
  if (said.includes(dish.group)) return "likely";
  if (said.length && !(shop.kind === "restaurant" && said.some((g) => BROAD.has(g))) && shop.kind !== "cafe") return null;
  return (KINDS[shop.kind] ?? []).includes(dish.group) ? "guess" : null;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** The usual price for the dish, nudged by shop so a list doesn't look falsely exact. Always shown as an estimate. */
const estimate = (shop: Shop, dish: Dish) => Math.max(10, Math.round((dish.price * (0.9 + (hash(shop.id + dish.id) % 21) / 100)) / 10) * 10);

const WEIGHT: Record<Fit, number> = { sure: 0, likely: 2000, ask: 6000 };
const matchOf = (shop: Shop, d: Dish, f: Fit | "guess"): Match => ({ dish: d.id, shop, fit: f === "guess" ? "likely" : f, guess: f === "guess" || undefined, source: "sandbox", item: { id: `${shop.id}:${d.id}`, dish: d.id, name: d.name, price: estimate(shop, d), veg: d.veg, prepMin: d.prep, temp: d.temp } });

/** Shops worth trying for a dish, best first. Falls back to the nearest places, so the list is only empty when the map is. */
export function matchesFor(place: Place, id: DishId, limit = 14): Match[] {
  const d = getDish(id);
  const list = place.shops.flatMap((s) => { const f = fitOf(s, d); return f ? [matchOf(s, d, f)] : []; });
  const pool = list.length ? list : place.shops.filter((s) => ["restaurant", "fast_food", "cafe", "food_court"].includes(s.kind) && !(VEG_ONLY.test(s.name) && !d.veg)).map((s) => matchOf(s, d, "ask"));
  return pool.sort((a, b) => toDoor(place, a.shop) + WEIGHT[a.fit] + (a.guess ? 600 : 0) - toDoor(place, b.shop) - WEIGHT[b.fit] - (b.guess ? 600 : 0)).slice(0, limit);
}

export const swiggySearch = (q: string) => `https://www.swiggy.com/search?query=${encodeURIComponent(q)}`;
export const instamartSearch = (q: string) => `https://www.swiggy.com/instamart/search?custom_back=true&query=${encodeURIComponent(q)}`;
