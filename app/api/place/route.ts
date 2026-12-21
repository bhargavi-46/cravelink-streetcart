import { askJson, cached, failed } from "@/lib/server/net";

export interface PlaceInfo { name: string; area: string; pin?: string; lat: number; lng: number }
export interface Feature { properties: Record<string, string | number | undefined>; geometry: { coordinates: [number, number] } }
interface Office { Name: string; District: string; State: string; DeliveryStatus: string; BranchType: string }

const PHOTON = "https://photon.komoot.io";
const INDIA = "68.1,6.5,97.5,35.7";
const uniq = (xs: (string | number | undefined)[]) => [...new Set(xs.filter(Boolean).map(String))];

function toPlace(f: Feature): PlaceInfo | null {
  const p = f.properties;
  if (p.countrycode !== "IN") return null;
  const [name, ...rest] = uniq([p.name, p.locality, p.district, p.city, p.county, p.state]);
  if (!name) return null;
  return { name, area: rest.slice(0, 3).join(", "), pin: p.postcode ? String(p.postcode).replace(/\s/g, "") : undefined, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
}
const search = async (q: string, limit = 7) => (await askJson<{ features: Feature[] }>(`${PHOTON}/api/?${new URLSearchParams({ q, limit: String(limit), bbox: INDIA, lang: "en" })}`)).features;

/** India Post names the pincode; the map finds where it is. */
async function byPin(pin: string): Promise<PlaceInfo[]> {
  const [post, osm] = await Promise.allSettled([
    askJson<{ PostOffice: Office[] | null }[]>(`https://api.postalpincode.in/pincode/${pin}`, 7000),
    askJson<{ lat: string; lon: string; display_name: string }[]>(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ postalcode: pin, countrycodes: "in", format: "json", limit: "1" })}`, 7000),
  ]);
  const offices = post.status === "fulfilled" ? post.value[0]?.PostOffice ?? [] : [];
  const main = offices.find((o) => /head|sub/i.test(o.BranchType) && o.DeliveryStatus === "Delivery") ?? offices[0];
  const spot = osm.status === "fulfilled" ? osm.value[0] : undefined;
  const name = main ? main.Name.replace(/\s*\(.*?\)|\s+(S\.?O|H\.?O|B\.?O|G\.?P\.?O)\.?$/gi, "") : spot?.display_name.split(",").map((s) => s.trim()).find((s) => s !== pin) ?? "";
  const area = main ? uniq([main.District, main.State]).filter((x) => x !== name).join(", ") : "";
  if (spot) return [{ name: name || pin, area, pin, lat: +spot.lat, lng: +spot.lon }];
  if (!main) return [];
  for (const q of [`${name}, ${main.District}`, `${main.District}, ${main.State}`]) {
    const f = (await search(q, 1).catch(() => []))[0];
    if (f) return [{ name, area, pin, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }];
  }
  return [];
}

export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  const q = (s.get("q") ?? "").trim().slice(0, 80);
  const lat = Number(s.get("lat")), lng = Number(s.get("lng"));
  try {
    if (s.has("lat")) {
      if (!(lat > 6 && lat < 36 && lng > 68 && lng < 98)) return failed("That’s outside India", 400);
      const j = await askJson<{ features: Feature[] }>(`${PHOTON}/reverse?lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&limit=1&lang=en`);
      const p = j.features[0] && toPlace(j.features[0]);
      return cached({ places: [{ name: p?.name ?? "Your location", area: p?.area ?? "", pin: p?.pin, lat, lng }] }, 86_400);
    }
    const pin = q.replace(/\s/g, "");
    if (/^\d+$/.test(pin)) {
      if (!/^[1-9]\d{5}$/.test(pin)) return cached({ places: [] }, 60);
      return cached({ places: await byPin(pin) }, 604_800);
    }
    if (q.length < 3) return cached({ places: [] }, 60);
    const seen = new Set<string>();
    const places = (await search(q)).flatMap((f) => { const p = toPlace(f); const k = `${p?.name}|${p?.area}`; if (!p || seen.has(k)) return []; seen.add(k); return [p]; });
    return cached({ places: places.slice(0, 6) }, 604_800);
  } catch {
    return failed("The map service didn’t answer. Try again in a moment");
  }
}
