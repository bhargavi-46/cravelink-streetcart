import { KNOWN, customDish, type Dish } from "@/data/dishes";
import type { DishId } from "./types";

export interface Craving { dish: DishId; notes: string[] }
export interface Parsed { cravings: Craving[]; vegOnly: boolean }

const NOTES: [RegExp, string][] = [
  [/\b(spicy|teekh?a|tikha|masaledar|chatpata|mirchi)\b|तीखा/i, "Spicy"], [/\b(sweet|meeth?a)\b|मीठा/i, "Sweet"], [/\b(tandoori|smoky|smoked)\b/i, "Smoky"],
  [/\b(cheesy|cheese burst|extra cheese)\b/i, "Cheesy"], [/\b(buttery|makhan|makhani|butter loaded)\b/i, "Buttery"], [/\b(tangy|khatta)\b/i, "Tangy"],
  [/\b(crispy|crunchy|kurkur[ae]|kurkure|karar[ae])\b|कुरकुरा/i, "Crispy"], [/\b(thand[ai]|iced|chilled)\b|ठंडा/i, "Ice cold"], [/\b(garam|piping hot)\b|गरम/i, "Hot"],
  [/\b(creamy|malai)\b/i, "Creamy"], [/\b(jain)\b/i, "Jain"], [/\b(homemade|ghar ka)\b/i, "Home style"],
];
const notesIn = (t: string) => [...new Set(NOTES.flatMap(([re, l]) => (re.test(t) ? [l] : [])))].slice(0, 3);

/** Longest names first, so "cold coffee" is read before "coffee". */
const INDEX = KNOWN.flatMap((d) => d.words.map((w) => ({ w, dish: d, hindi: /[\u0900-\u097f]/.test(w) }))).sort((a, b) => b.w.length - a.w.length);
const plural = (w: string) => `${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s-]*")}(?:e?s)?`;
const PATTERNS = INDEX.map((x) => ({ ...x, re: x.hindi ? new RegExp(x.w, "g") : new RegExp(`(?<![a-z])${plural(x.w)}(?![a-z])`, "gi") }));
/** Words too common in captions to trust there unless they are the only clue. */
const WEAK = new Set(["roll", "rolls", "tea", "toast", "cake", "juice", "corn", "soup", "wings", "saag", "roti", "vada", "sausage", "wrap", "pork", "egg", "anda", "dal", "bao", "cookie", "cookies"]);

const clean = (s: string) => s.normalize("NFKC").replace(/https?:\/\/\S+/g, " ").replace(/[_*~]/g, " ");
/** #pavbhaji and #pav_bhaji both become "pav bhaji" when we know the dish. */
const openTags = (s: string) => s.replace(/#([\p{L}\p{N}_]+)/gu, (_, tag: string) => {
  const t = tag.toLowerCase().replace(/_/g, "");
  const hit = INDEX.find((x) => x.w.length > 3 && t.includes(x.w.replace(/\s/g, "")));
  return ` ${hit ? hit.w : ""} `;
});

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

interface Hit { dish: Dish; at: number; weak: boolean }
function scan(text: string): Hit[] {
  let rest = text;
  const hits: Hit[] = [];
  for (const { re, dish, w } of PATTERNS) {
    rest = rest.replace(re, (m, ...a) => {
      hits.push({ dish, at: a.find((x) => typeof x === "number") as number, weak: WEAK.has(w) });
      return " ".repeat(m.length);
    });
  }
  return hits.sort((a, b) => a.at - b.at);
}

const FILLER = /\b(i|im|want|wanna|need|craving|crave|for|some|a|an|the|my|me|we|of|to|eat|have|get|find|order|near|nearby|here|please|pls|plz|bhai|yaar|yar|bro|mujhe|mera|mere|chahiye|chaiye|khana|khane|khaana|hai|ka|ki|ke|wala|wali|wale|reel|video|short|shorts|with|and|or|aur|then|phir|also|from|in|at|on|best|good|really|very|bahut|ekdum|spicy|crispy|crunchy|thanda|garam|teekha|hot|yummy|tasty|delicious|food|dish|kuch|something|like|today|tonight|now|under|rs|rupees|price|mood|du|do|de|dena|lao|khilao|plate|one|two|ek|img|image|photo|pic|picture|screenshot|whatsapp|download|jpeg|jpg|png|webp|unnamed|copy|dsc|pxl)\b/gi;
export const leftover = (t: string) => clean(t).replace(/[^\p{L}\p{M}\s'-]/gu, " ").replace(FILLER, " ").replace(/\s+/g, " ").trim();

export const wantsVeg = (t: string) => /\b(pure veg|veg only|only veg|vegetarian|shakahari|jain)\b/i.test(t);

/** Finds known dishes in a caption, a sentence or a file name. */
export function readDishes(raw: string, { typed = false, max = 3 } = {}): Craving[] {
  const text = openTags(clean(raw));
  let hits = scan(text);
  const strong = hits.filter((h) => !h.weak);
  if (!typed && strong.length) hits = strong;
  // "Paneer momos #momos" is one dish, not two.
  if (!typed) hits = hits.filter((h) => !hits.some((x) => x.dish.plain?.some((w) => h.dish.words.includes(w))));
  const seen = new Map<DishId, Craving>();
  for (const h of hits) {
    if (seen.has(h.dish.id)) continue;
    const before = hits.filter((x) => x.at < h.at).at(-1)?.at ?? 0, after = hits.find((x) => x.at > h.at)?.at ?? text.length;
    seen.set(h.dish.id, { dish: h.dish.id, notes: notesIn(typed ? text.slice(hits[0] === h ? 0 : Math.max(before, h.at - 24), after) : text) });
  }
  return [...seen.values()].slice(0, max);
}

/** Typed or spoken words. Fixes small typos, and keeps an unknown dish as its own dish. */
export function readCraving(text: string): Parsed {
  const vegOnly = wantsVeg(text);
  const found: Craving[] = [];
  for (const part of clean(text).split(/\s*(?:,|\+|&|;|\n|\baur\b|\band\b|\bwith\b|\bphir\b|\bthen\b|और)\s*/i)) {
    if (!part.trim()) continue;
    const direct = readDishes(part, { typed: true });
    if (direct.length) { found.push(...direct); continue; }
    const words = leftover(part).toLowerCase();
    if (words.length < 3) continue;
    const near = suggest(words, 1, true)[0];
    if (near) found.push({ dish: near.id, notes: notesIn(part) });
    else if (words.split(" ").length <= 5) found.push({ dish: customDish(words).id, notes: notesIn(part) });
  }
  return { cravings: [...new Map(found.map((c) => [c.dish, c])).values()].slice(0, 3), vegOnly };
}

/** Search box suggestions: starts with, then contains, then close spelling. */
export function suggest(query: string, limit = 7, closeOnly = false): Dish[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const score = (d: Dish) => {
    let best = 99;
    d.words.forEach((w, i) => {
      const first = i === 0 ? 0 : 0.5;
      if (!closeOnly) {
        if (w.startsWith(q)) best = Math.min(best, first);
        else if (w.split(" ").some((x) => x.startsWith(q))) best = Math.min(best, i === 0 ? 0.1 : 1.5);
        else if (q.length > 3 && w.includes(q)) best = Math.min(best, 2 + first);
      }
      const max = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;
      if (max && q.length >= 4 && q[0] === w[0]) { const e = distance(q, w, max); if (e <= max) best = Math.min(best, 3 + e); }
    });
    // Between equal matches, the well-known dish comes before its variations.
    return best + (d.ingredients.length ? 0 : 0.2);
  };
  return KNOWN.map((d) => ({ d, s: score(d) })).filter((x) => x.s < 99).sort((a, b) => a.s - b.s).slice(0, limit).map((x) => x.d);
}

export const findUrl = (t: string) => t.match(/(?:https?:\/\/|www\.)[^\s<>"']+|(?:^|\s)((?:[a-z0-9-]+\.)+(?:com|in|be|watch|it|app|net|org|co)\/[^\s<>"']+)/i)?.[0].trim() ?? null;
