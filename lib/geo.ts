import type { LatLng, Place, Shop } from "./types";

export function metres(a: LatLng, b: LatLng) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}
export const between = (a: Shop, b: Shop) => (a.at && b.at ? metres(a.at, b.at) : Infinity);
export const toDoor = (place: Pick<Place, "at">, s: Shop) => (s.at ? metres(s.at, place.at) : Infinity);

/** Widest gap between any two shops. */
export function span(shops: Shop[]) {
  let max = 0;
  for (let i = 0; i < shops.length; i++) for (let j = i + 1; j < shops.length; j++) max = Math.max(max, between(shops[i], shops[j]));
  return max;
}
export const far = (m: number) => (!Number.isFinite(m) ? "" : m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`);
