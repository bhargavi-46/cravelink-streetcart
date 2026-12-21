import { inIndia, placeAt, placeForPin, placesNamed } from "@/lib/open-data";
import { cached, failed } from "@/lib/server/net";

/** Finds a place by pincode, by name, or by where someone is standing. */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams;
  const q = (s.get("q") ?? "").trim().slice(0, 80);
  try {
    if (s.has("lat")) {
      const lat = Number(s.get("lat")), lng = Number(s.get("lng"));
      if (!inIndia(lat, lng)) return failed("That’s outside India", 400);
      return cached({ places: [await placeAt(+lat.toFixed(4), +lng.toFixed(4))] }, 86_400);
    }
    const pin = q.replace(/\s/g, "");
    const digits = /^\d+$/.test(pin);
    if (digits ? !/^[1-9]\d{5}$/.test(pin) : q.length < 3) return cached({ places: [] }, 60);
    const places = digits ? await placeForPin(pin) : await placesNamed(q);
    return cached({ places }, places.length ? 604_800 : 300);
  } catch {
    return failed("The map service didn’t answer. Try again in a moment");
  }
}
