import type { Campus, CampusId, MenuItem, Shop } from "@/lib/types";

/**
 * Sandbox data. Every shop, rating and price here is invented for the demo.
 * Field names follow Swiggy's published MCP response schemas; values do not come from Swiggy.
 */

type Prices = { biryani: number; veg: number; momos: number; shake: number; coffee: number; brownie: number; roll: number; bhurji: number };

function laneShops(prefix: string, names: string[], area: string, p: Prices, spots: { x: number; y: number }[]): Shop[] {
  const item = (id: string, rest: Omit<MenuItem, "id">): MenuItem => ({ id: `${prefix}_${id}`, ...rest });
  return [
    {
      id: `${prefix}_r1`, name: names[0], cuisines: ["Biryani", "Mughlai"], area, rating: 4.3, ratings: "1.2K+", xy: spots[0],
      items: [
        item("biryani", { dish: "biryani", name: "Chicken dum biryani", price: p.biryani, veg: false, prepMin: 14, temp: "hot" }),
        item("vegbiryani", { dish: "biryani", name: "Veg dum biryani", price: p.veg, veg: true, prepMin: 14, temp: "hot" }),
        item("raita", { dish: "addon", name: "Boondi raita", price: 29, veg: true, prepMin: 1, temp: "cold" }),
      ],
    },
    {
      id: `${prefix}_r2`, name: names[1], cuisines: ["Momos", "Tibetan"], area, rating: 4.4, ratings: "860+", xy: spots[1],
      items: [
        item("momos", { dish: "momos", name: "Tandoori paneer momos, 8\u00a0pc", price: p.momos, veg: true, prepMin: 9, temp: "hot" }),
        item("papad", { dish: "addon", name: "Masala papad and extra red chutney", price: 35, veg: true, prepMin: 3, temp: "hot" }),
      ],
    },
    {
      id: `${prefix}_r3`, name: names[2], cuisines: ["Shakes", "Desserts"], area, rating: 4.2, ratings: "540+", xy: spots[2],
      items: [
        item("shake", { dish: "shake", name: "Iced chocolate thick shake", price: p.shake, veg: true, prepMin: 3, temp: "cold" }),
        item("coffee", { dish: "coffee", name: "Cold coffee, 350 ml", price: p.coffee, veg: true, prepMin: 3, temp: "cold" }),
        item("brownie", { dish: "brownie", name: "Walnut brownie", price: p.brownie, veg: true, prepMin: 1, temp: "cold" }),
      ],
    },
    {
      id: `${prefix}_r4`, name: names[3], cuisines: ["North Indian", "Rolls"], area, rating: 4.1, ratings: "410+", xy: spots[3],
      items: [
        item("bhurji", { dish: "bhurji", name: "Paneer bhurji rice bowl", price: p.bhurji, veg: true, prepMin: 11, temp: "hot" }),
        item("roll", { dish: "roll", name: "Paneer kathi roll", price: p.roll, veg: true, prepMin: 8, temp: "hot" }),
        item("chaas", { dish: "addon", name: "Masala chaas", price: 30, veg: true, prepMin: 1, temp: "cold" }),
      ],
    },
    {
      // Open, but well outside the lane. It exists so the 400 m rule has something to reject.
      id: `${prefix}_r5`, name: names[4], cuisines: ["Momos", "Chinese"], area: "Town side", rating: 4.5, ratings: "2.1K+", xy: spots[4],
      items: [item("farmomos", { dish: "momos", name: "Tandoori momos platter", price: p.momos - 10, veg: true, prepMin: 10, temp: "hot" })],
    },
  ];
}

export const CAMPUSES: Record<CampusId, Campus> = {
  diu: {
    id: "diu",
    pin: "362520",
    name: "Diu campus",
    city: "Diu",
    hostel: "Hostel gate",
    lane: "College lane",
    addressId: "addr_sandbox_diu",
    origin: { lat: 20.7144, lng: 70.9874 },
    hostelXy: { x: 1000, y: 10 },
    instamart: false,
    shops: laneShops(
      "diu",
      ["Dum Handi House", "Steam Cart Momos", "Chill Point Shakes", "Tawa Junction", "Fort Side Momos"],
      "College lane",
      { biryani: 219, veg: 179, momos: 129, shake: 150, coffee: 99, brownie: 90, roll: 109, bhurji: 149 },
      [{ x: 0, y: 16 }, { x: 115, y: -18 }, { x: 198.5, y: 14.5 }, { x: 56, y: -18 }, { x: -1240, y: 420 }],
    ),
  },
  blr: {
    id: "blr",
    pin: "560034",
    name: "Koramangala campus",
    city: "Bengaluru",
    hostel: "Hostel gate",
    lane: "8th Block lane",
    addressId: "addr_sandbox_blr",
    origin: { lat: 12.9352, lng: 77.6245 },
    hostelXy: { x: 940, y: -20 },
    instamart: true,
    shops: laneShops(
      "blr",
      ["Handi and Co", "Momo Window", "Thick Shake Counter", "Bhurji Bar", "Ring Road Momos"],
      "8th Block lane",
      { biryani: 249, veg: 209, momos: 149, shake: 170, coffee: 129, brownie: 90, roll: 139, bhurji: 169 },
      [{ x: 0, y: -16 }, { x: 104, y: 18 }, { x: 184, y: -15 }, { x: 50, y: 18 }, { x: -980, y: 610 }],
    ),
  },
};

export const CAMPUS_LIST = [CAMPUSES.diu, CAMPUSES.blr];
