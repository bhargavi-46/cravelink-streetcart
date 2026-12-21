export type CampusId = "diu" | "blr";
export type DishId = "momos" | "shake" | "biryani" | "bhurji" | "roll" | "coffee" | "brownie";
export type Temp = "hot" | "cold";
export type Setup = "none" | "kettle" | "kitchen";
export type Mode = "sandbox" | "live";
export type ServerId = "food" | "im";

export interface MenuItem {
  id: string;
  dish: DishId | "addon";
  name: string;
  price: number;
  veg: boolean;
  prepMin: number;
  temp: Temp;
}

export interface Shop {
  id: string;
  name: string;
  cuisines: string[];
  area: string;
  rating: number;
  ratings: string;
  /** Metres east / north of the first shop on the lane. Missing for live results: MCP returns no coordinates. */
  xy?: { x: number; y: number };
  items: MenuItem[];
}

export interface Campus {
  id: CampusId;
  pin: string;
  name: string;
  city: string;
  hostel: string;
  lane: string;
  addressId: string;
  origin: { lat: number; lng: number };
  hostelXy: { x: number; y: number };
  instamart: boolean;
  shops: Shop[];
}

export interface Match {
  dish: DishId;
  shop: Shop;
  item: MenuItem;
  source: Mode;
}

export interface CartLine {
  /** Which recipe ingredient this line fills. */
  product?: string;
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
  shop?: Shop;
  who?: string;
  recipe?: DishId;
  skuId?: string;
}

export interface TraceEntry {
  id: number;
  at: number;
  server: ServerId | "layer";
  tool: string;
  purpose: string;
  status: "pending" | "ok" | "gated" | "error";
  source: Mode;
  ms?: number;
  request: unknown;
  response?: unknown;
}
