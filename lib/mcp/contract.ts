import type { ServerId } from "../types";

/**
 * Tool names, argument names and response fields follow Swiggy's published reference:
 * https://mcp.swiggy.com/builders/docs/reference
 */
export const ENDPOINTS: Record<ServerId, string> = {
  food: "https://mcp.swiggy.com/food",
  im: "https://mcp.swiggy.com/im",
};

export interface ToolArgs {
  get_addresses: { page?: number };
  search_restaurants: { query: string; addressId?: string; latitude?: number; longitude?: number };
  search_menu: { query: string; addressId?: string; latitude?: number; longitude?: number; restaurantIdOfAddedItem?: string; vegFilter?: 0 | 1 };
  update_food_cart: { restaurantId: string; cartItems: { menu_item_id: string; quantity: number }[]; addressId?: string; restaurantName?: string };
  get_food_cart: { addressId: string; restaurantName?: string };
  place_food_order: { addressId: string; paymentMethod?: string };
  get_food_delivery_status: { orderId: string };
  search_products: { query: string; addressId?: string; latitude?: number; longitude?: number };
  update_cart: { selectedAddressId?: string; items: { skuId: string; spinId: string; quantity: number }[] };
  get_cart: Record<string, never>;
  checkout: { addressId: string; paymentMethod?: string };
}
export type ToolName = keyof ToolArgs;

/** Live mode may only read. Carts and orders always stay in the sandbox, so a demo can't buy anything. */
export const LIVE_READ_TOOLS: ToolName[] = ["search_restaurants", "search_menu", "search_products"];

export interface MenuItemSummary { name: string; price?: number; isVeg?: boolean; menu_item_id?: string; inStock?: number; restaurant_id?: string; restaurant_name?: string; rating?: string | number; totalRatings?: string }
export interface FoodCart {
  cart_id: string;
  restaurant: { id: string; name: string; area: string };
  items: { menu_item_id: string; name: string; quantity: number; is_veg: boolean; subtotal: number; total: number; final_price: number }[];
  item_count: number;
  pricing: { item_total: number; delivery_charge: number; taxes_and_charges: number; to_pay: number };
}
export interface SearchProduct {
  displayName: string; brand: string; inStock: boolean; isAvail: boolean; productId: string; parentProductId: string;
  variations: { spinId: string; skuId: string; quantityDescription: string; displayName: string; brandName: string; price: { mrp: number; offerPrice: number }; isInStockAndAvailable: boolean }[];
}

export interface Envelope<T = unknown> { success: boolean; data?: T; message?: string; error?: { message: string } }
export interface RpcRequest { jsonrpc: "2.0"; id: number; method: "tools/call"; params: { name: string; arguments: unknown } }
export interface RpcResponse {
  jsonrpc: "2.0";
  id: number;
  result?: { content: { type: "text"; text: string }[]; structuredContent?: Envelope; isError?: boolean };
  error?: { code: number; message: string };
}
