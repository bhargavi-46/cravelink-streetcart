import type { DishKey } from "./crave-parse";
import type { HostelSetup } from "./cravelink-rules";

export type CityId = "diu" | "bengaluru" | "hyderabad";
export type Category = "Biryani" | "Momos" | "Pizza" | "Rolls & Bowls" | "Shakes & Desserts" | "Buffet/Dineout";
/** Where an item goes in the rider's bag: hot mains first, snacks next, anything cold last. */
export type Temp = "hot" | "snack" | "cold";

export const CATEGORIES: Category[] = ["Biryani", "Momos", "Pizza", "Rolls & Bowls", "Shakes & Desserts", "Buffet/Dineout"];

export interface Restaurant {
  id: string;
  city: CityId;
  name: string;
  cuisine: string;
  /** Walking distance from the delivery point, in metres. */
  distance: number;
  /** Position along the food lane in metres. Shops within 500m of each other can share one rider. */
  laneX: number;
  rating: number;
  eta: number;
  image: string;
  /** Takes table bookings through Dineout. */
  dineout?: boolean;
}

export interface Dish {
  id: string;
  city: CityId;
  restaurantId: string;
  restaurant: string;
  name: string;
  keys: DishKey[];
  category: Category;
  price: number;
  veg: boolean;
  temp: Temp;
  /** Kitchen prep time in minutes. */
  prep: number;
  protein: number;
  image: string;
  emoji: string;
  description: string;
  kit: KitFamily;
}

export type Kit =
  | { available: true; title: string; items: string[]; price: number; note: string }
  | { available: false; reason: string };

type KitFamily =
  | "chicken-biryani" | "veg-biryani" | "mutton-biryani" | "haleem" | "veg-momos" | "chicken-momos" | "noodles"
  | "paneer-wrap" | "chicken-roll" | "paneer-bowl" | "chicken-bowl" | "pizza" | "garlic-bread" | "shake"
  | "cold-dessert" | "warm-dessert" | "buffet";

const make = (title: string, items: string[], price: number, note: string): Kit => ({ available: true, title, items, price, note });
const order = (reason: string): Kit => ({ available: false, reason });

/** One set of kits per kind of dish, so a biryani never shows a noodle kit. */
const KITS: Record<KitFamily, Record<HostelSetup, Kit>> = {
  "chicken-biryani": {
    "no-stove": make("Ready-to-eat Chicken Biryani Pack", ["Self-heating biryani pouch", "Raita cup", "Mint dip"], 149, "No stove needed: pull the tab, the pouch heats itself in 12 min."),
    kettle: make("Steam-warm Chicken Biryani Cup", ["Pre-cooked chicken & spiced basmati cup", "Instant dum masala", "Curd", "Fried onions"], 159, "Kettle water steam-warms the sealed pouch in 6 min. No raw meat to handle."),
    "full-kitchen": make("Chicken Dum Biryani Kit", ["Raw marinated chicken pack", "Aged basmati", "Whole spices", "Ghee", "Mint"], 169, "25-min one-pot dum biryani, step by step."),
  },
  "veg-biryani": {
    "no-stove": make("Ready-to-eat Veg Biryani Pack", ["Self-heating veg biryani pouch", "Raita cup"], 129, "No stove needed: the pouch heats itself in 12 min."),
    kettle: make("Instant Veg Dum Biryani Cup", ["Veg biryani rice cup", "Dum masala", "Fried onions", "Curd"], 139, "Pour boiling kettle water, cover for 8 min, stir in curd."),
    "full-kitchen": make("Veg Dum Biryani Kit", ["Basmati", "Mixed veg pack", "Whole spices", "Ghee", "Mint"], 149, "30-min one-pot veg dum."),
  },
  "mutton-biryani": {
    "no-stove": make("Hyderabadi Biryani Retort Pack", ["Ready mutton biryani pack", "Mirchi ka salan cup", "Raita"], 189, "No stove needed: eat warm from the self-heating sleeve."),
    kettle: make("Steam-warm Mutton Biryani Pouch", ["Pre-cooked mutton biryani pouch", "Salan sachet", "Fried onions"], 199, "Sit the sealed pouch in kettle-hot water for 8 min."),
    "full-kitchen": make("Kachchi Dum Mutton Biryani Kit", ["Marinated mutton pack", "Aged basmati", "Whole spices", "Saffron milk", "Ghee"], 249, "45-min kachchi dum on low flame."),
  },
  haleem: {
    "no-stove": make("Ready Haleem Can", ["Ready-to-eat haleem", "Fried onions", "Lemon wedge"], 169, "No stove needed: eats fine at room temperature."),
    kettle: make("Steam-warm Haleem Pouch", ["Sealed haleem pouch", "Fried onions", "Mint & lemon"], 169, "Warm the pouch in kettle-hot water for 8 min."),
    "full-kitchen": make("Slow-cook Haleem Kit", ["Broken wheat & lentil mix", "Mutton keema", "Haleem spice pack", "Ghee"], 219, "60-min slow cook, whisk to finish."),
  },
  "veg-momos": {
    "no-stove": order("Better ordered: momos need steam, and there is no ready-to-eat version worth eating."),
    kettle: make("Kettle-steam Veg Momos", ["Frozen veg momos ×12", "Kettle steamer lid", "Chilli-garlic chutney"], 149, "Steam over the kettle for 10 min with the lid on."),
    "full-kitchen": make("Fold-your-own Veg Momos Kit", ["Momo wrappers ×20", "Cabbage-carrot filling", "Chilli-garlic chutney"], 129, "20 min to fold, 10 min to steam."),
  },
  "chicken-momos": {
    "no-stove": order("Better ordered: chicken momos must be steamed hot, so there is no safe no-stove version."),
    kettle: make("Kettle-steam Chicken Momos", ["Frozen chicken momos ×10", "Kettle steamer lid", "Red chutney"], 169, "Steam over the kettle for 12 min, until piping hot."),
    "full-kitchen": make("Chicken Momos Kit", ["Momo wrappers ×20", "Chicken mince", "Ginger-garlic", "Red chutney"], 159, "25 min to fold and steam."),
  },
  noodles: {
    "no-stove": make("Cold Sesame Noodle Bowl", ["Pre-cooked noodles", "Sesame-chilli oil", "Crunchy veg"], 119, "No stove needed: toss and eat cold."),
    kettle: make("Kettle Chilli Garlic Noodle Cup", ["Hakka noodle cup", "Chilli-garlic sauce", "Dried veg"], 99, "Pour boiling kettle water, wait 4 min, drain, toss."),
    "full-kitchen": make("Hakka Noodles Kit", ["Hakka noodles", "Stir-fry veg pack", "Soy & chilli sauces"], 139, "12-min wok toss."),
  },
  "paneer-wrap": {
    "no-stove": make("Ready Paneer Tikka Wrap", ["Chilled paneer tikka wrap", "Mint mayo"], 129, "No stove needed: eat cold or at room temperature."),
    kettle: make("Steam-warm Paneer Tikka Kit", ["Paneer tikka pouch", "Rotis ×4", "Onion-lemon pack"], 149, "Warm the pouch in kettle-hot water for 6 min, then roll."),
    "full-kitchen": make("Paneer Tikka Roll Kit", ["Paneer 200g", "Tikka masala", "Rotis ×4", "Onions", "Curd"], 159, "15-min pan roast and roll."),
  },
  "chicken-roll": {
    "no-stove": make("Ready Chicken Tikka Wrap", ["Chilled chicken tikka wrap", "Garlic mayo"], 149, "No stove needed: cooked chicken, eat cold."),
    kettle: make("Steam-warm Chicken Tikka Kit", ["Pre-cooked chicken tikka pouch", "Rotis ×4", "Onion-lemon pack"], 169, "Warm the sealed pouch in kettle-hot water for 7 min, then roll."),
    "full-kitchen": make("Chicken Kathi Roll Kit", ["Marinated chicken 250g", "Parathas ×4", "Onions", "Green chutney"], 179, "20-min pan cook and roll."),
  },
  "paneer-bowl": {
    "no-stove": make("Ready Paneer Rice Bowl", ["Cooked herb rice tub", "Smoked paneer cubes", "Salad crunch"], 139, "No stove needed: eats well at room temperature."),
    kettle: make("Kettle Paneer Rice Bowl", ["Instant herb rice cup", "Paneer tikka pouch", "Salad crunch"], 149, "Rice cup takes kettle water for 8 min; warm the paneer pouch alongside."),
    "full-kitchen": make("Paneer Power Bowl Kit", ["Paneer 200g", "Basmati", "Peppers & greens", "Chilli-lime dressing"], 159, "20 min: rice on, paneer in the pan."),
  },
  "chicken-bowl": {
    "no-stove": order("Better ordered: fried chicken needs a fryer and doesn't keep."),
    kettle: order("Better ordered: a kettle can't fry, and steamed Chicken 65 isn't Chicken 65."),
    "full-kitchen": make("Chicken 65 Kit", ["Chicken 300g", "Chicken 65 masala", "Curry leaves", "Rice flour"], 169, "20 min: marinate, shallow fry, temper."),
  },
  pizza: {
    "no-stove": order("Better ordered: no stove, no melted cheese."),
    kettle: order("Better ordered: no kettle equivalent for a baked pizza."),
    "full-kitchen": make("Pan Pizza Kit", ["Pizza base ×2", "Pizza sauce", "Mozzarella", "Oregano & chilli"], 179, "12-min pan pizza, lid on, low flame."),
  },
  "garlic-bread": {
    "no-stove": order("Better ordered: garlic bread needs a hot pan or oven."),
    kettle: order("Better ordered: no kettle equivalent."),
    "full-kitchen": make("Garlic Bread Kit", ["Bread loaf", "Garlic-herb butter", "Mozzarella"], 89, "6 min on a covered pan."),
  },
  shake: {
    "no-stove": make("Shake-in-a-Bottle Kit", ["Chilled milk 500ml", "Shake premix", "Cookie crumble"], 99, "No stove needed: shake the bottle for 1 min."),
    kettle: order("Better ordered: a kettle can't chill or blend a thick shake."),
    "full-kitchen": order("Better ordered: a thick shake needs a blender and lots of ice."),
  },
  "cold-dessert": {
    "no-stove": order("Better ordered: it has to arrive frozen."),
    kettle: order("Better ordered: no kettle equivalent for a frozen dessert."),
    "full-kitchen": order("Better ordered: it has to arrive frozen."),
  },
  "warm-dessert": {
    "no-stove": make("Ready Gulab Jamun Tin", ["Gulab jamun tin ×8"], 89, "No stove needed: good at room temperature."),
    kettle: make("Warm Gulab Jamun Tin", ["Gulab jamun tin ×8"], 89, "Stand the opened tin in kettle-hot water for 5 min."),
    "full-kitchen": make("Gulab Jamun Mix", ["Jamun mix 200g", "Sugar", "Cardamom"], 79, "30 min: knead, fry, soak."),
  },
  buffet: {
    "no-stove": order("This is a dine-in deal: book the table instead."),
    kettle: order("This is a dine-in deal: book the table instead."),
    "full-kitchen": order("This is a dine-in deal: book the table instead."),
  },
};

export function kitFor(dish: Dish, setup: HostelSetup): Kit {
  return KITS[dish.kit][setup];
}

const R = (city: CityId, id: string, name: string, cuisine: string, distance: number, laneX: number, rating: number, eta: number, image: string, dineout = false): Restaurant => ({
  id, city, name, cuisine, distance, laneX, rating, eta, image: `/food/${image}.webp`, dineout,
});

export const RESTAURANTS: Restaurant[] = [
  R("diu", "royal-biryani-house", "Royal Biryani House", "Biryani · Hyderabadi", 220, 0, 4.4, 24, "chicken-biryani"),
  R("diu", "green-bowl-co", "Green Bowl Co.", "Bowls · Healthy", 260, 160, 4.3, 18, "salad"),
  R("diu", "tibet-momo-corner", "Tibet Momo Corner", "Momos · Tibetan", 300, 120, 4.5, 16, "momos"),
  R("diu", "chill-shake-bar", "Chill Shake Bar", "Shakes · Desserts", 340, 210, 4.2, 12, "chocolate-shake"),
  R("diu", "slice-station", "Slice Station", "Pizza · Italian", 420, 300, 4.1, 26, "pizza"),
  R("diu", "roll-republic", "Roll Republic", "Rolls · Wraps", 480, 380, 4.3, 18, "kathi-roll"),
  R("diu", "fort-view-dhaba", "Fort View Dhaba", "Thali · Buffet", 1350, 1400, 4.4, 35, "thali", true),

  R("bengaluru", "dum-pukht-express", "Dum Pukht Express", "Biryani · Mughlai", 180, 0, 4.5, 26, "mutton-biryani"),
  R("bengaluru", "darjeeling-momo-hut", "Darjeeling Momo Hut", "Momos · Thukpa", 240, 90, 4.4, 17, "dim-sum"),
  R("bengaluru", "brew-and-shake", "Brew & Shake", "Shakes · Desserts", 280, 170, 4.3, 12, "cold-coffee"),
  R("bengaluru", "forno-pizza-lab", "Forno Pizza Lab", "Pizza · Italian", 350, 260, 4.6, 28, "pizza"),
  R("bengaluru", "wrap-theory", "Wrap Theory", "Rolls · Shawarma", 400, 330, 4.2, 16, "shawarma"),
  R("bengaluru", "rice-and-spice-bowls", "Rice & Spice Bowls", "Bowls · Indo-Chinese", 470, 410, 4.3, 20, "chilli-paneer"),
  R("bengaluru", "the-terrace-buffet", "The Terrace Buffet", "Buffet · North Indian", 950, 1000, 4.5, 30, "thali", true),

  R("hyderabad", "spice-junction", "Spice Junction", "Biryani · Haleem · Buffet", 350, 0, 4.6, 25, "mutton-biryani", true),
  R("hyderabad", "nizam-grill-rolls", "Nizam Grill & Rolls", "Rolls · Shawarma", 220, 140, 4.3, 15, "shawarma"),
  R("hyderabad", "himalayan-momo-point", "Himalayan Momo Point", "Momos · Noodles", 260, 200, 4.4, 16, "tandoori-momos"),
  R("hyderabad", "osmania-shake-house", "Osmania Shake House", "Shakes · Desserts", 300, 260, 4.2, 11, "falooda"),
  R("hyderabad", "pizza-point-tarnaka", "Pizza Point Tarnaka", "Pizza", 410, 350, 4.0, 27, "pizza"),
  R("hyderabad", "deccan-bowl-kitchen", "Deccan Bowl Kitchen", "Bowls · Biryani", 460, 430, 4.3, 20, "veg-biryani"),
];

const EMOJI: Record<Category, string> = { Biryani: "🍛", Momos: "🥟", Pizza: "🍕", "Rolls & Bowls": "🌯", "Shakes & Desserts": "🥤", "Buffet/Dineout": "🍽️" };
const BY_ID = new Map(RESTAURANTS.map((shop) => [shop.id, shop]));

type Row = [id: string, restaurantId: string, name: string, price: number, category: Category, veg: boolean, temp: Temp, prep: number, image: string, kit: KitFamily, keys: DishKey[], protein: number, description: string];

const ROWS: Row[] = [
  // Diu · 362520
  ["royal-chicken-biryani", "royal-biryani-house", "Royal Chicken Biryani", 199, "Biryani", false, "hot", 14, "chicken-biryani", "chicken-biryani", ["biryani"], 32, "Long-grain dum biryani with bone-in chicken, mirchi salan and raita."],
  ["diu-veg-dum-biryani", "royal-biryani-house", "Veg Dum Biryani", 159, "Biryani", true, "hot", 12, "veg-biryani", "veg-biryani", ["biryani"], 11, "Saffron rice layered with spiced veg and fried onions."],
  ["diu-chicken-65-bowl", "royal-biryani-house", "Chicken 65 Rice Bowl", 179, "Rolls & Bowls", false, "hot", 12, "chicken-65", "chicken-bowl", [], 29, "Curry-leaf Chicken 65 over jeera rice."],
  ["tibet-chilli-momos", "tibet-momo-corner", "Tibet Chilli Momos", 119, "Momos", true, "snack", 12, "momos", "veg-momos", ["momos"], 9, "Steamed veg momos tossed in a punchy chilli-garlic sauce."],
  ["diu-chicken-momos", "tibet-momo-corner", "Chicken Steamed Momos", 139, "Momos", false, "snack", 12, "dim-sum", "chicken-momos", ["momos"], 18, "Juicy chicken momos with red chutney."],
  ["diu-tandoori-momos", "tibet-momo-corner", "Tandoori Momos", 149, "Momos", true, "snack", 15, "tandoori-momos", "veg-momos", ["momos"], 10, "Charred in the tandoor, smoky and spicy."],
  ["diu-chilli-garlic-noodles", "tibet-momo-corner", "Chilli Garlic Noodles", 129, "Rolls & Bowls", true, "hot", 10, "hakka-noodles", "noodles", [], 8, "Wok-tossed hakka noodles with burnt garlic."],
  ["oreo-thick-shake", "chill-shake-bar", "Oreo Thick Shake", 135, "Shakes & Desserts", true, "cold", 3, "chocolate-shake", "shake", ["shake"], 7, "Thick, cold and cookie-loaded."],
  ["diu-mango-shake", "chill-shake-bar", "Mango Shake", 119, "Shakes & Desserts", true, "cold", 3, "mango-shake", "shake", ["shake", "lassi"], 6, "Alphonso pulp blended with chilled milk."],
  ["diu-cold-coffee", "chill-shake-bar", "Cold Coffee", 99, "Shakes & Desserts", true, "cold", 3, "cold-coffee", "shake", ["shake"], 6, "Frothy, strong and ice-cold."],
  ["diu-brownie-sundae", "chill-shake-bar", "Brownie Sundae", 149, "Shakes & Desserts", true, "cold", 4, "brownie", "cold-dessert", [], 5, "Warm brownie, cold vanilla scoop, fudge."],
  ["diu-gulab-jamun", "chill-shake-bar", "Gulab Jamun (2 pcs)", 69, "Shakes & Desserts", true, "snack", 2, "gulab-jamun", "warm-dessert", [], 3, "Soft, syrupy and warm."],
  ["diu-margherita", "slice-station", "Margherita Pizza", 199, "Pizza", true, "hot", 15, "pizza", "pizza", [], 14, "Tomato, mozzarella, basil on a thin base."],
  ["diu-paneer-tikka-pizza", "slice-station", "Paneer Tikka Pizza", 249, "Pizza", true, "hot", 16, "pizza", "pizza", ["paneer"], 19, "Tandoori paneer, onions and capsicum."],
  ["diu-garlic-bread", "slice-station", "Cheesy Garlic Bread", 99, "Pizza", true, "snack", 8, "garlic-bread", "garlic-bread", [], 7, "Garlic butter, molten cheese."],
  ["diu-paneer-wrap", "roll-republic", "Paneer Tikka Wrap", 129, "Rolls & Bowls", true, "hot", 9, "wrap", "paneer-wrap", ["paneer"], 18, "Smoky paneer tikka, onions and mint mayo in a soft wrap."],
  ["diu-chicken-kathi-roll", "roll-republic", "Chicken Kathi Roll", 149, "Rolls & Bowls", false, "hot", 10, "kathi-roll", "chicken-roll", [], 24, "Egg-paratha roll with chicken tikka."],
  ["paneer-power-bowl", "green-bowl-co", "Paneer Power Bowl", 149, "Rolls & Bowls", true, "hot", 11, "salad", "paneer-bowl", ["paneer"], 28, "Smoky paneer, herby rice and crunchy greens."],
  ["diu-thali-buffet", "fort-view-dhaba", "Sunday Thali Buffet", 249, "Buffet/Dineout", true, "hot", 0, "thali", "buffet", ["buffet"], 20, "Unlimited Gujarati-Kathiawadi thali at the fort road."],

  // Bengaluru · 560034
  ["blr-chicken-dum-biryani", "dum-pukht-express", "Chicken Dum Biryani", 229, "Biryani", false, "hot", 15, "chicken-biryani", "chicken-biryani", ["biryani"], 31, "Sealed-pot dum biryani, slow and fragrant."],
  ["blr-mutton-biryani", "dum-pukht-express", "Mutton Biryani", 299, "Biryani", false, "hot", 18, "mutton-biryani", "mutton-biryani", ["biryani"], 34, "Tender mutton, kewra and saffron."],
  ["blr-veg-biryani", "dum-pukht-express", "Veg Biryani", 179, "Biryani", true, "hot", 12, "veg-biryani", "veg-biryani", ["biryani"], 10, "Garden veg dum biryani with raita."],
  ["blr-veg-momos", "darjeeling-momo-hut", "Darjeeling Veg Momos", 109, "Momos", true, "snack", 11, "momos", "veg-momos", ["momos"], 8, "Hill-style momos with tomato-sesame achar."],
  ["blr-chicken-momos", "darjeeling-momo-hut", "Chicken Momos", 139, "Momos", false, "snack", 12, "dim-sum", "chicken-momos", ["momos"], 17, "Steamed chicken momos, fiery chutney."],
  ["blr-thukpa", "darjeeling-momo-hut", "Veg Thukpa Bowl", 149, "Rolls & Bowls", true, "hot", 10, "thukpa", "noodles", [], 9, "Hot noodle soup with ginger and greens."],
  ["blr-chocolate-shake", "brew-and-shake", "Chocolate Thick Shake", 159, "Shakes & Desserts", true, "cold", 3, "chocolate-shake", "shake", ["shake"], 8, "Dark chocolate, thick enough for a spoon."],
  ["blr-banana-shake", "brew-and-shake", "Banana Peanut Shake", 129, "Shakes & Desserts", true, "cold", 3, "banana-shake", "shake", ["shake"], 12, "Banana, peanut butter and cold milk."],
  ["blr-cold-coffee", "brew-and-shake", "Cold Coffee", 119, "Shakes & Desserts", true, "cold", 3, "cold-coffee", "shake", ["shake"], 6, "Strong filter-coffee base, iced."],
  ["blr-brownie-ice-cream", "brew-and-shake", "Brownie with Ice Cream", 169, "Shakes & Desserts", true, "cold", 4, "brownie", "cold-dessert", [], 5, "Warm brownie, vanilla scoop."],
  ["blr-margherita", "forno-pizza-lab", "Margherita Pizza", 249, "Pizza", true, "hot", 14, "pizza", "pizza", [], 14, "Wood-fired, San Marzano-style sauce."],
  ["blr-farmhouse-pizza", "forno-pizza-lab", "Farmhouse Pizza", 299, "Pizza", true, "hot", 15, "pizza", "pizza", [], 15, "Mushroom, corn, peppers, olives."],
  ["blr-garlic-bread", "forno-pizza-lab", "Garlic Bread", 119, "Pizza", true, "snack", 8, "garlic-bread", "garlic-bread", [], 6, "Sourdough, garlic butter, herbs."],
  ["blr-paneer-wrap", "wrap-theory", "Paneer Tikka Wrap", 149, "Rolls & Bowls", true, "hot", 9, "wrap", "paneer-wrap", ["paneer"], 18, "Tandoori paneer with pickled onions."],
  ["blr-chicken-shawarma", "wrap-theory", "Chicken Shawarma Roll", 159, "Rolls & Bowls", false, "hot", 8, "shawarma", "chicken-roll", [], 26, "Rotisserie chicken, toum and pickles."],
  ["blr-chilli-paneer-bowl", "rice-and-spice-bowls", "Chilli Paneer Rice Bowl", 179, "Rolls & Bowls", true, "hot", 11, "chilli-paneer", "paneer-bowl", ["paneer"], 22, "Indo-Chinese chilli paneer over fried rice."],
  ["blr-hakka-noodles", "rice-and-spice-bowls", "Hakka Noodles", 149, "Rolls & Bowls", true, "hot", 10, "hakka-noodles", "noodles", [], 8, "Classic veg hakka, wok-smoked."],
  ["blr-lunch-buffet", "the-terrace-buffet", "₹449 Lunch Buffet", 449, "Buffet/Dineout", false, "hot", 0, "thali", "buffet", ["buffet"], 30, "Unlimited North Indian lunch spread on the terrace."],

  // Hyderabad · 500007
  ["hyd-dum-biryani", "spice-junction", "Hyderabadi Dum Biryani", 289, "Biryani", false, "hot", 18, "mutton-biryani", "mutton-biryani", ["biryani"], 34, "Slow-sealed dum biryani from the kitchen that runs the ₹299 buffet."],
  ["hyd-haleem", "spice-junction", "Haleem Bowl", 179, "Biryani", false, "hot", 8, "haleem", "haleem", ["haleem"], 26, "Slow-cooked wheat, lentils and mutton, finished with ghee."],
  ["hyd-chicken-65", "spice-junction", "Chicken 65", 179, "Rolls & Bowls", false, "hot", 12, "chicken-65", "chicken-bowl", [], 30, "Red, crisp and curry-leaf hot."],
  ["hyd-buffet-299", "spice-junction", "₹299 Unlimited Buffet", 299, "Buffet/Dineout", false, "hot", 0, "thali", "buffet", ["buffet"], 30, "Starters, dum biryani, haleem and qubani ka meetha. Unlimited."],
  ["hyd-chicken-shawarma", "nizam-grill-rolls", "Chicken Shawarma", 129, "Rolls & Bowls", false, "hot", 8, "shawarma", "chicken-roll", [], 25, "Arabic-style shawarma with garlic toum."],
  ["hyd-paneer-kathi-roll", "nizam-grill-rolls", "Paneer Kathi Roll", 119, "Rolls & Bowls", true, "hot", 9, "kathi-roll", "paneer-wrap", ["paneer"], 17, "Paneer tikka in a flaky paratha."],
  ["hyd-veg-momos", "himalayan-momo-point", "Veg Steamed Momos", 99, "Momos", true, "snack", 11, "momos", "veg-momos", ["momos"], 8, "Classic steamed momos, sesame chutney."],
  ["hyd-chicken-fried-momos", "himalayan-momo-point", "Chicken Fried Momos", 129, "Momos", false, "snack", 12, "dim-sum", "chicken-momos", ["momos"], 17, "Pan-fried crisp bottoms, juicy inside."],
  ["hyd-tandoori-momos", "himalayan-momo-point", "Tandoori Momos", 149, "Momos", true, "snack", 15, "tandoori-momos", "veg-momos", ["momos"], 10, "Charred, masala-coated, smoky."],
  ["hyd-chilli-garlic-noodles", "himalayan-momo-point", "Chilli Garlic Noodles", 119, "Rolls & Bowls", true, "hot", 10, "hakka-noodles", "noodles", [], 8, "Burnt garlic, chilli oil, spring onion."],
  ["hyd-mango-shake", "osmania-shake-house", "Mango Shake", 109, "Shakes & Desserts", true, "cold", 3, "mango-shake", "shake", ["shake", "lassi"], 6, "Banganapalli mango, cold milk."],
  ["hyd-falooda", "osmania-shake-house", "Royal Falooda", 129, "Shakes & Desserts", true, "cold", 4, "falooda", "cold-dessert", ["shake"], 6, "Rose, vermicelli, basil seeds, kulfi."],
  ["hyd-gulab-jamun", "osmania-shake-house", "Gulab Jamun (2 pcs)", 69, "Shakes & Desserts", true, "snack", 2, "gulab-jamun", "warm-dessert", [], 3, "Warm and soaked in cardamom syrup."],
  ["hyd-margherita", "pizza-point-tarnaka", "Margherita Pizza", 189, "Pizza", true, "hot", 14, "pizza", "pizza", [], 14, "Tomato, mozzarella and basil."],
  ["hyd-chicken-tikka-pizza", "pizza-point-tarnaka", "Chicken Tikka Pizza", 259, "Pizza", false, "hot", 15, "pizza", "pizza", [], 22, "Tandoori chicken, onions, green chilli."],
  ["hyd-paneer-bowl", "deccan-bowl-kitchen", "Paneer Power Bowl", 159, "Rolls & Bowls", true, "hot", 11, "salad", "paneer-bowl", ["paneer"], 28, "Smoky paneer, herby rice and crunchy greens."],
  ["hyd-veg-biryani", "deccan-bowl-kitchen", "Veg Dum Biryani", 149, "Biryani", true, "hot", 12, "veg-biryani", "veg-biryani", ["biryani"], 10, "Deccan-style veg dum with mirchi salan."],
];

export const DISHES: Dish[] = ROWS.map(([id, restaurantId, name, price, category, veg, temp, prep, image, kit, keys, protein, description]) => {
  const shop = BY_ID.get(restaurantId)!;
  return { id, city: shop.city, restaurantId, restaurant: shop.name, name, keys, category, price, veg, temp, prep, protein, image: `/food/${image}.webp`, emoji: EMOJI[category], description, kit };
});

/**
 * Shops not taking orders right now, and what students are told. A live build would read this from
 * search_restaurants; here one shop per city is closed so the app's handling can be seen.
 */
export const CLOSED: Record<string, string> = {
  "green-bowl-co": "Closed now, opens at 6 PM",
  "wrap-theory": "Closed now, opens at 5 PM",
  "deccan-bowl-kitchen": "Closed today",
};

/** Buy-one-get-one deals that restaurants already run, in the shape Food and Dineout MCP return offers. */
export interface Offer {
  id: string;
  dishId: string;
  channel: "food" | "dineout";
  title: string;
  /** Most deals a student can take in one order. */
  maxPerOrder: number;
  /** The deal runs until the end of the day this many days from today (0 means it ends tonight). */
  days: number;
}

export const OFFERS: Offer[] = [
  { id: "bogo-diu-biryani", dishId: "royal-chicken-biryani", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 2, days: 6 },
  { id: "bogo-diu-oreo", dishId: "oreo-thick-shake", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 2, days: 3 },
  { id: "bogo-diu-margherita", dishId: "diu-margherita", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 1, days: 0 },
  { id: "bogo-blr-biryani", dishId: "blr-chicken-dum-biryani", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 2, days: 5 },
  { id: "bogo-blr-farmhouse", dishId: "blr-farmhouse-pizza", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 1, days: 2 },
  { id: "bogo-blr-coffee", dishId: "blr-cold-coffee", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 2, days: 6 },
  { id: "bogo-hyd-shawarma", dishId: "hyd-chicken-shawarma", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 2, days: 4 },
  { id: "bogo-hyd-margherita", dishId: "hyd-margherita", channel: "food", title: "Buy 1 Get 1", maxPerOrder: 1, days: 1 },
  { id: "bogo-hyd-falooda", dishId: "hyd-falooda", channel: "dineout", title: "Dine-in Buy 1 Get 1", maxPerOrder: 1, days: 6 },
];

export const offerFor = (dishId: string): Offer | undefined => OFFERS.find((offer) => offer.dishId === dishId);

export const restaurantOf = (dish: Pick<Dish, "restaurantId">): Restaurant => BY_ID.get(dish.restaurantId)!;
export const restaurantsIn = (city: CityId): Restaurant[] => RESTAURANTS.filter((shop) => shop.city === city).sort((a, b) => a.distance - b.distance);
export const dishesIn = (city: CityId): Dish[] => DISHES.filter((dish) => dish.city === city);
export const menuOf = (restaurantId: string): Dish[] => DISHES.filter((dish) => dish.restaurantId === restaurantId);
export const dishById = (id: string): Dish | undefined => DISHES.find((dish) => dish.id === id);

/**
 * An open shop's dish to offer instead of one from a closed shop: the same kind of dish first, then the same
 * category, then something served the same way (hot, snack or cold) that a veg student can still eat.
 */
export function alternativeFor(dish: Dish, isOpen: (restaurantId: string) => boolean): Dish | null {
  const pool = dishesIn(dish.city).filter((other) => other.id !== dish.id && other.category !== "Buffet/Dineout" && isOpen(other.restaurantId));
  return (
    pool.find((other) => other.kit === dish.kit) ??
    pool.find((other) => other.keys.some((key) => dish.keys.includes(key))) ??
    pool.find((other) => other.category === dish.category && other.veg === dish.veg) ??
    pool.find((other) => other.temp === dish.temp && (other.veg || !dish.veg) && (other.category === "Shakes & Desserts") === (dish.category === "Shakes & Desserts")) ??
    pool.find((other) => other.temp === dish.temp && (other.veg || !dish.veg)) ??
    null
  );
}
