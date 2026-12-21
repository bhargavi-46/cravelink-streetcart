import type { DishId, Setup } from "@/lib/types";

/** Sandbox Instamart catalogue. Products are generic and prices are invented. */
export interface Product { key: string; query: string; name: string; size: string; price: number; mrp: number }

const list: Product[] = [
  { key: "paneer", query: "paneer", name: "Fresh paneer", size: "200 g", price: 95, mrp: 100 },
  { key: "onion", query: "onion", name: "Onion", size: "500 g", price: 22, mrp: 28 },
  { key: "tomato", query: "tomato", name: "Tomato", size: "250 g", price: 16, mrp: 20 },
  { key: "butter", query: "butter", name: "Salted butter", size: "100 g", price: 60, mrp: 62 },
  { key: "masala", query: "pav bhaji masala", name: "Pav bhaji masala sachet", size: "15 g", price: 10, mrp: 10 },
  { key: "friedonion", query: "fried onion", name: "Ready fried onions", size: "75 g", price: 39, mrp: 45 },
  { key: "cream", query: "fresh cream tetra pack", name: "Tetra-pack cream", size: "100 ml", price: 28, mrp: 30 },
  { key: "pav", query: "pav", name: "Pav", size: "4 pc", price: 25, mrp: 25 },
  { key: "bread", query: "bread", name: "Sandwich bread", size: "200 g", price: 28, mrp: 30 },
  { key: "cheese", query: "cheese spread", name: "Cheese spread", size: "100 g", price: 55, mrp: 58 },
  { key: "milk", query: "toned milk", name: "Toned milk", size: "500 ml", price: 30, mrp: 30 },
  { key: "icecream", query: "chocolate ice cream", name: "Chocolate ice cream cup", size: "100 ml", price: 40, mrp: 45 },
  { key: "chocmilk", query: "chocolate milk", name: "Chilled chocolate milk", size: "180 ml", price: 35, mrp: 35 },
  { key: "cocoa", query: "drinking chocolate", name: "Drinking chocolate sachets", size: "5 pc", price: 50, mrp: 50 },
  { key: "coffee", query: "instant coffee", name: "Instant coffee sachets", size: "5 pc", price: 15, mrp: 15 },
  { key: "ice", query: "ice cubes", name: "Ice cubes", size: "500 g", price: 35, mrp: 40 },
  { key: "momos", query: "frozen paneer momos", name: "Frozen paneer momos", size: "10 pc", price: 135, mrp: 150 },
  { key: "chutney", query: "schezwan chutney", name: "Schezwan chutney", size: "90 g", price: 45, mrp: 50 },
  { key: "cupbiryani", query: "instant cup biryani", name: "Instant cup biryani", size: "90 g", price: 65, mrp: 70 },
  { key: "curd", query: "curd", name: "Curd cup", size: "80 g", price: 12, mrp: 12 },
];

export const PRODUCTS: Record<string, Product> = Object.fromEntries(list.map((p) => [p.key, p]));

export interface Recipe { title: string; minutes: number; items: string[]; steps: string[]; swaps: { from: string; to: string }[] }

type Entry = Recipe | { reason: string };

export const SETUPS: { id: Setup; label: string }[] = [
  { id: "none", label: "No stove" },
  { id: "kettle", label: "Kettle only" },
  { id: "kitchen", label: "Full kitchen" },
];

const RECIPES: Partial<Record<DishId, Record<Setup, Entry>>> = {
  bhurji: {
    kitchen: {
      title: "Paneer bhurji with pav", minutes: 15,
      items: ["paneer", "onion", "tomato", "butter", "masala", "pav"],
      steps: ["Fry chopped onion in butter until golden", "Add tomato and masala, cook for 4 minutes", "Crumble in the paneer, stir for 2 minutes", "Toast the pav in the same pan"],
      swaps: [],
    },
    kettle: {
      title: "Kettle bhurji with pav", minutes: 9,
      items: ["paneer", "friedonion", "masala", "cream", "pav"],
      steps: ["Crumble paneer into a steel bowl", "Pour in boiling water, cover for 4 minutes, then drain", "Stir in masala, fried onions and cream", "Scoop it up with pav"],
      swaps: [
        { from: "Saucepan", to: "Kettle water and a covered steel bowl" },
        { from: "Chopped onion", to: "Ready fried onions" },
        { from: "Butter", to: "Tetra-pack cream" },
      ],
    },
    none: {
      title: "Cold paneer masala sandwich", minutes: 5,
      items: ["paneer", "cheese", "friedonion", "masala", "bread"],
      steps: ["Crumble paneer and mix with masala", "Stir in cheese spread and fried onions", "Fill the bread and press it flat"],
      swaps: [
        { from: "Saucepan", to: "No heating needed" },
        { from: "Butter", to: "Cheese spread" },
        { from: "Pav", to: "Sandwich bread" },
      ],
    },
  },
  momos: {
    kitchen: {
      title: "Pan-charred momos", minutes: 14,
      items: ["momos", "chutney", "curd"],
      steps: ["Steam the frozen momos for 10 minutes", "Coat with curd and chutney", "Sear in a hot pan until the edges char"],
      swaps: [{ from: "Tandoor", to: "Hot pan" }],
    },
    kettle: { reason: "Frozen momos need 10 minutes of real steam. A kettle can’t cook them through, so order this one." },
    none: { reason: "Frozen momos have to be cooked. Without a stove, order this one." },
  },
  shake: {
    kitchen: {
      title: "Blender chocolate shake", minutes: 5,
      items: ["milk", "icecream", "cocoa", "ice"],
      steps: ["Blend cold milk, ice cream and drinking chocolate", "Add ice and blend for 10 seconds more"],
      swaps: [],
    },
    kettle: {
      title: "Bottle-shaken chocolate shake", minutes: 6,
      items: ["milk", "icecream", "cocoa", "ice"],
      steps: ["Melt two sachets in a splash of kettle water", "Add cold milk, ice cream and ice to a lidded bottle", "Pour in the chocolate and shake for a minute"],
      swaps: [{ from: "Blender", to: "Lidded bottle" }],
    },
    none: {
      title: "No-heat chocolate shake", minutes: 3,
      items: ["chocmilk", "icecream", "ice"],
      steps: ["Put everything in a lidded bottle", "Shake for a minute"],
      swaps: [{ from: "Blender", to: "Lidded bottle" }, { from: "Melted cocoa", to: "Ready chocolate milk" }],
    },
  },
  coffee: {
    kitchen: { title: "Blender cold coffee", minutes: 4, items: ["milk", "coffee", "ice"], steps: ["Blend milk, coffee, sugar and ice until frothy"], swaps: [] },
    kettle: { title: "Bottle cold coffee", minutes: 4, items: ["milk", "coffee", "ice"], steps: ["Dissolve coffee in a splash of kettle water", "Shake with cold milk and ice in a lidded bottle"], swaps: [{ from: "Blender", to: "Lidded bottle" }] },
    none: { title: "Shaken cold coffee", minutes: 4, items: ["milk", "coffee", "ice"], steps: ["Shake coffee with a little cold milk until dissolved", "Top up with milk and ice, shake again"], swaps: [{ from: "Blender", to: "Lidded bottle" }] },
  },
  biryani: {
    kitchen: { reason: "Dum biryani takes over an hour from scratch. Ordering is quicker and cheaper for one plate." },
    kettle: {
      title: "Cup biryani with curd", minutes: 8,
      items: ["cupbiryani", "friedonion", "curd"],
      steps: ["Fill the cup with boiling water and cover for 6 minutes", "Top with fried onions, eat with curd"],
      swaps: [{ from: "Dum pot", to: "Instant cup" }],
    },
    none: { reason: "Biryani needs heat. Without a kettle or stove, order this one." },
  },
};

export function recipeFor(dish: DishId, setup: Setup): Entry {
  return RECIPES[dish]?.[setup] ?? { reason: "There’s no hostel recipe for this dish yet, so order this one." };
}
