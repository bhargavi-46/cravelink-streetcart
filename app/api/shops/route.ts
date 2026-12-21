import { inIndia, shopsNear } from "@/lib/open-data";
import { cached, failed } from "@/lib/server/net";

/** Real places to eat, from OpenStreetMap. */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  const lat = Number(s.get("lat")), lng = Number(s.get("lng"));
  if (!inIndia(lat, lng)) return failed("That’s outside India", 400);
  try {
    const shops = await shopsNear(lat, lng);
    return cached({ shops }, shops.length ? 86_400 : 300);
  } catch {
    return failed("The restaurant map didn’t answer. Try again in a moment");
  }
}
