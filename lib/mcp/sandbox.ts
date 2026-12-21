import { INGREDIENTS, getDish } from "@/data/dishes";
import { toDoor } from "../geo";
import { readCraving } from "../parse";
import { DELIVERY_FEE, IM_FEE, PLATFORM_FEE } from "../plan";
import { matchesFor } from "../shops";
import type { Match, MenuItem, Place, Shop } from "../types";
import type { Envelope, FoodCart, MenuItemSummary, SearchProduct, ToolArgs, ToolName } from "./contract";

/**
 * Answers Swiggy's tool calls in Swiggy's response shapes, because we have no partner access yet.
 * Shops are real places from OpenStreetMap. Menus and prices are our estimates. One restaurant per cart, like the real one.
 */
let foodCart: FoodCart | null = null;
let imCart: ToolArgs["update_cart"]["items"] = [];
let orderSeq = 4100;
const shops = new Map<string, Shop>();
const items = new Map<string, MenuItem>();
const prices = new Map<string, number>();

export function learn(m: Match) { shops.set(m.shop.id, m.shop); items.set(m.item.id, m.item); }
export const learnPrice = (skuId: string, price: number) => { prices.set(skuId, price); };

const ok = <T,>(data: T): Envelope<T> => ({ success: true, data });
const fail = (message: string): Envelope => ({ success: false, error: { message } });
const ADDRESS = "addr_here";

function find(place: Place, query: string): Match[] {
  const dish = readCraving(query).cravings[0]?.dish;
  return dish ? matchesFor(place, dish) : [];
}

export function sandbox<N extends ToolName>(name: N, args: ToolArgs[N], place: Place): Envelope {
  switch (name) {
    case "get_addresses":
      return ok({ addresses: [{ id: ADDRESS, annotation: "Home", area: place.name, city: place.area }], pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1, hasMore: false } });
    case "search_restaurants": {
      const { query } = args as ToolArgs["search_restaurants"];
      const hits = find(place, query);
      return ok({ query, restaurants: hits.map(({ shop: s }) => ({ id: s.id, name: s.name, areaName: s.street, distanceKm: +(toDoor(place, s) / 1000).toFixed(1), availabilityStatus: "OPEN" })), dishes: [], totalRestaurants: hits.length, hasMore: false });
    }
    case "search_menu": {
      const a = args as ToolArgs["search_menu"];
      const hits = find(place, a.query).filter((m) => (!a.restaurantIdOfAddedItem || m.shop.id === a.restaurantIdOfAddedItem) && (a.vegFilter !== 1 || m.item.veg));
      return ok({ query: a.query, items: hits.map(({ shop, item }): MenuItemSummary => ({ name: item.name, price: item.price, isVeg: item.veg, menu_item_id: item.id, inStock: 1, restaurant_id: shop.id, restaurant_name: shop.name })), totalItems: hits.length, hasMore: false });
    }
    case "update_food_cart": {
      const a = args as ToolArgs["update_food_cart"];
      const shop = shops.get(a.restaurantId);
      if (!shop) return fail("Invalid restaurantId");
      const lines = a.cartItems.flatMap((c) => {
        const i = items.get(c.menu_item_id);
        return i ? [{ menu_item_id: i.id, name: i.name, quantity: c.quantity, is_veg: i.veg, subtotal: i.price * c.quantity, total: i.price * c.quantity, final_price: i.price * c.quantity }] : [];
      });
      const item_total = lines.reduce((s, i) => s + i.total, 0);
      foodCart = { cart_id: `cart_${shop.id}`, restaurant: { id: shop.id, name: shop.name, area: shop.street }, items: lines, item_count: lines.length, pricing: { item_total, delivery_charge: DELIVERY_FEE, taxes_and_charges: PLATFORM_FEE, to_pay: item_total + DELIVERY_FEE + PLATFORM_FEE } };
      return ok({ data: foodCart, statusCode: 0 });
    }
    case "get_food_cart":
      return foodCart ? ok({ data: foodCart, addressId: ADDRESS, availablePaymentMethods: ["Cash", "UPI"] }) : fail("Cart is empty");
    case "place_food_order": {
      if (!foodCart) return fail("Cart is empty");
      const c = foodCart;
      foodCart = null;
      return ok({ orderId: `TEST-${++orderSeq}`, status: "CONFIRMED", restaurantName: c.restaurant.name, totalAmount: c.pricing.to_pay, items: c.items.map((i) => ({ item_id: i.menu_item_id, name: i.name, quantity: i.quantity })) });
    }
    case "get_food_delivery_status":
      return ok({ orderId: (args as ToolArgs["get_food_delivery_status"]).orderId, isTerminal: false });
    case "search_products": {
      const { query } = args as ToolArgs["search_products"];
      const p = INGREDIENTS.get(query);
      const products: SearchProduct[] = p ? [{ displayName: p.name, brand: "Any", inStock: true, isAvail: true, productId: `p_${p.name}`, parentProductId: `pp_${p.name}`, variations: [{ spinId: `spin_${p.name}`, skuId: `sku_${p.name}`, quantityDescription: p.size, displayName: p.name, brandName: "Any", price: { mrp: p.price, offerPrice: p.price }, isInStockAndAvailable: true }] }] : [];
      return ok({ nextOffset: "", products });
    }
    case "update_cart":
      imCart = (args as ToolArgs["update_cart"]).items;
      return ok({ items: imCart.length });
    case "get_cart": {
      if (!imCart.length) return fail("Cart is empty");
      const total = imCart.reduce((s, i) => s + (prices.get(i.skuId) ?? INGREDIENTS.get(i.skuId.slice(4))?.price ?? 0) * i.quantity, 0);
      return ok({ cartTotalAmount: `₹${total + IM_FEE}`, billBreakdown: { lineItems: [{ label: "Item total", value: `₹${total}` }, { label: "Delivery and handling", value: `₹${IM_FEE}` }], toPay: { label: "To pay", value: `₹${total + IM_FEE}` } } });
    }
    case "checkout":
      if (!imCart.length) return fail("Cart is empty");
      imCart = [];
      return ok({ orderId: `TEST-IM-${++orderSeq}`, status: "CONFIRMED" });
  }
  return fail(`Unknown tool ${name}`);
}
export const dishWord = (id: string) => getDish(id).words[0];
