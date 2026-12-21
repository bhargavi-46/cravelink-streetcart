import type { Campus, Shop } from "./types";

const M_PER_DEG = 111_195;

export function shopLatLng(campus: Campus, xy: { x: number; y: number }) {
  const { lat, lng } = campus.origin;
  return {
    lat: +(lat + xy.y / M_PER_DEG).toFixed(6),
    lng: +(lng + xy.x / (M_PER_DEG * Math.cos((lat * Math.PI) / 180))).toFixed(6),
  };
}

export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export function metresBetween(campus: Campus, a: Shop, b: Shop) {
  if (!a.xy || !b.xy) return Infinity;
  return haversine(shopLatLng(campus, a.xy), shopLatLng(campus, b.xy));
}

export function metresToHostel(campus: Campus, shop: Shop) {
  if (!shop.xy) return Infinity;
  return haversine(shopLatLng(campus, shop.xy), shopLatLng(campus, campus.hostelXy));
}

/** Widest gap between any two shops. */
export function laneSpan(campus: Campus, shops: Shop[]) {
  let max = 0;
  for (let i = 0; i < shops.length; i++) for (let j = i + 1; j < shops.length; j++) max = Math.max(max, metresBetween(campus, shops[i], shops[j]));
  return max;
}
