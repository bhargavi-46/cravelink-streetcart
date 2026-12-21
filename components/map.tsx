"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as GlMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { LatLng } from "@/lib/types";

export interface Pin { at: LatLng; label?: string; n?: number; kind?: "stop" | "home" | "small" }

const RIDER = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>';
const HOME = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg>';

/** Follows real streets when the routing service answers, and draws straight lines when it doesn't. */
export async function streetRoute(points: LatLng[]): Promise<LatLng[]> {
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";")}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(6000), referrerPolicy: "no-referrer" });
    const j = (await res.json()) as { routes?: { geometry: { coordinates: [number, number][] } }[] };
    const c = j.routes?.[0]?.geometry.coordinates;
    return c && c.length > 1 ? c.map(([lng, lat]) => ({ lat, lng })) : points;
  } catch { return points; }
}

export function StreetMap({ pins, path, rider, label, className = "" }: { pins: Pin[]; path?: LatLng[]; rider?: LatLng; label: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<GlMap | null>(null);
  const marks = useRef<Marker[]>([]);
  const riderMark = useRef<Marker | null>(null);
  const [gl, setGl] = useState<typeof import("maplibre-gl") | null>(null);
  const [off, setOff] = useState(false);
  const key = JSON.stringify(pins);
  const pathKey = JSON.stringify(path ?? []);

  useEffect(() => {
    let dead = false;
    void import("maplibre-gl").then((m) => {
      if (dead || !box.current) return;
      m.setWorkerUrl(`${location.origin}/map/maplibre-gl-worker.mjs`);
      try {
        const g = new m.Map({ container: box.current, style: "https://tiles.openfreemap.org/styles/bright", center: [78.9, 22.5], zoom: 4, attributionControl: { compact: true }, cooperativeGestures: true });
        g.addControl(new m.NavigationControl({ showCompass: false }), "top-right");
        map.current = g;
        g.once("style.load", () => { if (!dead) setGl(() => m); });
      } catch { setOff(true); }
    }, () => setOff(true));
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const g = map.current;
    if (!gl || !g) return;
    marks.current.forEach((m) => m.remove());
    const list = JSON.parse(key) as Pin[];
    marks.current = list.map((p) => {
      const el = document.createElement("div");
      el.className = `pin ${p.kind === "small" ? "small" : p.kind === "home" ? "home" : ""}`;
      if (p.kind === "home") el.innerHTML = HOME; else if (p.n) el.textContent = String(p.n);
      if (p.label) { const s = document.createElement("span"); s.className = "pin-label"; s.textContent = p.label; el.append(s); }
      return new gl.Marker({ element: el }).setLngLat([p.at.lng, p.at.lat]).addTo(g);
    });
    if (!list.length) return;
    const b = new gl.LngLatBounds();
    [...list.map((p) => p.at), ...(JSON.parse(pathKey) as LatLng[])].forEach((p) => b.extend([p.lng, p.lat]));
    g.fitBounds(b, { padding: { top: 48, bottom: 56, left: 64, right: 64 }, maxZoom: 16.5, duration: 0 });
  }, [gl, key, pathKey]);

  useEffect(() => {
    const g = map.current;
    if (!gl || !g) return;
    const line = JSON.parse(pathKey) as LatLng[];
    const data = { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: line.map((p) => [p.lng, p.lat]) } };
    const src = g.getSource("route") as { setData?: (d: unknown) => void } | undefined;
    if (src?.setData) src.setData(data);
    else if (line.length) {
      g.addSource("route", { type: "geojson", data });
      g.addLayer({ id: "route-case", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 9 } });
      g.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#FF5A0A", "line-width": 5 } });
    }
  }, [gl, pathKey]);

  useEffect(() => {
    if (!gl || !map.current) return;
    if (!rider) { riderMark.current?.remove(); riderMark.current = null; return; }
    if (!riderMark.current) {
      const el = document.createElement("div");
      el.className = "pin rider"; el.innerHTML = RIDER; el.style.zIndex = "5";
      riderMark.current = new gl.Marker({ element: el }).setLngLat([rider.lng, rider.lat]).addTo(map.current);
    } else riderMark.current.setLngLat([rider.lng, rider.lat]);
  }, [gl, rider]);

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-tray ${className}`} role="region" aria-label={label}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {off && <p className="absolute inset-0 grid place-items-center p-6 text-center text-soot">The map can’t draw in this browser. The list has every place and distance.</p>}
    </div>
  );
}
