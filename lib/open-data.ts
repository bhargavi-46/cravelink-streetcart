/**
 * Places, shops and dish photos from free public services. Runs on the server first. When a host's
 * shared address is refused, the same code runs in the visitor's browser instead.
 */
export interface PlaceInfo { name: string; area: string; pin?: string; lat: number; lng: number }
export interface RawShop { id: string; name: string; kind: string; street: string; lat: number; lng: number }
export interface DishPhoto { image?: string; page?: string }

interface Feature { properties: Record<string, string | number | undefined>; geometry: { coordinates: [number, number] } }
interface Office { Name: string; District: string; State: string; DeliveryStatus: string; BranchType: string }
interface Nomi { osm_type: string; osm_id: number; lat: string; lon: string; type: string; name: string; display_name: string; address?: Record<string, string> }

export const UA = "cravelink-prototype/1.0";
const PHOTON = "https://photon.komoot.io";
const NOMINATIM = "https://nominatim.openstreetmap.org";
const INDIA = "68.1,6.5,97.5,35.7";
export const inIndia = (lat: number, lng: number) => lat > 6 && lat < 36 && lng > 68 && lng < 98;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function get<T>(url: string, ms = 8000): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (typeof window === "undefined") headers["User-Agent"] = UA;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(ms), referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

/** Uses the first list with something in it. The backup starts when the lead fails, finds nothing or is slow. */
async function backedUp<T>(lead: () => Promise<T[]>, backup: () => Promise<T[]>, after: number): Promise<T[]> {
  let won = false, answered = false;
  const full = async (p: Promise<T[]>) => { const v = await p; answered = true; if (!v.length) throw new Error("empty"); return v; };
  const first = full(lead());
  first.then(() => { won = true; }, () => {});
  const second = Promise.race([first.then(() => {}, () => {}), sleep(after)]).then(() => (won ? first : full(backup())));
  try { return await Promise.any([first, second]); } catch { if (answered) return []; throw new Error("No service answered"); }
}

const uniq = (xs: (string | number | undefined)[]) => [...new Set(xs.filter(Boolean).map(String))];
const tidyPin = (p?: string | number) => (p ? String(p).replace(/\s/g, "") : undefined);

function fromPhoton(f: Feature): PlaceInfo[] {
  const p = f.properties;
  const [name, ...rest] = uniq([p.name, p.locality, p.district, p.city, p.county, p.state]);
  if (p.countrycode !== "IN" || !name) return [];
  return [{ name, area: rest.slice(0, 3).join(", "), pin: tidyPin(p.postcode), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }];
}
function fromNominatim(n: Nomi): PlaceInfo[] {
  const a = n.address ?? {};
  const [name, ...rest] = uniq([n.name, a.neighbourhood, a.suburb, a.village ?? a.town ?? a.city, a.state_district, a.state]);
  return name ? [{ name, area: rest.slice(0, 3).join(", "), pin: tidyPin(a.postcode), lat: +n.lat, lng: +n.lon }] : [];
}

export async function placesNamed(q: string): Promise<PlaceInfo[]> {
  const found = await backedUp(
    async () => (await get<{ features: Feature[] }>(`${PHOTON}/api/?${new URLSearchParams({ q, limit: "7", bbox: INDIA, lang: "en" })}`)).features.flatMap(fromPhoton),
    async () => (await get<Nomi[]>(`${NOMINATIM}/search?${new URLSearchParams({ q, countrycodes: "in", format: "jsonv2", addressdetails: "1", limit: "7", "accept-language": "en" })}`)).flatMap(fromNominatim),
    2200,
  );
  return [...new Map(found.map((p) => [`${p.name}|${p.area}`, p])).values()].slice(0, 6);
}

export async function placeAt(lat: number, lng: number): Promise<PlaceInfo> {
  const [p] = await backedUp(
    async () => (await get<{ features: Feature[] }>(`${PHOTON}/reverse?lat=${lat}&lon=${lng}&limit=1&lang=en`)).features.flatMap(fromPhoton),
    async () => fromNominatim(await get<Nomi>(`${NOMINATIM}/reverse?lat=${lat}&lon=${lng}&format=jsonv2&zoom=16&accept-language=en`)),
    2200,
  );
  return { name: p?.name ?? "Your location", area: p?.area ?? "", pin: p?.pin, lat, lng };
}

/** India Post names the pincode; the map finds where it is. Throws when the services fail, so "not found" always means not found. */
export async function placeForPin(pin: string): Promise<PlaceInfo[]> {
  const [post, osm] = await Promise.allSettled([
    get<{ PostOffice: Office[] | null }[]>(`https://api.postalpincode.in/pincode/${pin}`, 7000),
    get<Nomi[]>(`${NOMINATIM}/search?${new URLSearchParams({ postalcode: pin, countrycodes: "in", format: "jsonv2", limit: "1", "accept-language": "en" })}`, 7000),
  ]);
  const offices = post.status === "fulfilled" ? post.value[0]?.PostOffice ?? [] : [];
  const main = offices.find((o) => /head|sub/i.test(o.BranchType) && o.DeliveryStatus === "Delivery") ?? offices[0];
  const spot = osm.status === "fulfilled" ? osm.value[0] : undefined;
  const name = main ? main.Name.replace(/\s*\(.*?\)|\s+(S\.?O|H\.?O|B\.?O|G\.?P\.?O)\.?$/gi, "") : spot?.display_name.split(",").map((s) => s.trim()).find((s) => s !== pin) ?? "";
  const area = main ? uniq([main.District, main.State]).filter((x) => x !== name).join(", ") : "";
  if (spot) return [{ name: name || pin, area, pin, lat: +spot.lat, lng: +spot.lon }];
  if (main) {
    for (const q of [`${name}, ${main.District}`, `${main.District}, ${main.State}`]) {
      const [p] = await placesNamed(q);
      if (p) return [{ name, area, pin, lat: p.lat, lng: p.lng }];
    }
  }
  if (post.status === "rejected" || osm.status === "rejected") throw new Error("No service answered");
  return [];
}

const KINDS = ["amenity:restaurant", "amenity:fast_food", "amenity:cafe", "amenity:ice_cream", "amenity:food_court", "shop:bakery", "shop:confectionery", "shop:pastry"];
const NOT_FOOD = /cyber|internet|gaming|dry ?clean|hostel|hospital|\batm\b|bank|closed/i;
const isShop = (name: string) => name.length > 2 && !NOT_FOOD.test(name) && !/^(mess|canteen|restaurant|hotel|cafe|shop|bakery)$/i.test(name);

async function photonShops(lat: number, lng: number, km: number): Promise<RawShop[]> {
  const p = new URLSearchParams({ lat: String(lat), lon: String(lng), radius: String(km), limit: "50", lang: "en" });
  KINDS.forEach((k) => p.append("osm_tag", k));
  const j = await get<{ features: Feature[] }>(`${PHOTON}/reverse?${p}`, 9000);
  return j.features.flatMap((f): RawShop[] => {
    const x = f.properties, name = String(x.name ?? "").trim();
    return isShop(name) ? [{ id: `${x.osm_type}${x.osm_id}`, name, kind: String(x.osm_value), street: String(x.street ?? x.locality ?? x.district ?? x.city ?? ""), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }] : [];
  });
}
/** Busy areas fill up nearby, so four more points widen the net; quiet ones search further out. */
async function widePhoton(lat: number, lng: number): Promise<RawShop[]> {
  const shops = await photonShops(lat, lng, 3);
  if (shops.length < 12) return shops.concat(await photonShops(lat, lng, 12).catch(() => []));
  if (shops.length < 39) return shops;
  const d = 0.011;
  const more = await Promise.allSettled([[d, 0], [-d, 0], [0, d], [0, -d]].map(([a, b]) => photonShops(lat + a, lng + b, 1.5)));
  return shops.concat(more.flatMap((m) => (m.status === "fulfilled" ? m.value : [])));
}
/** One question at a time, as this service asks of its users. */
async function nominatimShops(lat: number, lng: number): Promise<RawShop[]> {
  const out: RawShop[] = [];
  const look = async (q: string, d: number) => {
    const list = await get<Nomi[]>(`${NOMINATIM}/search?${new URLSearchParams({ q, viewbox: [lng - d, lat + d, lng + d, lat - d].map((n) => n.toFixed(4)).join(","), bounded: "1", limit: "40", format: "jsonv2", addressdetails: "1", "accept-language": "en" })}`);
    for (const n of list) if (isShop(n.name)) out.push({ id: `${n.osm_type[0].toUpperCase()}${n.osm_id}`, name: n.name, kind: n.type, street: n.address?.road ?? n.address?.suburb ?? n.address?.city ?? "", lat: +n.lat, lng: +n.lon });
  };
  await look("restaurant", 0.025);
  if (out.length < 8) await look("restaurant", 0.1).catch(() => {});
  const d = out.length < 12 ? 0.1 : 0.025;
  for (const q of ["cafe", "fast food", "bakery"]) await look(q, d).catch(() => {});
  return out;
}
export async function shopsNear(lat: number, lng: number): Promise<RawShop[]> {
  const shops = await backedUp(() => widePhoton(lat, lng), () => nominatimShops(lat, lng), 3000);
  return [...new Map(shops.map((x) => [x.id, x])).values()];
}

const FOOD = /food|dish|dessert|cuisine|drink|beverage|snack|bread|sweet|curry|soup|cake|rice|meat|vegetable|fruit|sandwich|noodle|confection|breakfast|meal|pastry|cheese|sauce|stew|salad/i;
interface Page { index: number; title: string; description?: string; thumbnail?: { source: string }; fullurl?: string }
/** A freely licensed photo for a dish that isn't in our own set. */
export async function dishPhoto(q: string): Promise<DishPhoto> {
  const p = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", generator: "search", gsrsearch: `${q} food`, gsrlimit: "6", prop: "pageimages|description|info", inprop: "url", piprop: "thumbnail", pithumbsize: "720", pilicense: "free" });
  const j = await get<{ query?: { pages?: Page[] } }>(`https://en.wikipedia.org/w/api.php?${p}`);
  const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const hit = [...(j.query?.pages ?? [])].sort((a, b) => a.index - b.index).find((x) => x.thumbnail && FOOD.test(x.description ?? "") && words.some((w) => x.title.toLowerCase().includes(w.replace(/s$/, ""))));
  return { image: hit?.thumbnail?.source, page: hit?.fullurl };
}
