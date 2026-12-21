import { DISHES, DISH_IDS } from "@/data/dishes";
import type { DishId } from "./types";

export interface Craving { dish: DishId; flavour: string[]; texture: string[]; ingredients: string[]; heard: string[] }
export interface Parsed { cravings: Craving[]; vegOnly: boolean }

const FLAVOUR: [RegExp, string][] = [
  [/\b(spicy|teekh?a|tikha|masaledar|chatpata)\b|तीखा/i, "Spicy"],
  [/\b(sweet|meeth?a)\b|मीठा/i, "Sweet"],
  [/\b(tandoori|smoky)\b/i, "Smoky"],
  [/\b(cheesy|cheese)\b/i, "Cheesy"],
  [/\b(buttery|makhani|butter)\b/i, "Buttery"],
  [/\b(tangy|khatta)\b/i, "Tangy"],
];
const TEXTURE: [RegExp, string][] = [
  [/\b(crispy|crunchy|kurkur[ae]|karar[ae])\b|कुरकुरा/i, "Crispy"],
  [/\b(thand[ai]|iced|cold|chilled)\b|ठंडा/i, "Ice cold"],
  [/\b(garam|hot)\b|गरम/i, "Hot"],
  [/\b(creamy|malai)\b/i, "Creamy"],
  [/\bthick\b/i, "Thick"],
];

const pick = (table: [RegExp, string][], text: string) =>
  table.flatMap(([re, label]) => { const m = text.match(re); return m ? [{ label, heard: m[0] }] : []; });

/** Rule-based and on-device: finds dishes, then attaches the words around each one. */
export function parseCraving(text: string): Parsed {
  const clean = text.replace(/https?:\/\/\S+/g, " ");
  const parts = clean.split(/\s*(?:,|\+|&|\baur\b|\band\b|\bwith\b|\bphir\b|\bthen\b|और)\s*/i).filter(Boolean);
  const found = new Map<DishId, Craving>();
  for (const part of parts) {
    const low = part.toLowerCase();
    for (const id of DISH_IDS) {
      const word = DISHES[id].words.find((w) => low.includes(w));
      if (!word || found.has(id)) continue;
      const info = DISHES[id];
      const f = pick(FLAVOUR, part);
      const t = pick(TEXTURE, part);
      found.set(id, {
        dish: id,
        flavour: [...new Set([...f.map((x) => x.label), ...info.flavour])].slice(0, 3),
        texture: [...new Set([...t.map((x) => x.label), ...info.texture])].slice(0, 3),
        ingredients: info.ingredients,
        heard: [word, ...f.map((x) => x.heard), ...t.map((x) => x.heard)],
      });
    }
  }
  return { cravings: [...found.values()].slice(0, 3), vegOnly: /\b(veg|vegetarian|shakahari)\b/i.test(clean) && !/\bnon[- ]?veg\b/i.test(clean) };
}

export type LinkKind = "Instagram Reel" | "YouTube Short";
export function linkKind(text: string): LinkKind | "other" | null {
  const url = text.match(/(?:https?:\/\/|www\.)\S+/i)?.[0];
  if (!url) return null;
  if (/instagram\.com\/(?:[\w.]+\/)?(?:reels?|p)\//i.test(url)) return "Instagram Reel";
  if (/youtube\.com\/shorts\/|youtu\.be\//i.test(url)) return "YouTube Short";
  return "other";
}

/** Ranks dishes by the photo's dominant colour. A shortlist for the student to confirm, not recognition. */
export function guessFromColour(r: number, g: number, b: number): DishId[] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const light = (max + min) / 510;
  if (light < 0.32) return ["shake", "brownie", "coffee", "momos"];
  if (r > g * 1.35 && g >= b) return ["momos", "biryani", "roll", "bhurji"];
  if (r > b * 1.35) return ["bhurji", "biryani", "roll", "coffee"];
  return ["coffee", "momos", "roll", "shake"];
}
