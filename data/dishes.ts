import type { DishId, Temp } from "@/lib/types";

export interface DishInfo {
  id: DishId;
  name: string;
  /** Longest phrases first, so "cold coffee" wins over "coffee". */
  words: string[];
  flavour: string[];
  texture: string[];
  ingredients: string[];
  temp: Temp;
}

export const DISHES: Record<DishId, DishInfo> = {
  momos: {
    id: "momos",
    name: "Tandoori momos",
    words: ["tandoori momos", "tandoori momo", "momos", "momo", "dumplings", "मोमोज", "मोमो"],
    flavour: ["Smoky", "Spicy"],
    texture: ["Charred outside", "Hot"],
    ingredients: ["Flour wrapper", "Paneer or chicken", "Hung curd", "Red chutney"],
    temp: "hot",
  },
  shake: {
    id: "shake",
    name: "Iced chocolate shake",
    words: ["iced chocolate", "chocolate shake", "thick shake", "cold chocolate", "milkshake", "shake", "शेक"],
    flavour: ["Chocolate", "Sweet"],
    texture: ["Thick", "Ice cold"],
    ingredients: ["Milk", "Cocoa", "Ice cream", "Ice"],
    temp: "cold",
  },
  biryani: {
    id: "biryani",
    name: "Dum biryani",
    words: ["dum biryani", "chicken biryani", "biryani", "biriyani", "बिरयानी"],
    flavour: ["Spiced", "Savoury"],
    texture: ["Fluffy rice", "Hot"],
    ingredients: ["Basmati rice", "Fried onion", "Curd", "Whole spices"],
    temp: "hot",
  },
  bhurji: {
    id: "bhurji",
    name: "Paneer bhurji bowl",
    words: ["paneer bhurji", "bhurji", "पनीर भुर्जी", "भुर्जी"],
    flavour: ["Buttery", "Mild spice"],
    texture: ["Soft crumble", "Hot"],
    ingredients: ["Paneer", "Onion", "Tomato", "Butter"],
    temp: "hot",
  },
  roll: {
    id: "roll",
    name: "Paneer kathi roll",
    words: ["kathi roll", "kaathi roll", "frankie", "roll", "रोल"],
    flavour: ["Tangy", "Spicy"],
    texture: ["Crisp paratha", "Hot"],
    ingredients: ["Paratha", "Paneer", "Onion", "Green chutney"],
    temp: "hot",
  },
  coffee: {
    id: "coffee",
    name: "Cold coffee",
    words: ["cold coffee", "iced coffee", "frappe", "coffee", "कॉफी"],
    flavour: ["Coffee", "Sweet"],
    texture: ["Frothy", "Ice cold"],
    ingredients: ["Milk", "Instant coffee", "Sugar", "Ice"],
    temp: "cold",
  },
  brownie: {
    id: "brownie",
    name: "Walnut brownie",
    words: ["brownie", "dessert", "cake", "ब्राउनी"],
    flavour: ["Chocolate", "Nutty"],
    texture: ["Fudgy", "Room temperature"],
    ingredients: ["Cocoa", "Butter", "Walnut", "Flour"],
    temp: "cold",
  },
};

export const DISH_IDS = Object.keys(DISHES) as DishId[];
