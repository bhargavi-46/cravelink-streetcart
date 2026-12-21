import { askJson, cached, failed } from "@/lib/server/net";
import type { Feature } from "../place/route";

export interface RawShop { id: string; name: string; kind: string; street: string; lat: number; lng: number }

const KINDS = ["amenity:restaurant", "amenity:fast_food", "amenity:cafe", "amenity:ice_cream", "amenity:food_court", "shop:bakery", "shop:confectionery", "shop:pastry"];
const NOT_FOOD = /cyber|internet|gaming|dry ?clean|hostel|hospital|\batm\b|bank|closed/i;

async function near(lat: number, lng: number, km: number): Promise<RawShop[]> {
  const p = new URLSearchParams({ lat: String(lat), lon: String(lng), radius: String(km), limit: "50", lang: "en" });
  KINDS.forEach((k) => p.append("osm_tag", k));
  const j = await askJson<{ features: Feature[] }>(`https://photon.komoot.io/reverse?${p}`, 14_000);
  return j.features.flatMap((f): RawShop[] => {
    const x = f.properties;
    const name = String(x.name ?? "").trim();
    if (name.length < 3 || NOT_FOOD.test(name) || /^(mess|canteen|restaurant|hotel|cafe|shop)$/i.test(name)) return [];
    return [{ id: `${x.osm_type}${x.osm_id}`, name, kind: String(x.osm_value), street: String(x.street ?? x.locality ?? x.district ?? x.city ?? ""), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }];
  });
}

/** Real places from OpenStreetMap. Busy areas fill up nearby, so four more points widen the net; quiet ones search further out. */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  const lat = Number(s.get("lat")), lng = Number(s.get("lng"));
  if (!(lat > 6 && lat < 36 && lng > 68 && lng < 98)) return failed("That’s outside India", 400);
  try {
    let shops = await near(lat, lng, 3);
    if (shops.length < 12) shops = shops.concat(await near(lat, lng, 12));
    else if (shops.length > 38) {
      const d = 0.011;
      const more = await Promise.allSettled([[d, 0], [-d, 0], [0, d], [0, -d]].map(([a, b]) => near(lat + a, lng + b, 1.5)));
      shops = shops.concat(more.flatMap((m) => (m.status === "fulfilled" ? m.value : [])));
    }
    return cached({ shops: [...new Map(shops.map((x) => [x.id, x])).values()] }, 86_400);
  } catch {
    return failed("The restaurant map didn’t answer. Try again in a moment");
  }
}
