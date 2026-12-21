import { DISHES, DISH_IDS } from "@/data/dishes";
import { PRODUCTS } from "@/data/recipes";
import { metresToHostel } from "../geo";
import { DELIVERY_FEE, IM_FEE, PLATFORM_FEE } from "../plan";
import type { Campus, MenuItem, Shop } from "../types";
import type { Envelope, FoodCart, MenuItemSummary, SearchProduct, ToolArgs, ToolName } from "./contract";

/** Answers tool calls in Swiggy's response shapes. Cart state behaves like the real one: one restaurant per cart. */
let foodCart: FoodCart | null = null;
let imCart: ToolArgs["update_cart"]["items"] = [];
let orderSeq = 4100;
/** Shops and prices that came from live search, so a sandbox cart can hold them. */
const liveShops = new Map<string, Shop>();
const livePrices = new Map<string, number>();

export function learnShop(shop: Shop) {
  const known = liveShops.get(shop.id);
  liveShops.set(shop.id, known ? { ...known, items: [...known.items.filter((i) => !shop.items.some((x) => x.id === i.id)), ...shop.items] } : shop);
}
export const learnPrice = (skuId: string, price: number) => { livePrices.set(skuId, price); };

export function resetSandbox() {
  foodCart = null;
  imCart = [];
  liveShops.clear();
  livePrices.clear();
}

const ok = <T,>(data: T, message?: string): Envelope<T> => ({ success: true, data, ...(message ? { message } : {}) });
const fail = (message: string): Envelope => ({ success: false, error: { message } });

const summary = (s: Shop, i: MenuItem): MenuItemSummary => ({
  name: i.name, price: i.price, isVeg: i.veg, menu_item_id: i.id, inStock: 1,
  restaurant_id: s.id, restaurant_name: s.name, rating: s.rating, totalRatings: s.ratings,
});

function matchItems(campus: Campus, query: string) {
  const q = query.toLowerCase();
  const dish = DISH_IDS.find((d) => DISHES[d].words.some((w) => q.includes(w)));
  return [...campus.shops]
    .sort((a, b) => metresToHostel(campus, a) - metresToHostel(campus, b))
    .flatMap((s) => s.items.filter((i) => (dish ? i.dish === dish : i.name.toLowerCase().includes(q))).map((i) => ({ s, i })));
}

export function sandbox<N extends ToolName>(name: N, args: ToolArgs[N], campus: Campus): Envelope {
  switch (name) {
    case "get_addresses":
      return ok({ addresses: [{ id: campus.addressId, annotation: "Hostel", area: campus.lane, city: campus.city }], pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1, hasMore: false } });

    case "search_restaurants": {
      const { query } = args as ToolArgs["search_restaurants"];
      const shops = [...new Set(matchItems(campus, query).map((m) => m.s))];
      return ok({
        query,
        restaurants: shops.map((s) => ({ id: s.id, name: s.name, cuisines: s.cuisines, avgRating: s.rating, totalRatings: s.ratings, areaName: s.area, distanceKm: +(metresToHostel(campus, s) / 1000).toFixed(1), availabilityStatus: "OPEN" })),
        dishes: [], totalRestaurants: shops.length, hasMore: false,
      });
    }

    case "search_menu": {
      const a = args as ToolArgs["search_menu"];
      const hits = matchItems(campus, a.query).filter(({ s, i }) => (!a.restaurantIdOfAddedItem || s.id === a.restaurantIdOfAddedItem) && (a.vegFilter !== 1 || i.veg));
      return ok({ query: a.query, items: hits.map(({ s, i }) => summary(s, i)), totalItems: hits.length, hasMore: false });
    }

    case "update_food_cart": {
      const a = args as ToolArgs["update_food_cart"];
      const shop = campus.shops.find((s) => s.id === a.restaurantId) ?? liveShops.get(a.restaurantId);
      if (!shop) return fail("Invalid restaurantId");
      const items = a.cartItems.flatMap((c) => {
        const i = shop.items.find((x) => x.id === c.menu_item_id);
        return i ? [{ menu_item_id: i.id, name: i.name, quantity: c.quantity, is_veg: i.veg, subtotal: i.price * c.quantity, total: i.price * c.quantity, final_price: i.price * c.quantity }] : [];
      });
      const item_total = items.reduce((s, i) => s + i.total, 0);
      foodCart = {
        cart_id: `cart_${shop.id}`, restaurant: { id: shop.id, name: shop.name, area: shop.area }, items, item_count: items.length,
        pricing: { item_total, delivery_charge: DELIVERY_FEE, taxes_and_charges: PLATFORM_FEE, to_pay: item_total + DELIVERY_FEE + PLATFORM_FEE },
      };
      return ok({ data: foodCart, statusCode: 0 });
    }

    case "get_food_cart":
      return foodCart ? ok({ data: foodCart, addressId: campus.addressId, availablePaymentMethods: ["Cash", "UPI"] }) : fail("Cart is empty");

    case "place_food_order": {
      if (!foodCart) return fail("Cart is empty");
      const c = foodCart;
      foodCart = null;
      return ok({ orderId: `SBX-${++orderSeq}`, status: "CONFIRMED", normalizedStatus: "success", restaurantName: c.restaurant.name, totalAmount: c.pricing.to_pay, items: c.items.map((i) => ({ item_id: i.menu_item_id, name: i.name, quantity: i.quantity })) });
    }

    case "get_food_delivery_status":
      return ok({ orderId: (args as ToolArgs["get_food_delivery_status"]).orderId, isTerminal: false });

    case "search_products": {
      if (!campus.instamart) return fail(`Instamart does not deliver to ${campus.pin} yet`);
      const { query } = args as ToolArgs["search_products"];
      const products: SearchProduct[] = Object.values(PRODUCTS).filter((p) => p.query === query).map((p) => ({
        displayName: p.name, brand: "Sandbox", inStock: true, isAvail: true, productId: `p_${p.key}`, parentProductId: `pp_${p.key}`,
        variations: [{ spinId: `spin_${p.key}`, skuId: `sku_${p.key}`, quantityDescription: p.size, displayName: p.name, brandName: "Sandbox", price: { mrp: p.mrp, offerPrice: p.price }, isInStockAndAvailable: true }],
      }));
      return ok({ nextOffset: "", products });
    }

    case "update_cart":
      imCart = (args as ToolArgs["update_cart"]).items;
      return ok({ items: imCart.length });

    case "get_cart": {
      if (!imCart.length) return fail("Cart is empty");
      const total = imCart.reduce((s, i) => s + (PRODUCTS[i.skuId.slice(4)]?.price ?? livePrices.get(i.skuId) ?? 0) * i.quantity, 0);
      return ok({ cartTotalAmount: `₹${total + IM_FEE}`, billBreakdown: { lineItems: [{ label: "Item total", value: `₹${total}` }, { label: "Delivery and handling", value: `₹${IM_FEE}` }], toPay: { label: "To pay", value: `₹${total + IM_FEE}` } } });
    }

    case "checkout":
      if (!imCart.length) return fail("Cart is empty");
      imCart = [];
      return ok({ orderId: `SBX-IM-${++orderSeq}`, status: "CONFIRMED" });
  }
  return fail(`Unknown tool ${name}`);
}
