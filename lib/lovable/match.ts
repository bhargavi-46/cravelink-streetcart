import { dishesIn, type CityId, type Dish } from "./catalog";
import { DISH_WORDS, type DishKey } from "./crave-parse";
import { isDineoutLive, type LocationPin } from "./cravelink-rules";

/** When the exact dish isn't on this lane, the closest thing that is. */
const NEAREST: Partial<Record<DishKey, DishKey>> = { buffet: "biryani", haleem: "biryani", lassi: "shake", burger: "paneer" };

/** Words that say how someone wants food, not which food. */
const FILLER = new Set([
  "and", "aur", "with", "the", "some", "want", "wanna", "chahiye", "bhai", "yaar", "please", "pls", "order", "get", "give", "me", "ek", "do",
  "one", "two", "plate", "spicy", "extra", "thanda", "thandi", "garam", "hot", "love", "near", "from", "reel", "reels", "shorts", "www",
  "instagram", "youtube", "com", "https", "http", "watch", "pcs", "for", "craving", "khana", "kuch", "bhi", "hai", "the", "this", "that",
]);

const words = (text: string) => (text.toLowerCase().match(/[a-z]+|\d+/g) ?? []).filter((word) => word.length > 1 && !FILLER.has(word));

/** Edit distance with swapped letters counted as one edit, so "noodels" still reads as "noodles". */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  }
  return d[a.length]![b.length]!;
}

/** Same word, or one slip apart in a word long enough that a slip can't make it a different food. */
const same = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && Math.abs(a.length - b.length) <= 1 && distance(a, b) <= 1);

/** Buffets only count where Dineout can actually book them. */
export const bookable = (dish: Dish, pin: LocationPin) => dish.category !== "Buffet/Dineout" || isDineoutLive(pin);

/** The first dish on this lane with that key, or with the nearest key when the lane has none. */
export function bestDish(key: DishKey, city: CityId, pin: LocationPin): Dish | null {
  const pool = dishesIn(city).filter((dish) => bookable(dish, pin));
  const near = NEAREST[key];
  return pool.find((dish) => dish.keys.includes(key)) ?? (near ? pool.find((dish) => dish.keys.includes(near)) : undefined) ?? null;
}

/** Splits "biryani, hakka noodles and a cold coffee" into one phrase per dish. */
const PHRASE_BREAK = /\s*(?:,|;|\n|\+|&|\band\b|\baur\b|\bwith\b|\bor\b|\bplus\b|\bthen\b)\s*/i;

export type Found = { picks: Dish[]; asked: string[] };

/**
 * Finds a dish on this lane for each thing asked for. A dish named in two or more words wins outright,
 * then the dish family (momos, biryani, shake…), then any dish sharing a single word with the phrase.
 */
export function findDishes(text: string, city: CityId, pin: LocationPin): Found {
  const pool = dishesIn(city).filter((dish) => bookable(dish, pin));
  const named = pool.map((dish) => ({ dish, words: words(`${dish.name} ${dish.category}`) }));
  const picks: Dish[] = [];
  const asked: string[] = [];
  const add = (dish: Dish | null) => {
    if (dish && !picks.includes(dish)) picks.push(dish);
  };

  for (const phrase of text.split(PHRASE_BREAK)) {
    const said = words(phrase);
    if (!said.length) continue;
    let best: Dish | null = null;
    let bestScore = 0;
    let bestLength = 0;
    for (const { dish, words: own } of named) {
      const score = said.filter((word) => own.some((mine) => same(word, mine))).length;
      if (score > bestScore || (score === bestScore && score > 0 && own.length < bestLength)) {
        best = dish;
        bestScore = score;
        bestLength = own.length;
      }
    }
    const lower = phrase.toLowerCase();
    const key = DISH_WORDS.map(([dishKey, pattern]) => ({ dishKey, at: pattern.exec(lower)?.index ?? -1 })).filter((hit) => hit.at >= 0).sort((a, b) => a.at - b.at)[0]?.dishKey;
    const pick = bestScore >= 2 ? best : key ? bestDish(key, city, pin) : bestScore === 1 ? best : null;
    if (pick) {
      add(pick);
      asked.push(said.join(" "));
    }
  }

  // A family named without a break ("momos shake") still gets its own dish.
  const lower = text.toLowerCase();
  for (const [key, pattern] of DISH_WORDS) {
    if (pattern.test(lower) && !picks.some((dish) => dish.keys.includes(key))) {
      const dish = bestDish(key, city, pin);
      if (dish && !picks.includes(dish)) {
        add(dish);
        if (!asked.some((phrase) => phrase.includes(key))) asked.push(key);
      }
    }
  }
  return { picks, asked };
}
