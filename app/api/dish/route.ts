import { askJson, cached, failed } from "@/lib/server/net";

export interface DishPhoto { image?: string; page?: string }
interface Pages { query?: { pages?: { index: number; title: string; thumbnail?: { source: string }; terms?: { description?: string[] }; fullurl?: string }[] } }
const FOOD = /food|dish|dessert|cuisine|drink|beverage|snack|bread|sweet|curry|soup|cake|rice|meat|vegetable|fruit|sandwich|noodle|confection|breakfast|meal|pastry|cheese|sauce|stew|salad/i;

/** Finds a photo for a dish that isn't in our own list. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return failed("Type a dish", 400);
  try {
    const p = new URLSearchParams({ action: "query", format: "json", formatversion: "2", generator: "search", gsrsearch: `${q} food`, gsrlimit: "6", prop: "pageimages|description|info", inprop: "url", piprop: "thumbnail", pithumbsize: "720", pilicense: "free" });
    const j = await askJson<Pages & { query?: { pages?: { description?: string }[] } }>(`https://en.wikipedia.org/w/api.php?${p}`);
    const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const hit = (j.query?.pages ?? []).toSorted((a, b) => a.index - b.index).find((x) => x.thumbnail && FOOD.test((x as { description?: string }).description ?? "") && words.some((w) => x.title.toLowerCase().includes(w.replace(/s$/, ""))));
    return cached({ image: hit?.thumbnail?.source, page: hit?.fullurl } satisfies DishPhoto, 604_800);
  } catch {
    return failed("No photo found");
  }
}
