/**
 * Reads a craving out of whatever the student gives us: a Reel or Shorts link,
 * a caption, words read off a screenshot, or Hinglish typed or spoken.
 * It only reads; matching against shops happens in the route.
 */
export type CityId = "diu" | "bengaluru" | "hyderabad";
export type DishKey =
  "momos" | "biryani" | "shake" | "burger" | "lassi" | "paneer" | "haleem" | "buffet";

export type CraveSignal = {
  dishes: DishKey[];
  city: CityId | null;
  area: string | null;
  buffet: boolean;
  price: number | null;
  source: "reel" | "shorts" | "link" | "text";
  words: string;
};

export const DISH_WORDS: [DishKey, RegExp][] = [
  ["buffet", /\b(buffet|unlimited|all you can eat|ayce)\b|बुफे/],
  ["haleem", /\bhaleem\b|हलीम/],
  ["momos", /\b(momos?|dumplings?|dim ?sum)\b|मोमो/],
  ["biryani", /\b(biry?ani|biriyani|dum pukht|pulao)\b|बिरयानी/],
  ["shake", /\b(shakes?|milkshake|thick ?shake|oreo|cold coffee|frappe|thanda|thandi)\b|शेक/],
  ["lassi", /\b(lassi|mango)\b|लस्सी/],
  ["burger", /\b(burgers?|zinger)\b|बर्गर/],
  ["paneer", /\b(paneer|power bowl|salad|bowl)\b|पनीर/],
];

const CITY_WORDS: [CityId, RegExp, string][] = [
  ["hyderabad", /\b(habsiguda|habsi guda)\b/, "Habsiguda, Hyderabad"],
  ["hyderabad", /\b(hyderabad|hyd|secunderabad|500007|nizam)\b|हैदराबाद/, "Hyderabad"],
  ["bengaluru", /\b(koramangala)\b/, "Koramangala, Bengaluru"],
  ["bengaluru", /\b(bengaluru|bangalore|blr|560034)\b/, "Bengaluru"],
  ["diu", /\b(diu|362520)\b/, "Diu"],
];

/** Turns a link into the words hidden in its path, so a slug like /reel/hyd-299-buffet reads as text. */
function linkWords(raw: string): string {
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch {
    /* keep raw text when the link has a broken escape */
  }
  return text
    .replace(/https?:\/\/(www\.|m\.)?/gi, " ")
    .replace(/(instagram\.com|youtube\.com|youtu\.be|facebook\.com)/gi, " ")
    .replace(/[\\/_\-.+?=&#%]+/g, " ");
}

export function readCraving(input: string): CraveSignal {
  const raw = input.trim();
  const source: CraveSignal["source"] = /instagram\.com\/(reel|reels|p)\//i.test(raw)
    ? "reel"
    : /(youtube\.com\/shorts|youtu\.be)/i.test(raw)
      ? "shorts"
      : /https?:\/\//i.test(raw)
        ? "link"
        : "text";
  const words = linkWords(raw).toLowerCase().replace(/\s+/g, " ").trim();
  const found: { key: DishKey; at: number }[] = [];
  for (const [key, pattern] of DISH_WORDS) {
    const hit = pattern.exec(words);
    if (hit) found.push({ key, at: hit.index });
  }
  found.sort((a, b) => a.at - b.at);
  const city = CITY_WORDS.find(([, pattern]) => pattern.test(words));
  const priceHit =
    /(?:₹|rs\.?|inr)\s?(\d{2,4})\b/.exec(words) ??
    /\b(\d{3})\b(?=.{0,40}\b(buffet|unlimited|only|deal)\b)/.exec(words);
  return {
    dishes: found.map((item) => item.key),
    city: city ? city[0] : null,
    area: city ? city[2] : null,
    buffet: found.some((item) => item.key === "buffet"),
    price: priceHit ? Number(priceHit[1]) : null,
    source,
    words,
  };
}

/** A dish worth sending as its own StreetCart stop. A buffet is a place to sit, not a parcel. */
export function deliverableDishes(signal: CraveSignal): DishKey[] {
  return [...new Set(signal.dishes.filter((key) => key !== "buffet"))];
}
