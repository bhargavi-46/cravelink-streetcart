import type { DishId, Temp } from "@/lib/types";
import { DISH_ROWS, INGREDIENT_ROWS } from "./catalogue";
import { COUSINS } from "./cousins";

export interface Dish {
  id: DishId;
  name: string;
  words: string[];
  group: string;
  temp: Temp;
  veg: boolean;
  /** Sold both ways, like momos. */
  either: boolean;
  prep: number;
  price: number;
  ingredients: string[];
  photo?: string;
  /** For a variation, the plain names it contains: "momo" for paneer momos. */
  plain?: string[];
  /** Set when the dish came from the person's own words, not from our list. */
  custom?: true;
}
export interface Ingredient { name: string; size: string; price: number }

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, "-").replace(/^-|-$/g, "");
const rows = (s: string) => s.trim().split("\n").map((r) => r.split("|"));

export const DISHES: Dish[] = rows(DISH_ROWS).map(([name, words, group, temp, veg, prep, price, , ingredients]) => ({
  id: slug(name), name, words: [name.toLowerCase(), ...words.split(",")], group, temp: temp === "c" ? "cold" : "hot",
  veg: veg !== "n", either: veg === "b", prep: +prep, price: +price, ingredients: ingredients.split(","), photo: `/food/${slug(name)}.webp`,
}));
export const INGREDIENTS = new Map(rows(INGREDIENT_ROWS).map(([name, size, price]) => [name, { name, size, price: +price } as Ingredient]));

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const cousins: Dish[] = COUSINS.trim().split(/[\n,]/).map((c) => {
  const words = c.replace("!", "").trim().split("=");
  const base = DISHES.find((d) => d.words.includes(words[0]))!;
  return { ...base, id: slug(words[0]), name: capital(words[0]), words, plain: base.words.filter((w) => !words.includes(w) && words[0].includes(w)), veg: !c.includes("!"), either: false, ingredients: [], photo: undefined };
});
const taken = new Set(cousins.flatMap((c) => c.words));
for (const d of DISHES) d.words = d.words.filter((w) => !taken.has(w));
/** Every dish the app knows by name. DISHES are the ones with their own photo and ingredients. */
export const KNOWN: Dish[] = [...DISHES, ...cousins];

const byId = new Map(KNOWN.map((d) => [d.id, d]));
export const givePhoto = (id: DishId, photo: string) => { const d = byId.get(id); if (d) byId.set(id, { ...d, photo }); };

/** Turns any words into a dish, so nothing someone craves is ever refused. */
export function customDish(name: string): Dish {
  const id = `x-${slug(name)}`;
  const had = byId.get(id);
  const cold = /\b(cold|iced?|chilled|frozen|juice|shake|lassi|soda|kulfi|salad)\b/i.test(name);
  const dish: Dish = had ?? { id, name: capital(name), words: [name.toLowerCase()], group: "any", temp: cold ? "cold" : "hot", veg: !/chicken|mutton|fish|egg|prawn|pork|beef|crab|duck|lamb/i.test(name), either: false, prep: 12, price: 180, ingredients: [], custom: true };
  byId.set(id, dish);
  return dish;
}
export const getDish = (id: DishId): Dish => byId.get(id) ?? customDish(id.replace(/^x-/, "").replace(/-/g, " "));

export const SHELVES: { id: string; label: string; groups: string[] }[] = [
  { id: "all", label: "Everything", groups: [] },
  { id: "street", label: "Street and snacks", groups: ["street", "snack", "roll", "momo", "egg"] },
  { id: "rice", label: "Biryani and curries", groups: ["biryani", "north", "thali", "kebab", "seafood"] },
  { id: "south", label: "South Indian and breakfast", groups: ["south", "breakfast"] },
  { id: "world", label: "Noodles, burgers, pizza", groups: ["chinese", "asian", "burger", "pizza", "italian", "mexican", "continental", "cafe", "healthy"] },
  { id: "sweet", label: "Sweets and bakes", groups: ["sweet", "bakery", "dessert", "icecream"] },
  { id: "drinks", label: "Drinks", groups: ["coffee", "tea", "shake", "drink"] },
];
