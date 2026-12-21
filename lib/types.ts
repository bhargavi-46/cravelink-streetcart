export type DishId = string;
export type Temp = "hot" | "cold";
export type Setup = "none" | "kettle" | "kitchen";
export type Mode = "sandbox" | "live";
export type ServerId = "food" | "im";
export interface LatLng { lat: number; lng: number }

export interface MenuItem { id: string; dish: DishId; name: string; price: number; veg: boolean; prepMin: number; temp: Temp }

/** A real place from OpenStreetMap. Live Swiggy results have no location, so `at` can be missing. */
export interface Shop { id: string; name: string; kind: string; street: string; at?: LatLng }

export interface Place { name: string; area: string; pin?: string; at: LatLng; shops: Shop[] }

/** sure: the shop's own name mentions the dish. likely: this kind of shop usually has it. ask: nearest place, menu unknown. */
export type Fit = "sure" | "likely" | "ask";
export interface Match { dish: DishId; shop: Shop; item: MenuItem; source: Mode; fit: Fit }

export interface CartLine {
  key: string;
  kind: "food" | "im";
  name: string;
  detail?: string;
  price: number;
  qty: number;
  veg: boolean;
  prepMin: number;
  temp: Temp;
  itemId: string;
  dish?: DishId;
  shop?: Shop;
  who?: string;
}

export interface TraceEntry {
  id: number;
  at: number;
  server: ServerId | "layer";
  tool: string;
  purpose: string;
  status: "pending" | "ok" | "error";
  source: Mode;
  ms?: number;
  request: unknown;
  response?: unknown;
}
