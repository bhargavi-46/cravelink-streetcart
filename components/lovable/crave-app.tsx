"use client";

/* The Lovable design, kept as Lovable wrote it. Date.now() runs only inside event handlers, never while rendering,
   and the copy uses plain apostrophes, so these two rules are off for this file only. */
/* eslint-disable react-hooks/purity, react/no-unescaped-entities */

import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  Bell,
  Camera,
  Copy,
  Receipt,
  Wallet,
  Check,
  CheckCircle2,
  ChevronDown,
  CirclePlay,
  Clock3,
  CookingPot,
  Heart,
  ImagePlus,
  Link2,
  MapPin,
  Mic,
  Minus,
  Navigation,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  UtensilsCrossed,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getCartFees,
  getHostelKit,
  isDineoutLive,
  isInstamartLive,
  type HostelSetup,
  type LocationPin,
} from "@/lib/lovable/cravelink-rules";
import { deliverableDishes, readCraving, type CraveSignal, type DishKey } from "@/lib/lovable/crave-parse";
import {
  SAMPLE_MENU_TEXT,
  computeRebate,
  countdown,
  draftRequest,
  flagDisliked,
  mealSlots,
  nextMonday,
  parseMenu,
  shortDate,
  type MessMenu,
  type Policy,
} from "@/lib/lovable/messoff";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./sheet";

type Screen = "splash" | "home" | "detail" | "streetcart" | "messoff";
type RebateStage = "draft" | "sent" | "credited";
type LocationId = "diu" | "bengaluru" | "hyderabad";
type CravePath = "order" | "make" | "dineout";
type Filter = "none" | "under200" | "protein";
type Endpoint = "food" | "im" | "dineout";
type NavTab = "home" | "crave" | "streetcart" | "trace";
type Category = "All" | "Rice bowls" | "Momos" | "Sips" | "Quick bites";

type Dish = {
  id: string;
  /** What this dish answers to when a Reel, photo or Hinglish craving is read. */
  keys: DishKey[];
  /** Only served in these places; dishes without it are on every campus lane. */
  cities?: LocationId[];
  name: string;
  restaurant: string;
  price: number;
  eta: string;
  distance: number;
  tag: string;
  category: Category;
  image: string;
  emoji: string;
  protein: number;
  match: number;
  description: string;
};

type CartLine = { dish: Dish; quantity: number };
type TraceLine = {
  id: string;
  rpcId: number;
  tool: string;
  endpoint: string;
  latency: number;
  status: "ok" | "gated";
  time: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
};
type TraceCall = {
  endpoint: Endpoint;
  tool: string;
  status?: "ok" | "gated";
  input: Record<string, unknown>;
  output: Record<string, unknown>;
};

type SpeechResultLike = { transcript: string };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<SpeechResultLike>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const defaultDish: Dish = {
  id: "paneer-power-bowl",
  keys: ["paneer"],
  name: "Paneer Power Bowl",
  restaurant: "Green Bowl Co.",
  price: 149,
  eta: "14 min",
  distance: 180,
  tag: "Save ₹45",
  category: "Rice bowls",
  image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=88",
  emoji: "🥗",
  protein: 28,
  match: 96,
  description: "Smoky paneer, herby rice, crunchy greens, and a little campus-lane heat.",
};

const dishes: Dish[] = [
  defaultDish,
  {
    id: "tibet-chilli-momos",
    keys: ["momos"],
    name: "Tibet Chilli Momos",
    restaurant: "Tibet Momo Corner",
    price: 119,
    eta: "12 min",
    distance: 120,
    tag: "400m Lane",
    category: "Momos",
    image: "/food/momos.webp",
    emoji: "🥟",
    protein: 18,
    match: 98,
    description: "Steamed veg momos tossed in a punchy chilli-garlic sauce, straight off Tibet Lane.",
  },
  {
    id: "royal-egg-biryani",
    keys: ["biryani"],
    name: "Royal Chicken Biryani",
    restaurant: "Royal Biryani House",
    price: 199,
    eta: "14 min",
    distance: 0,
    tag: "Save ₹35",
    category: "Rice bowls",
    image: "/food/chicken-biryani.webp",
    emoji: "🍛",
    protein: 24,
    match: 94,
    description: "Fragrant dum rice, tender chicken, mint, and just-right campus comfort.",
  },
  {
    id: "oreo-thick-shake",
    keys: ["shake"],
    name: "Oreo Thick Shake",
    restaurant: "Chill Shake Bar",
    price: 135,
    eta: "3 min",
    distance: 90,
    tag: "Cold favourite",
    category: "Sips",
    image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=88",
    emoji: "🥤",
    protein: 8,
    match: 93,
    description: "A cold, creamy chocolate shake blended thick and topped with cookie crumbs.",
  },
  {
    id: "campus-crunch-burger",
    keys: ["burger"],
    name: "Campus Crunch Burger",
    restaurant: "Bun & Beyond",
    price: 169,
    eta: "16 min",
    distance: 260,
    tag: "New on lane",
    category: "Quick bites",
    image: "/food/burger.webp",
    emoji: "🍔",
    protein: 22,
    match: 91,
    description: "A crisp veggie patty, melty cheese, and tangy sauce in a toasted bun.",
  },
  {
    id: "mango-lassi-sip",
    keys: ["lassi"],
    name: "Mango Lassi Sip",
    restaurant: "Chill Shake Bar",
    price: 135,
    eta: "4 min",
    distance: 90,
    tag: "Lane pick",
    category: "Sips",
    image: "/food/mango-shake.webp",
    emoji: "🥭",
    protein: 6,
    match: 90,
    description: "A chilled mango-yogurt sip with cardamom for an easy afternoon reset.",
  },
  {
    id: "hyd-dum-biryani",
    keys: ["biryani", "buffet"],
    cities: ["hyderabad"],
    name: "Hyderabadi Dum Biryani",
    restaurant: "Spice Junction",
    price: 289,
    eta: "18 min",
    distance: 350,
    tag: "Habsiguda special",
    category: "Rice bowls",
    image: "/food/mutton-biryani.webp",
    emoji: "🍛",
    protein: 30,
    match: 97,
    description: "Slow-sealed dum biryani from the same Habsiguda kitchen that runs the ₹299 buffet.",
  },
  {
    id: "hyd-haleem",
    keys: ["haleem"],
    cities: ["hyderabad"],
    name: "Haleem Bowl",
    restaurant: "Spice Junction",
    price: 179,
    eta: "10 min",
    distance: 350,
    tag: "Hyderabad classic",
    category: "Quick bites",
    image: "/food/haleem.webp",
    emoji: "🥣",
    protein: 26,
    match: 92,
    description: "Slow-pounded wheat, lentils and meat, finished with fried onions and lime.",
  },
];

/** The table-booking side of the Hyderabad demo, shaped like Dineout MCP's slot and deal fields. */
const dineoutDeal = {
  restaurantId: "spice-junction-habsiguda",
  itemId: "spice-junction-habsiguda-buffet299",
  restaurant: "Spice Junction",
  area: "Habsiguda X Roads",
  distance: 350,
  title: "₹299 Unlimited Buffet",
  price: 299,
  guests: 2,
  spread: ["Veg & chicken starters", "Dum biryani", "Haleem", "Qubani ka meetha"],
  slots: [
    { id: 41930, time: "7:30 PM" },
    { id: 41931, time: "8:30 PM" },
    { id: 41932, time: "9:30 PM" },
  ],
};

/** Only search tools may reach the real Swiggy MCP; carts, orders and bookings stay in the sandbox. */
const LIVE_TOOLS = ["search_restaurants", "search_menu", "search_products"];

const HYD_BUFFET_REEL = "https://www.instagram.com/reel/habsiguda-hyderabad-299-unlimited-buffet/";
const MOMO_SHAKE_REEL = "https://www.instagram.com/reel/spicy-momos-and-cold-oreo-shake/";

const rebatePolicies: { id: Policy; label: string }[] = [
  { id: "per-meal", label: "Per meal" },
  { id: "full-day", label: "Full days" },
  { id: "three-days", label: "3+ days" },
];

const endpointUrl: Record<Endpoint, string> = {
  food: "mcp.swiggy.com/food",
  im: "mcp.swiggy.com/im",
  dineout: "mcp.swiggy.com/dineout",
};

function dishesFor(place: LocationId): Dish[] {
  return [...dishes.filter((dish) => dish.cities?.includes(place)), ...dishes.filter((dish) => !dish.cities)];
}

/** When the exact dish isn't on this lane, the closest thing that is. */
const NEAREST: Partial<Record<DishKey, DishKey>> = { buffet: "biryani", haleem: "biryani", lassi: "shake" };

function bestDish(keys: DishKey[], place: LocationId): Dish {
  const pool = dishesFor(place);
  for (const key of keys) {
    const hit = pool.find((dish) => dish.keys.includes(key));
    if (hit) return hit;
  }
  for (const key of keys) {
    const near = NEAREST[key];
    const hit = near ? pool.find((dish) => dish.keys.includes(near)) : undefined;
    if (hit) return hit;
  }
  return pool[0]!;
}

function slug(text: string): string {
  return text.toLowerCase().split(" · ")[0]!.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const streetCartBundle: Dish[] = [
  {
    id: "street-royal-biryani",
    keys: ["biryani"],
    name: "Royal Chicken Biryani",
    restaurant: "Royal Biryani · 0m",
    price: 249,
    eta: "14 min prep",
    distance: 0,
    tag: "Stop 1",
    category: "Rice bowls",
    image: "/food/chicken-biryani.webp",
    emoji: "🍛",
    protein: 31,
    match: 96,
    description: "The hot first stop: dum biryani packed while the lane route gets underway.",
  },
  {
    id: "street-momos",
    keys: ["momos"],
    name: "Tibet Veg Momos",
    restaurant: "Tibet Momo Corner · +120m",
    price: 119,
    eta: "12 min prep",
    distance: 120,
    tag: "Stop 2",
    category: "Momos",
    image: "/food/momos.webp",
    emoji: "🥟",
    protein: 18,
    match: 98,
    description: "A quick chilli-momo pickup on the short detour through Tibet Lane.",
  },
  {
    id: "street-oreo-shake",
    keys: ["shake"],
    name: "Oreo Thick Shake",
    restaurant: "Chill Shake Bar · +90m",
    price: 130,
    eta: "3 min prep",
    distance: 90,
    tag: "Picked up last",
    category: "Sips",
    image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=88",
    emoji: "🥤",
    protein: 8,
    match: 93,
    description: "Blended cold and picked up last, so the ice stays frosty on the ride back.",
  },
];

type Place = { id: LocationId; label: string; pin: LocationPin; detail: string; city: string; landmark: string; lat: number; lng: number };

const locations: Place[] = [
  { id: "diu", label: "Diu Campus", pin: "362520", detail: "Diu · Campus Gate", city: "Diu", landmark: "Campus Gate", lat: 20.7144, lng: 70.9874 },
  { id: "bengaluru", label: "Koramangala Blr", pin: "560034", detail: "Bengaluru · 5th Block", city: "Bengaluru", landmark: "5th Block", lat: 12.9352, lng: 77.6245 },
  { id: "hyderabad", label: "Hyderabad", pin: "500007", detail: "Habsiguda X Roads", city: "Hyderabad", landmark: "Habsiguda X Roads", lat: 17.4062, lng: 78.5434 },
];

function placeOf(id: LocationId): Place {
  return locations.find((place) => place.id === id) ?? locations[0]!;
}

function geo(place: Place) {
  return { latitude: place.lat, longitude: place.lng };
}

/** What a location switch asks each Swiggy MCP server, and how each one answers in that pin. */
function serviceCalls(place: Place): TraceCall[] {
  return [
    {
      endpoint: "food",
      tool: "search_restaurants",
      input: { query: "open now", ...geo(place) },
      output: { pin_code: place.pin, serviceable: true, restaurants_open: 24 },
    },
    isInstamartLive(place.pin)
      ? { endpoint: "im", tool: "search_products", input: { query: "instant noodles", ...geo(place) }, output: { pin_code: place.pin, serviceable: true, products: 18 } }
      : { endpoint: "im", tool: "search_products", status: "gated", input: { query: "instant noodles", ...geo(place) }, output: { message: `Instamart doesn't deliver to ${place.pin} yet` } },
    isDineoutLive(place.pin)
      ? { endpoint: "dineout", tool: "search_restaurants_dineout", input: { query: "buffet", ...geo(place) }, output: { restaurants: 6, top: `${dineoutDeal.restaurant} · ${dineoutDeal.title}` } }
      : { endpoint: "dineout", tool: "search_restaurants_dineout", status: "gated", input: { query: "buffet", ...geo(place) }, output: { message: `Dineout table booking isn't live near ${place.pin} in this demo` } },
  ];
}

function rpcText(trace: TraceLine): string {
  const request = { jsonrpc: "2.0", id: trace.rpcId, method: "tools/call", params: { name: trace.tool, arguments: trace.input } };
  const response = {
    jsonrpc: "2.0",
    id: trace.rpcId,
    result:
      trace.status === "gated"
        ? { isError: true, structuredContent: { success: false, error: trace.output } }
        : { structuredContent: { success: true, data: trace.output } },
  };
  return `→ POST ${trace.endpoint}\n${JSON.stringify(request, null, 2)}\n\n← ${trace.latency} ms\n${JSON.stringify(response, null, 2)}`;
}

const categories: { label: Category; image: string; emoji: string }[] = [
  { label: "All", image: defaultDish.image, emoji: "✨" },
  { label: "Momos", image: dishes[1]!.image, emoji: "🥟" },
  { label: "Rice bowls", image: dishes[2]!.image, emoji: "🍛" },
  { label: "Sips", image: dishes[3]!.image, emoji: "🥤" },
  { label: "Quick bites", image: dishes[4]!.image, emoji: "🍔" },
];

const hostelSetups: { id: HostelSetup; label: string }[] = [
  { id: "no-stove", label: "No Stove" },
  { id: "kettle", label: "Kettle Only" },
  { id: "full-kitchen", label: "Full Kitchen" },
];

function money(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function imageWithParams(url: string, width: number): string {
  return url.replace(/w=\d+/, `w=${width}`);
}

function FoodImage({
  dish,
  className = "",
  eager = false,
}: {
  dish: Pick<Dish, "image" | "emoji" | "name">;
  className?: string;
  eager?: boolean;
}) {
  return (
    <div className={`food-image ${className}`}>
      <span className="food-fallback" aria-hidden="true">{dish.emoji}</span>
      <img
        src={imageWithParams(dish.image, eager ? 1100 : 800)}
        alt={dish.name}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
    </div>
  );
}

export function CraveApp() {
  const [screen, setScreen] = useState<Screen>("splash");
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [locationId, setLocationId] = useState<LocationId>("diu");
  const location = placeOf(locationId);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState<Dish>(defaultDish);
  const [cravePath, setCravePath] = useState<CravePath>("order");
  const [hostelSetup, setHostelSetup] = useState<HostelSetup>("kettle");
  const [category, setCategory] = useState<Category>("All");
  const [filter, setFilter] = useState<Filter>("none");
  const [craveInput, setCraveInput] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [listening, setListening] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [traces, setTraces] = useState<TraceLine[]>([]);
  const [toastMessage, setToastMessage] = useState("");
  const [spotNote, setSpotNote] = useState<{ area: string; city: LocationId } | null>(null);
  const [exactSpot, setExactSpot] = useState(false);
  const [slotId, setSlotId] = useState(dineoutDeal.slots[1]!.id);
  const [booking, setBooking] = useState<{ id: string; time: string } | null>(null);
  const [messMenu, setMessMenu] = useState<MessMenu | null>(null);
  const [skippedMeals, setSkippedMeals] = useState<string[]>([]);
  const [policy, setPolicy] = useState<Policy>("per-meal");
  const [rebateStage, setRebateStage] = useState<RebateStage>("draft");
  const [messSpent, setMessSpent] = useState(0);
  const [readingMenu, setReadingMenu] = useState(false);
  const [now, setNow] = useState(0);
  const menuInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const phoneRef = useRef<HTMLElement | null>(null);
  const rpcCounter = useRef(0);
  const lastSignalRef = useRef<CraveSignal | null>(null);
  const traceClock = useRef(0);
  const toastTimer = useRef(0);
  const liveRef = useRef(false);
  const [mcpLive, setMcpLive] = useState(false);
  const instamartLive = isInstamartLive(location.pin);
  const dineoutLive = isDineoutLive(location.pin);
  const kit = getHostelKit(hostelSetup);
  const slot = dineoutDeal.slots.find((item) => item.id === slotId) ?? dineoutDeal.slots[0]!;
  const cartShops = [...new Set(cart.map((line) => slug(line.dish.restaurant)))];
  const fees = getCartFees(cartShops.length);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce((total, item) => total + item.dish.price * item.quantity, 0);
  const cartTotal = cartSubtotal + fees.laneFee;
  const rebate = messMenu ? computeRebate(messMenu, skippedMeals, policy, new Date(now)) : null;
  const messLeft = rebate ? Math.max(0, rebate.amount - messSpent) : 0;
  const messPicks = dishesFor(locationId)
    .filter((dish) => dish.price <= messLeft)
    .sort((a, b) => b.price - a.price)
    .slice(0, 4);
  const filteredDishes = useMemo(
    () =>
      dishesFor(locationId).filter(
        (dish) =>
          (category === "All" || dish.category === category) &&
          (filter === "none" || (filter === "under200" ? dish.price < 200 : dish.protein >= 20)),
      ),
    [category, filter, locationId],
  );

  useEffect(() => {
    if (screen === "home" && activeTab === "crave") searchInputRef.current?.focus();
  }, [screen, activeTab]);

  useEffect(() => {
    if (phoneRef.current) phoneRef.current.scrollTop = 0;
  }, [screen]);

  useEffect(() => {
    fetch("/api/mcp")
      .then((response) => response.json() as Promise<{ live?: boolean }>)
      .then((status) => {
        liveRef.current = Boolean(status.live);
        setMcpLive(Boolean(status.live));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (screen !== "messoff") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [screen]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(""), 3600);
  };

  /** Streams calls into the log one by one, the way a live MCP session would answer them. */
  const appendTraceBatch = (calls: TraceCall[]) => {
    const start = Math.max(Date.now(), traceClock.current);
    traceClock.current = start + calls.length * 260;
    calls.forEach((call, index) => {
      window.setTimeout(() => {
        rpcCounter.current += 1;
        const rpcId = rpcCounter.current;
        const entry: TraceLine = {
          id: `${Date.now()}-${rpcId}`,
          rpcId,
          tool: call.tool,
          endpoint: endpointUrl[call.endpoint],
          latency: 64 + ((rpcId * 37) % 96),
          status: call.status ?? "ok",
          time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
          input: call.input,
          output: call.output,
        };
        setTraces((current) => [entry, ...current].slice(0, 30));
        if (liveRef.current && call.endpoint !== "dineout" && LIVE_TOOLS.includes(call.tool)) askLive(entry, call);
      }, start - Date.now() + index * 260);
    });
  };

  /** With a Swiggy token on the server, search calls also go to the real MCP and the log shows its answer. */
  const askLive = (entry: TraceLine, call: TraceCall) => {
    const began = Date.now();
    fetch("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        server: call.endpoint,
        request: { jsonrpc: "2.0", id: entry.rpcId, method: "tools/call", params: { name: call.tool, arguments: call.input } },
      }),
    })
      .then((response) => response.json() as Promise<{ result?: Record<string, unknown>; error?: { message?: string } }>)
      .then((answer) => {
        setTraces((current) =>
          current.map((line) =>
            line.id === entry.id
              ? {
                  ...line,
                  latency: Date.now() - began,
                  status: answer.error ? "gated" : "ok",
                  output: answer.error ? { message: answer.error.message ?? "Swiggy MCP refused the call" } : { live: true, ...(answer.result ?? {}) },
                }
              : line,
          ),
        );
      })
      .catch(() => undefined);
  };

  const setPlace = (nextLocation: LocationId, quiet = false) => {
    const next = placeOf(nextLocation);
    setLocationId(nextLocation);
    setLocationMenuOpen(false);
    setSpotNote((note) => (note && note.city === nextLocation ? null : note));
    setCravePath((path) =>
      (path === "dineout" && !isDineoutLive(next.pin)) || (path === "make" && isDineoutLive(next.pin)) ? "order" : path,
    );
    setBooking(null);
    setSelectedDish((dish) => (dish.cities && !dish.cities.includes(nextLocation) ? bestDish(dish.keys, nextLocation) : dish));
    if (quiet) return;
    appendTraceBatch(serviceCalls(next));
    showToast(`${next.label} · ${next.pin} selected`);
  };

  const addToCart = (dish: Dish, endpoint: "food" | "im" = "food") => {
    setCart((current) => {
      const existing = current.find((line) => line.dish.id === dish.id);
      if (existing) {
        return current.map((line) =>
          line.dish.id === dish.id ? { ...line, quantity: line.quantity + 1 } : line,
        );
      }
      return [...current, { dish, quantity: 1 }];
    });
    setOrderPlaced(false);
    appendTraceBatch([
      endpoint === "food"
        ? {
            endpoint,
            tool: "update_food_cart",
            input: { restaurantId: slug(dish.restaurant), restaurantName: dish.restaurant.split(" · ")[0], cartItems: [{ menu_item_id: dish.id, quantity: 1 }] },
            output: { item: dish.name, price_inr: dish.price, pin_code: location.pin },
          }
        : {
            endpoint,
            tool: "update_cart",
            input: { items: [{ skuId: dish.id, spinId: `${dish.id}-1`, quantity: 1 }] },
            output: { item: dish.name, price_inr: dish.price, pin_code: location.pin },
          },
    ]);
    showToast(`${dish.name} added to your cart`);
  };

  const setBundleCart = () => {
    setCart(streetCartBundle.map((dish) => ({ dish, quantity: 1 })));
    setOrderPlaced(false);
  };

  /** The 400m lane plan: hot food first, cold shake last, one rider. */
  const laneCalls = (place: Place, query: string): TraceCall[] => {
    const lane = getCartFees(streetCartBundle.length);
    return [
      {
        endpoint: "food",
        tool: "search_restaurants",
        input: { query, ...geo(place) },
        output: { within_400m: 3, route: "Royal Biryani → Tibet Momo Corner → Chill Shake Bar" },
      },
      ...streetCartBundle.map(
        (dish): TraceCall => ({
          endpoint: "food",
          tool: "search_menu",
          input: { query: dish.name, restaurantIdOfAddedItem: slug(dish.restaurant), ...geo(place) },
          output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price }], prep: dish.eta, stop: dish.tag },
        }),
      ),
      {
        endpoint: "food",
        tool: "update_food_cart",
        input: {
          restaurantId: "streetcart-lane-400m",
          cartItems: streetCartBundle.map((dish) => ({ menu_item_id: dish.id, quantity: 1 })),
        },
        output: {
          pickup_order: "biryani (14m) → momos (12m) → shake (3m, LAST)",
          separate_fees_inr: lane.separateFees,
          lane_fee_inr: lane.laneFee,
          savings_inr: lane.savings,
        },
      },
    ];
  };

  const openStreetCart = () => {
    if (cart.length === 0) setBundleCart();
    setScreen("streetcart");
    setActiveTab("streetcart");
    appendTraceBatch(laneCalls(location, "streetcart 400m lane"));
  };

  /** Puts a read craving onto the phone: one dish → detail, two or more → StreetCart. */
  const matchCraving = (signal: CraveSignal, placeId: LocationId, how: string) => {
    const here = placeOf(placeId);
    const spotted = signal.city as LocationId | null;
    const elsewhere = spotted !== null && spotted !== placeId;
    const note = elsewhere ? { area: signal.area ?? placeOf(spotted).city, city: spotted } : null;
    lastSignalRef.current = signal;
    const wanted = deliverableDishes(signal);
    if (wanted.length >= 2) {
      setBundleCart();
      setSpotNote(note);
      setScreen("streetcart");
      setActiveTab("streetcart");
      appendTraceBatch(laneCalls(here, signal.words.slice(0, 60)));
      showToast(
        note
          ? `Spotted in ${note.area} · showing the closest lane in ${here.city}`
          : `${how} matched ${wanted.length} cravings · one StreetCart route, ₹${getCartFees(3).savings} saved`,
      );
      return;
    }
    const dish = bestDish(signal.dishes, placeId);
    const path: CravePath = signal.buffet && isDineoutLive(here.pin) ? "dineout" : "order";
    setSelectedDish(dish);
    setSpotNote(note);
    setExactSpot(spotted === placeId);
    setCravePath(path);
    setBooking(null);
    setScreen("detail");
    setActiveTab("crave");
    const calls: TraceCall[] = [
      {
        endpoint: "food",
        tool: "search_restaurants",
        input: { query: signal.words.slice(0, 60) || dish.name, ...geo(here) },
        output: { best_match: dish.name, restaurant: dish.restaurant, spotted_in: signal.area ?? "not stated", exact_spot: spotted === placeId },
      },
      {
        endpoint: "food",
        tool: "search_menu",
        input: { query: dish.name, restaurantIdOfAddedItem: slug(dish.restaurant), ...geo(here) },
        output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: !/chicken|mutton|haleem/i.test(dish.name) }] },
      },
    ];
    if (path === "dineout") calls.push(...dineoutCalls(here));
    appendTraceBatch(calls);
    showToast(
      note
        ? `Spotted in ${note.area} · closest match in ${here.city}`
        : spotted === placeId
          ? `Exact spot match · ${dish.restaurant}, ${here.city}`
          : `${how} matched · ${dish.name} is nearby`,
    );
  };

  const dineoutCalls = (place: Place): TraceCall[] => [
    {
      endpoint: "dineout",
      tool: "get_restaurant_details",
      input: { restaurantId: dineoutDeal.restaurantId, ...geo(place) },
      output: { name: dineoutDeal.restaurant, locality: dineoutDeal.area, distance_m: dineoutDeal.distance, offer: dineoutDeal.title },
    },
    {
      endpoint: "dineout",
      tool: "get_available_slots",
      input: { restaurantId: dineoutDeal.restaurantId, date: new Date().toISOString().slice(0, 10), ...geo(place) },
      output: {
        slots: dineoutDeal.slots.map((item) => ({
          slotId: item.id,
          displayTime: item.time,
          slotGroupName: "Dinner",
          deals: [{ itemId: dineoutDeal.itemId, title: dineoutDeal.title, isFree: true, displayFee: "Pay ₹299 a guest at the venue" }],
        })),
      },
    },
  ];

  const reserveTable = () => {
    const id = `DO-${location.pin}-${slot.id}`;
    appendTraceBatch([
      {
        endpoint: "dineout",
        tool: "book_table",
        input: { restaurantId: dineoutDeal.restaurantId, slotId: slot.id, itemId: dineoutDeal.itemId, guestCount: dineoutDeal.guests },
        output: { bookingId: id, status: "CONFIRMED", restaurant: dineoutDeal.restaurant, time: slot.time, guests: dineoutDeal.guests, pay_at_venue_inr: dineoutDeal.price * dineoutDeal.guests },
      },
    ]);
    setBooking({ id, time: slot.time });
    showToast(`Table for ${dineoutDeal.guests} booked at ${slot.time} · ${dineoutDeal.restaurant}`);
  };

  const runScenario = (number: 1 | 2 | 3 | 4 | 5) => {
    setInspectorOpen(true);
    setPhotoPreview("");
    setPhotoName("");
    if (number === 5) {
      const hyderabad = placeOf("hyderabad");
      setPlace("hyderabad", true);
      setBooking(null);
      openMessOff();
      loadMenu(SAMPLE_MENU_TEXT, "Mess menu read");
      const menu = parseMenu(SAMPLE_MENU_TEXT, nextMonday(new Date()))!;
      const found = computeRebate(menu, flagDisliked(menu), "per-meal", new Date());
      appendTraceBatch(serviceCalls(hyderabad).slice(0, 1));
      creditRebate(hyderabad, found.amount);
      return;
    }
    if (number === 1 || number === 4) {
      const placeId: LocationId = number === 1 ? "diu" : "hyderabad";
      setPlace(placeId, true);
      setCraveInput(HYD_BUFFET_REEL);
      appendTraceBatch(serviceCalls(placeOf(placeId)));
      matchCraving(readCraving(HYD_BUFFET_REEL), placeId, "Reel");
      return;
    }

    if (number === 2) {
      const bengaluru = placeOf("bengaluru");
      setPlace("bengaluru", true);
      setPhotoPreview("/food/hakka-noodles.webp");
      setPhotoName("kettle-noodles-photo.jpg");
      setCraveInput("");
      setSpotNote(null);
      setExactSpot(false);
      setScreen("detail");
      setActiveTab("crave");
      setSelectedDish(defaultDish);
      setCravePath("make");
      setHostelSetup("kettle");
      const kettle = getHostelKit("kettle");
      appendTraceBatch([
        ...serviceCalls(bengaluru),
        {
          endpoint: "im",
          tool: "search_products",
          input: { query: "chilli noodles kit kettle", ...geo(bengaluru) },
          output: { kit: kettle.title, cookware: kettle.cookware, items: kettle.ingredients },
        },
        {
          endpoint: "im",
          tool: "search_products",
          input: { query: "cheese spread", ...geo(bengaluru) },
          output: { swap: "cheese spread replaces cooking cream", in_stock: true, eta_minutes: 11 },
        },
      ]);
      showToast("Photo matched · Kettle-only kit unlocked in Bengaluru 560034");
      return;
    }

    const diu = placeOf("diu");
    setPlace("diu", true);
    setCraveInput(MOMO_SHAKE_REEL);
    setSpotNote(null);
    setBundleCart();
    setScreen("streetcart");
    setActiveTab("streetcart");
    appendTraceBatch([...serviceCalls(diu).slice(0, 1), ...laneCalls(diu, "3 roommates: biryani, momos, cold shake")]);
    showToast(`3 roommates, 1 rider · ₹${getCartFees(3).savings} saved on the 400m lane`);
  };

  const startVoiceCapture = () => {
    const speechWindow = window as SpeechWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast("Voice input isn't available in this browser. Type your Hinglish craving instead.");
      searchInputRef.current?.focus();
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const firstResult = event.results[0];
      const transcript = firstResult?.[0]?.transcript;
      if (!transcript) return;
      setCraveInput(transcript);
      submitCraving(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      showToast("Couldn't hear that clearly. Type your craving below.");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  /** Reads words off a screenshot in the browser. Loaded only when a photo arrives. */
  const readPhotoText = async (dataUrl: string): Promise<string> => {
    const url = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js";
    const loaded = (await import(/* @vite-ignore */ url)) as { default?: unknown; createWorker?: unknown };
    const lib = (loaded.default ?? loaded) as {
      createWorker: (lang: string) => Promise<{ recognize: (image: string) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> }>;
    };
    const worker = await lib.createWorker("eng");
    try {
      const result = await worker.recognize(dataUrl);
      return result.data.text;
    } finally {
      void worker.terminate();
    }
  };

  const handlePhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Choose an image file to match a food photo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const nameWords = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_.]+/g, " ");
      setPhotoPreview(dataUrl);
      setPhotoName(file.name);
      setReadingPhoto(true);
      showToast("Photo added · reading any dish name or price on it…");
      const timeout = new Promise<string>((resolve) => window.setTimeout(() => resolve(""), 25000));
      Promise.race([readPhotoText(dataUrl).catch(() => ""), timeout]).then((text) => {
        setReadingPhoto(false);
        const signal = readCraving(`${text} ${nameWords}`);
        if (signal.dishes.length === 0 && !signal.city) {
          showToast("No dish name found on this photo. Type one word, like momos or buffet, then tap Match craving.");
          searchInputRef.current?.focus();
          return;
        }
        matchCraving(signal, locationId, "Photo");
      });
    };
    reader.readAsDataURL(file);
  };

  const submitCraving = (value = craveInput) => {
    const typed = value.trim();
    const query = typed || (photoName ? photoName.replace(/[-_.]/g, " ") : "");
    if (!query) {
      showToast("Paste a Reel, add a food photo, or type what you're craving.");
      return;
    }
    const signal = readCraving(query);
    const how = signal.source === "reel" ? "Reel" : signal.source === "shorts" ? "Shorts" : typed ? "Craving" : "Photo";
    if (signal.dishes.length > 0 || signal.city) {
      matchCraving(signal, locationId, how);
      return;
    }
    if (signal.source !== "text") {
      showToast(`Reading the ${how === "Shorts" ? "Short" : "post"}'s title and caption…`);
      fetch(`/api/link?url=${encodeURIComponent(typed)}`)
        .then(async (response) => {
          const info = (await response.json()) as { title?: string; text?: string; site?: string; error?: string };
          if (!response.ok) throw new Error(info.error ?? "unreadable");
          return info;
        })
        .then((info) => {
          const read = readCraving(`${info.title ?? ""} ${info.text ?? ""} ${query}`);
          if (read.dishes.length > 0 || read.city) matchCraving(read, locationId, how);
          else showToast(`"${(info.title ?? "This post").slice(0, 60)}" doesn't name a dish. Add one word, like momos or biryani.`);
        })
        .catch((problem: Error) =>
          showToast(`${problem.message === "unreadable" ? "Couldn't read that link" : problem.message}. Add a word from its caption, like momos or buffet.`),
        );
      return;
    }
    showToast(
      signal.source === "text"
        ? "No dish found in that. Try momos, biryani, shake, burger, haleem or buffet."
        : "This link's address doesn't name the dish. Add a word from its caption, like momos or buffet.",
    );
    searchInputRef.current?.focus();
  };

  const choosePath = (path: CravePath) => {
    setCravePath(path);
    if (path === "order") {
      appendTraceBatch([
        {
          endpoint: "food",
          tool: "search_menu",
          input: { query: selectedDish.name, restaurantIdOfAddedItem: slug(selectedDish.restaurant), ...geo(location) },
          output: { items: [{ menu_item_id: selectedDish.id, name: selectedDish.name, price: selectedDish.price }] },
        },
      ]);
    } else if (path === "make") {
      appendTraceBatch([
        instamartLive
          ? { endpoint: "im", tool: "search_products", input: { query: kit.title, ...geo(location) }, output: { kit: kit.title, items: kit.ingredients } }
          : { endpoint: "im", tool: "search_products", status: "gated", input: { query: kit.title, ...geo(location) }, output: { message: `Instamart doesn't deliver to ${location.pin} yet` } },
      ]);
    } else {
      setBooking(null);
      appendTraceBatch(dineoutCalls(location));
    }
  };

  const addSelectedPath = () => {
    if (cravePath === "dineout") {
      if (booking) {
        showToast(`Already booked · ${booking.time} · ${booking.id}`);
        return;
      }
      reserveTable();
      return;
    }
    if (cravePath === "make") {
      if (!instamartLive) {
        appendTraceBatch([
          {
            endpoint: "im",
            tool: "search_products",
            status: "gated",
            input: { query: kit.title, ...geo(location) },
            output: { message: `Instamart doesn't deliver to ${location.pin} yet` },
          },
        ]);
        return;
      }
      const kitDish: Dish = {
        ...selectedDish,
        id: `kit-${hostelSetup}`,
        name: kit.title,
        restaurant: "Instamart MCP · Meal kit",
        price: 159,
        tag: hostelSetup === "kettle" ? "Kettle-ready" : hostelSetup === "no-stove" ? "No-cook" : "Kitchen kit",
        emoji: "🍜",
        description: kit.method,
      };
      addToCart(kitDish, "im");
      return;
    }
    addToCart(selectedDish, "food");
  };

  const incrementCart = (dishId: string, delta: number) => {
    setCart((current) =>
      current
        .map((line) =>
          line.dish.id === dishId ? { ...line, quantity: line.quantity + delta } : line,
        )
        .filter((line) => line.quantity > 0),
    );
    setOrderPlaced(false);
  };

  const orderId = `SC-${location.pin}-0${42 + cartCount}`;
  const pickupRoute = [...cart]
    .sort((a, b) => Number(a.dish.category === "Sips") - Number(b.dish.category === "Sips"))
    .map((line) => line.dish.name);
  const coldLast = cart.some((line) => line.dish.category === "Sips");

  const placeUnifiedOrder = () => {
    if (cart.length === 0) return;
    const foodLines = cart.filter((line) => !line.dish.id.startsWith("kit-"));
    const kitLines = cart.filter((line) => line.dish.id.startsWith("kit-"));
    const calls: TraceCall[] = [];
    if (foodLines.length > 0) {
      calls.push({
        endpoint: "food",
        tool: "place_food_order",
        input: { addressId: `addr-${location.pin}`, paymentMethod: "UPI" },
        output: {
          orderId,
          shops: [...new Set(foodLines.map((line) => line.dish.restaurant.split(" · ")[0]))],
          pickup_order: pickupRoute.join(" → "),
          rider: cartShops.length > 1 ? "1 shared rider · 400m lane" : "1 rider",
          total_inr: cartTotal,
          savings_inr: fees.savings,
        },
      });
    }
    if (kitLines.length > 0) {
      calls.push({
        endpoint: "im",
        tool: "checkout",
        input: { addressId: `addr-${location.pin}`, paymentMethod: "UPI" },
        output: { orderId: `IM-${location.pin}-17`, items: kitLines.map((line) => line.dish.name), eta_minutes: 11 },
      });
    }
    appendTraceBatch(calls);
    setOrderPlaced(true);
  };

  /** Puts a read menu on screen: the meals you'd skip are flagged before you touch anything. */
  const loadMenu = (text: string, how: string): boolean => {
    const menu = parseMenu(text, nextMonday(new Date()));
    if (!menu) return false;
    const flagged = flagDisliked(menu);
    const found = computeRebate(menu, flagged, "per-meal", new Date());
    setMessMenu(menu);
    setSkippedMeals(flagged);
    setPolicy("per-meal");
    setRebateStage("draft");
    setMessSpent(0);
    setNow(Date.now());
    showToast(`${how} · ${menu.days.length} days read · ${flagged.length} meals flagged · ₹${found.amount} rebate`);
    return true;
  };

  const openMessOff = () => {
    setScreen("messoff");
    setActiveTab("home");
  };

  const readMenuImage = (source: string, label: string) => {
    setReadingMenu(true);
    showToast("Reading the mess menu…");
    const timeout = new Promise<string>((resolve) => window.setTimeout(() => resolve(""), 30000));
    Promise.race([readPhotoText(source).catch(() => ""), timeout]).then((text) => {
      setReadingMenu(false);
      if (loadMenu(text, label)) return;
      if (source === "/mess/sample-menu.png") {
        loadMenu(SAMPLE_MENU_TEXT, "Sample menu");
        return;
      }
      showToast("Couldn't find day-wise Lunch and Dinner rows on that photo. Try a straighter, closer shot.");
    });
  };

  const handleMenuPhoto = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) {
      if (file) showToast("Choose a photo or screenshot of the mess menu.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => readMenuImage(String(reader.result ?? ""), "Menu photo read");
    reader.readAsDataURL(file);
  };

  const toggleMeal = (key: string) => {
    setSkippedMeals((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
    setRebateStage("draft");
  };

  const copyRequest = () => {
    if (!messMenu || !rebate) return;
    const text = draftRequest(messMenu, rebate.claimable, rebate.amount);
    navigator.clipboard
      ?.writeText(text)
      .then(() => showToast("Rebate request copied · paste it into the hostel form or mail"))
      .catch(() => showToast("Copying isn't allowed here · select the request text instead"));
  };

  /** Once the rebate lands, look for food that fits inside it: no Swiggy discount needed. */
  const creditRebate = (place: Place = location, amount = rebate?.amount ?? 0) => {
    setRebateStage("credited");
    const calls: TraceCall[] = [
      {
        endpoint: "food",
        tool: "search_menu",
        input: { query: `meals under ₹${amount}`, ...geo(place) },
        output: {
          budget_inr: amount,
          funded_by: "mess rebate",
          swiggy_discount_inr: 0,
          items: dishesFor(place.id)
            .filter((dish) => dish.price <= amount)
            .slice(0, 4)
            .map((dish) => ({ menu_item_id: dish.id, name: dish.name, price: dish.price })),
        },
      },
    ];
    if (isDineoutLive(place.pin) && dineoutDeal.price <= amount) calls.push(...dineoutCalls(place));
    appendTraceBatch(calls);
    showToast(`₹${amount} rebate credited · picks that fit it are unlocked`);
  };

  const spendOnDish = (dish: Dish) => {
    addToCart(dish);
    setMessSpent((spent) => spent + dish.price);
  };

  const spendOnBuffet = () => {
    reserveTable();
    setMessSpent((spent) => spent + dineoutDeal.price);
  };

  const toggleLike = (dishId: string) => {
    setLikedIds((current) =>
      current.includes(dishId) ? current.filter((id) => id !== dishId) : [...current, dishId],
    );
  };

  return (
    <main className="demo-stage">
      <button
        className="inspector-launch"
        type="button"
        aria-expanded={inspectorOpen}
        onClick={() => setInspectorOpen((open) => !open)}
      >
        <Activity size={16} />
        <span>MCP Demo &amp; Scenarios</span>
        <span className={`launch-indicator ${inspectorOpen ? "is-open" : ""}`} />
      </button>

      <div className={`stage-layout ${inspectorOpen ? "with-inspector" : ""}`}>
        <section className="phone-shell" ref={phoneRef} aria-label="CraveLink mobile app">
          {screen === "splash" ? (
            <div className="splash-screen phone-scroll">
              <div className="splash-topline">
                <span className="tiny-brand"><UtensilsCrossed size={14} /> SWIGGY FOOD FOR THOUGHT 2.0</span>
                <div className="splash-dots" aria-label="Welcome screen 1 of 3">
                  <i className="active" /><i /><i />
                </div>
              </div>
              <div className="splash-heading">
                <span className="headline-spark"><Sparkles size={18} /></span>
                <h1>Cravings Made<br /><em>Instant</em></h1>
                <p>One craving. Two paths. Your campus, connected.</p>
              </div>
              <div className="metric-row" aria-label="CraveLink highlights">
                <div className="metric-card metric-peach"><span>Food MCP</span><strong>LIVE DEMO</strong><small>Nearby bites</small></div>
                <div className="metric-card metric-butter"><span>Diu / Blr / Hyd</span><strong>3 pins</strong><small>One tap apart</small></div>
                <div className="metric-card metric-pink"><span>StreetCart</span><strong>400m</strong><small>One lane · 3 shops</small></div>
              </div>
              <div className="splash-plate-wrap">
                <div className="splash-orbit orbit-one" />
                <div className="splash-orbit orbit-two" />
                <div className="splash-plate"><FoodImage dish={dishes[2]!} eager /></div>
                <div className="save-sticker"><span>Lane deal</span><strong>Save<br />₹99</strong><small>StreetCart</small></div>
                <div className="plate-caption"><span>Fresh from the lane</span><span>✦</span></div>
              </div>
              <div className="splash-bottom">
                <button className="round-back splash-back" type="button" aria-label="Go to home" onClick={() => { setScreen("home"); setActiveTab("home"); }}>
                  <ArrowLeft size={18} />
                </button>
                <button className="glossy-button splash-start" type="button" onClick={() => { setScreen("home"); setActiveTab("home"); }}>
                  Start CraveLink <ArrowRight size={17} />
                </button>
              </div>
              <div className="splash-home-indicator" />
            </div>
          ) : screen === "detail" ? (
            <div className="detail-screen">
              <div className="detail-scroll">
                <header className="detail-header">
                  <button className="icon-circle" type="button" aria-label="Back to matched food" onClick={() => { setScreen("home"); setActiveTab("crave"); }}><ArrowLeft size={18} /></button>
                  <h1>Crave Details</h1>
                  <button className="icon-circle" type="button" aria-label="Open MCP trace" onClick={() => setInspectorOpen((open) => !open)}><span className="more-dots">···</span></button>
                </header>
                <div className="detail-hero">
                  <FoodImage dish={selectedDish} eager />
                  <span className="floating-tag food-mcp-tag"><Sparkles size={12} /> {exactSpot ? "Exact Spot Match" : "Food MCP Match"}</span>
                  <span className="floating-tag eta-tag"><Clock3 size={12} /> {selectedDish.eta} · {selectedDish.distance}m</span>
                  <button className="hero-heart" aria-label={likedIds.includes(selectedDish.id) ? "Remove from favourites" : "Add to favourites"} type="button" onClick={() => toggleLike(selectedDish.id)}>
                    <Heart size={17} fill={likedIds.includes(selectedDish.id) ? "currentColor" : "none"} />
                  </button>
                </div>
                <section className="detail-body">
                  {spotNote && (
                    <div className="gate-card spot-note" role="status">
                      <span className="gate-lock"><MapPin size={13} /></span>
                      <div><strong>Spotted in {spotNote.area}</strong><p>Showing closest local matches in {location.city} instead.</p></div>
                      <button type="button" onClick={() => { const target = spotNote.city; setPlace(target, true); appendTraceBatch(serviceCalls(placeOf(target))); if (lastSignalRef.current) matchCraving(lastSignalRef.current, target, "Reel"); }}>Switch to {placeOf(spotNote.city).city} →</button>
                    </div>
                  )}
                  <div className="detail-title-row">
                    <div><span className="eyebrow">BEST MATCH · {selectedDish.match}% CRAVE FIT</span><h2>{selectedDish.name}</h2></div>
                    <strong className="detail-price">{money(selectedDish.price)}</strong>
                  </div>
                  <div className="detail-place"><MapPin size={15} /><span>{selectedDish.restaurant} · {selectedDish.distance}m from {location.landmark}</span></div>
                  <p className="detail-description">{selectedDish.description}</p>
                  <div className="stat-grid">
                    <div className="stat-card stat-butter"><span>Prep</span><strong>{selectedDish.eta}</strong></div>
                    <div className="stat-card stat-peach"><span>Protein</span><strong>{selectedDish.protein}g</strong></div>
                    <div className="stat-card stat-pink"><span>Lane</span><strong>{selectedDish.distance}m</strong></div>
                    <div className="stat-card stat-sky"><span>Match</span><strong>{selectedDish.match}%</strong></div>
                  </div>
                  <div className="path-block">
                    <div className="section-title-row"><div><span className="eyebrow">PICK YOUR PATH</span><h3>{dineoutLive ? "Order it or eat there?" : "Order it or make it?"}</h3></div><span className="dual-badge">2 ways</span></div>
                    <div className="path-switch" role="tablist" aria-label="Choose your craving path">
                      <button type="button" role="tab" aria-selected={cravePath === "order"} className={cravePath === "order" ? "selected" : ""} onClick={() => choosePath("order")}>
                        <span className="path-icon path-orange"><ShoppingBag size={16} /></span><span><strong>Order It</strong><small>via Food MCP</small></span>
                      </button>
                      {dineoutLive ? (
                        <button type="button" role="tab" aria-selected={cravePath === "dineout"} className={cravePath === "dineout" ? "selected" : ""} onClick={() => choosePath("dineout")}>
                          <span className="path-icon path-green"><UtensilsCrossed size={16} /></span><span><strong>Book Table</strong><small>₹299 Buffet · Dineout MCP</small></span>
                        </button>
                      ) : (
                        <button type="button" role="tab" aria-selected={cravePath === "make"} className={cravePath === "make" ? "selected" : ""} onClick={() => choosePath("make")}>
                          <span className="path-icon path-green"><CookingPot size={16} /></span><span><strong>Make It</strong><small>Instamart MCP</small></span>
                        </button>
                      )}
                    </div>
                  </div>
                  {cravePath === "dineout" && (
                    <div className="make-panel">
                      <div className="setup-label"><span>TONIGHT · TABLE FOR {dineoutDeal.guests}</span><span className="setup-live"><i /> Dineout live</span></div>
                      <div className="setup-switch" role="group" aria-label="Pick a time slot">
                        {dineoutDeal.slots.map((item) => (
                          <button key={item.id} type="button" aria-pressed={slotId === item.id} className={slotId === item.id ? "active" : ""} onClick={() => { setSlotId(item.id); setBooking(null); }}>
                            {item.time}
                          </button>
                        ))}
                      </div>
                      <div className="kit-preview">
                        <div className="kit-preview-icon"><UtensilsCrossed size={17} /></div>
                        <div className="kit-copy"><strong>{dineoutDeal.title}</strong><span>{dineoutDeal.restaurant} · {dineoutDeal.area} · {dineoutDeal.distance}m</span><p>Free table booking · pay {money(dineoutDeal.price)} a guest at the venue</p></div>
                        <strong className="kit-price">{money(dineoutDeal.price)}</strong>
                        <div className="kit-ingredients">{dineoutDeal.spread.map((item) => <span key={item}>{item}</span>)}</div>
                        <div className="kit-method">{booking ? <><CheckCircle2 size={13} /> Booked for {booking.time} · {booking.id}</> : <><Clock3 size={13} /> Tap Reserve to hold {slot.time}. Walk in and eat unlimited.</>}</div>
                      </div>
                    </div>
                  )}
                  {cravePath === "make" && (
                    <div className="make-panel">
                      {!instamartLive ? (
                        <div className="gate-card">
                          <span className="gate-lock">↗</span>
                          <div><strong>Instamart isn't live in pin {location.pin} yet</strong><p>Food MCP is active here. Switch to 560034 to demo the Instamart Kettle-Only path.</p></div>
                          <button type="button" onClick={() => setPlace("bengaluru")}>Switch to 560034</button>
                        </div>
                      ) : (
                        <>
                          <div className="setup-label"><span>HOSTEL SETUP</span><span className="setup-live"><i /> Instamart live</span></div>
                          <div className="setup-switch" role="group" aria-label="Hostel setup selector">
                            {hostelSetups.map((option) => (
                              <button key={option.id} type="button" aria-pressed={hostelSetup === option.id} className={hostelSetup === option.id ? "active" : ""} onClick={() => { setHostelSetup(option.id); appendTraceBatch([{ endpoint: "im", tool: "search_products", input: { query: getHostelKit(option.id).title, ...geo(location) }, output: { kit: getHostelKit(option.id).title, cookware: getHostelKit(option.id).cookware, items: getHostelKit(option.id).ingredients } }]); }}>
                                {option.label}
                              </button>
                            ))}
                          </div>
                          <div className="kit-preview">
                            <div className="kit-preview-icon"><CookingPot size={17} /></div>
                            <div className="kit-copy"><strong>{kit.title}</strong><span>{kit.cookware}</span><p>{kit.swap}</p></div>
                            <strong className="kit-price">₹159</strong>
                            <div className="kit-ingredients">{kit.ingredients.map((ingredient) => <span key={ingredient}>{ingredient}</span>)}</div>
                            <div className="kit-method"><Zap size={13} /> {kit.method}</div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  <div className="detail-footnote"><CheckCircle2 size={14} /> {cravePath === "order" ? "Open now · price shown in Indian Rupees" : cravePath === "dineout" ? "Booked through Dineout MCP · no payment needed now" : "A hostel setup-aware kit, ready to cook"}</div>
                </section>
              </div>
              <div className="detail-action-bar">
                <div className="action-price"><span>{cravePath === "make" ? "Meal kit" : cravePath === "dineout" ? "Buffet a guest" : "Your total"}</span><strong>{money(cravePath === "make" ? 159 : cravePath === "dineout" ? dineoutDeal.price : selectedDish.price)}</strong></div>
                <button className="glossy-button detail-add" type="button" disabled={cravePath === "make" && !instamartLive} onClick={addSelectedPath}>
                  {cravePath === "make" && !instamartLive
                    ? `Unavailable · ${location.pin}`
                    : cravePath === "dineout"
                      ? booking ? `Table booked · ${booking.time}` : `Reserve ${slot.time} · 1 tap`
                      : `Add to Cart · ${money(cravePath === "make" ? 159 : selectedDish.price)}`} {booking && cravePath === "dineout" ? <Check size={16} /> : <ArrowRight size={16} />}
                </button>
              </div>
            </div>
          ) : screen === "home" ? (
            <div className="home-screen">
              <div className="home-scroll phone-scroll">
                <header className="home-header">
                  <div className="home-top-row">
                    <div className="location-wrap">
                      <button className="location-pill" type="button" aria-expanded={locationMenuOpen} onClick={() => setLocationMenuOpen((open) => !open)}>
                        <span className="location-pin"><MapPin size={16} /></span>
                        <span className="location-copy"><small>DELIVERING TO</small><strong>{location.label} · {location.pin}</strong></span>
                        <ChevronDown size={15} className={locationMenuOpen ? "chevron-up" : ""} />
                      </button>
                      {locationMenuOpen && (
                        <div className="location-menu" role="menu" aria-label="Choose delivery location">
                          {locations.map((place) => (
                            <button role="menuitem" key={place.id} type="button" className={place.id === locationId ? "chosen" : ""} onClick={() => setPlace(place.id)}>
                              <span><strong>{place.label}</strong><small>{place.detail} · {place.pin}</small></span>
                              {place.id === locationId && <Check size={15} />}
                            </button>
                          ))}
                          <div className="location-menu-note"><span>Food MCP live in all 3 pins</span><span>Instamart live in 560034 · Dineout live in 500007</span></div>
                        </div>
                      )}
                    </div>
                    <div className="header-actions">
                      <button className="header-icon" type="button" aria-label="Notifications" onClick={() => showToast("You're all caught up on campus food updates.")}><Bell size={17} /><i /></button>
                      <button className="avatar-button" type="button" aria-label="Profile: campus explorer" onClick={() => showToast("Campus explorer · your CraveLink profile is ready.")}>C<span /></button>
                    </div>
                  </div>
                  <div className="home-greeting"><div><span className="eyebrow">CRAVE SOMETHING GOOD?</span><h1>Your cravings,<br /><em>connected.</em></h1></div><span className="greeting-spark"><Sparkles size={22} /></span></div>
                  <div className="crave-search-zone" onDragOver={(event) => event.preventDefault()} onPaste={(event) => { const pasted = [...event.clipboardData.files].find((file) => file.type.startsWith("image/")); if (pasted) { event.preventDefault(); handlePhoto(pasted); } }} onDrop={(event) => { event.preventDefault(); const dropped = event.dataTransfer.files[0]; const text = event.dataTransfer.getData("text/uri-list") || event.dataTransfer.getData("text/plain"); if (dropped) handlePhoto(dropped); else if (text) { setCraveInput(text); submitCraving(text); } }}>
                    <div className="search-box">
                      {photoPreview ? <div className="photo-chip"><img src={photoPreview} alt={`Uploaded food: ${photoName}`} /><span>Photo ready</span><button aria-label="Remove photo" type="button" onClick={() => { setPhotoPreview(""); setPhotoName(""); }}><X size={12} /></button></div> : <Search size={17} className="search-symbol" />}
                      <input
                        ref={searchInputRef}
                        aria-label="Paste a Reel URL or describe your craving"
                        placeholder="Paste Reel link, drop photo, or speak Hinglish..."
                        value={craveInput}
                        onChange={(event) => setCraveInput(event.target.value)}
                        onKeyDown={(event) => { if (event.key === "Enter") submitCraving(); }}
                      />
                      <button type="button" className="filter-trigger" aria-label="Open craving filters" aria-expanded={filterOpen} onClick={() => setFilterOpen((open) => !open)}><SlidersHorizontal size={17} /></button>
                    </div>
                    {filterOpen && (
                      <div className="filter-panel">
                        <div><strong>Craving filters</strong><button type="button" aria-label="Close craving filters" onClick={() => setFilterOpen(false)}><X size={14} /></button></div>
                        <button type="button" aria-pressed={filter === "none"} onClick={() => { setFilter("none"); setFilterOpen(false); showToast("Showing everything open now"); }}>Open now <span>{filter === "none" ? "✓" : ""}</span></button>
                        <button type="button" aria-pressed={filter === "under200"} onClick={() => { setFilter("under200"); setFilterOpen(false); showToast("Showing dishes under ₹200"); }}>Under ₹200 <span>{filter === "under200" ? "✓" : ""}</span></button>
                        <button type="button" aria-pressed={filter === "protein"} onClick={() => { setFilter("protein"); setFilterOpen(false); showToast("Showing 20g+ protein picks"); }}>High protein <span>{filter === "protein" ? "✓" : ""}</span></button>
                      </div>
                    )}
                    <div className="quick-actions">
                      <button type="button" onClick={async () => { const pasted = await navigator.clipboard?.readText?.().catch(() => "") ?? ""; const link = /https?:\/\//.test(pasted) ? pasted.trim() : MOMO_SHAKE_REEL; setCraveInput(link); showToast(link === MOMO_SHAKE_REEL ? "Sample Reel pasted · tap Match craving" : "Reel link pasted from your clipboard · tap Match craving"); }}><Link2 size={13} /> Reel Link</button>
                      <button type="button" onClick={() => photoInputRef.current?.click()}><ImagePlus size={14} /> {readingPhoto ? "Reading…" : "Upload Photo"}</button>
                      <button type="button" className={listening ? "voice-live" : ""} onClick={listening ? () => recognitionRef.current?.stop() : startVoiceCapture}><Mic size={14} /> {listening ? "Listening…" : "Voice"}</button>
                      <button type="button" className="streetcart-chip" onClick={openStreetCart}><Navigation size={13} /> StreetCart 400m</button>
                    </div>
                    <input ref={photoInputRef} className="visually-hidden" type="file" accept="image/*" aria-label="Upload a food photo" onChange={(event) => { handlePhoto(event.target.files?.[0]); event.target.value = ""; }} />
                    <div className="reel-examples"><span>Try a craving</span><button type="button" onClick={() => { setCraveInput("bhai spicy momos aur thanda chocolate shake chahiye"); submitCraving("bhai spicy momos aur thanda chocolate shake chahiye"); }}>“Bhai, spicy momos…”</button><button type="button" onClick={() => { setCraveInput(HYD_BUFFET_REEL); submitCraving(HYD_BUFFET_REEL); }}>Hyd ₹299 Buffet Reel ↗</button><button type="button" onClick={() => { setCraveInput(MOMO_SHAKE_REEL); submitCraving(MOMO_SHAKE_REEL); }}>Momos + shake Reel ↗</button></div>
                    <button className="match-craving-button" type="button" onClick={() => submitCraving()}><Sparkles size={14} /> Match craving <ArrowRight size={14} /></button>
                  </div>
                </header>

                <section className="categories-section">
                  <div className="section-title-row category-heading"><div><span className="eyebrow">MADE FOR YOUR MOOD</span><h2>Pick your craving</h2></div><span className="live-dot-label"><i /> 400m live</span></div>
                  <div className="category-row">
                    {categories.map((item) => (
                      <button type="button" key={item.label} className={`category-item ${category === item.label ? "active" : ""}`} onClick={() => setCategory(item.label)}>
                        <span className="category-ring"><img src={item.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /><span>{item.emoji}</span></span>
                        <small>{item.label === "All" ? "Crave Reel" : item.label === "Rice bowls" ? "Biryani" : item.label === "Sips" ? "Shakes" : item.label === "Quick bites" ? "Kettle Kit" : "Momos"}</small>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="streetcart-promo">
                  <div className="promo-icon"><Users size={18} /></div>
                  <div className="promo-copy"><span>ROOMMATE MODE · ONE CAMPUS LANE</span><strong>Three cravings. One rider.</strong><small>Cold shake picked up last · save ₹99</small></div>
                  <button type="button" aria-label="Open the roommate StreetCart" onClick={openStreetCart}><ArrowRight size={17} /></button>
                </section>

                <section className="streetcart-promo">
                  <div className="promo-icon"><Receipt size={18} /></div>
                  <div className="promo-copy"><span>MESSOFF · HOSTEL MESS REBATE</span><strong>Bad mess night? Get the money back.</strong><small>Snap the menu · skip before cutoff · spend the rebate</small></div>
                  <button type="button" aria-label="Open MessOff" onClick={openMessOff}><ArrowRight size={17} /></button>
                </section>

                <section className="matched-section">
                  <div className="section-title-row matched-heading"><div><span className="eyebrow">FRESH ON YOUR LANE</span><h2>Matched For You</h2></div><button className="text-action" type="button" onClick={openStreetCart}>StreetCart View <ArrowRight size={13} /></button></div>
                  <div className="food-grid">
                    {filteredDishes.map((dish) => (
                      <article className="food-card" key={dish.id}>
                        <div className="food-card-media" onClick={() => { setSelectedDish(dish); setScreen("detail"); setActiveTab("crave"); }}>
                          <FoodImage dish={dish} />
                          <span className="food-tag">{dish.tag}</span>
                          <button className={`favorite-button ${likedIds.includes(dish.id) ? "liked" : ""}`} type="button" aria-label={likedIds.includes(dish.id) ? `Remove ${dish.name} from favourites` : `Add ${dish.name} to favourites`} onClick={(event) => { event.stopPropagation(); toggleLike(dish.id); }}><Heart size={15} fill={likedIds.includes(dish.id) ? "currentColor" : "none"} /></button>
                        </div>
                        <button className="food-card-info" type="button" onClick={() => { setSelectedDish(dish); setScreen("detail"); setActiveTab("crave"); }}>
                          <span className="food-card-name">{dish.name}</span>
                          <span className="food-card-meta">{dish.restaurant} <i /> {dish.eta}</span>
                        </button>
                        <div className="food-card-bottom"><strong>{money(dish.price)}</strong><button type="button" className="quick-add" aria-label={`Add ${dish.name} to cart`} onClick={() => addToCart(dish)}><Plus size={17} /></button></div>
                      </article>
                    ))}
                  </div>
                </section>
                <div className="home-footer-note"><span>✦</span> Made for campus cravings · Prototype demo</div>
              </div>

              {screen === "home" && (
                <nav className="bottom-nav" aria-label="Main navigation">
                  <button type="button" className={activeTab === "home" ? "active" : ""} aria-current={activeTab === "home" ? "page" : undefined} onClick={() => { setScreen("home"); setActiveTab("home"); }}><span><Zap size={17} /></span><small>Home</small></button>
                  <button type="button" className={activeTab === "crave" ? "active" : ""} aria-current={activeTab === "crave" ? "page" : undefined} onClick={() => { setScreen("home"); setActiveTab("crave"); }}><span><CirclePlay size={17} /></span><small>CraveLink</small></button>
                  <button className="nav-bag" type="button" aria-label={`Open unified cart, ${cartCount} items`} onClick={() => setCartOpen(true)}><span className="bag-orbit"><ShoppingBag size={21} /><i>{cartCount}</i></span></button>
                  <button type="button" className={activeTab === "streetcart" ? "active" : ""} aria-current={activeTab === "streetcart" ? "page" : undefined} onClick={openStreetCart}><span><Navigation size={17} /></span><small>StreetCart</small></button>
                  <button type="button" className={activeTab === "trace" ? "active" : ""} aria-current={activeTab === "trace" ? "page" : undefined} onClick={() => { setActiveTab("trace"); setInspectorOpen((open) => !open); }}><span><Activity size={17} /></span><small>MCP Trace</small></button>
                </nav>
              )}
            </div>
          ) : null}

          {screen === "streetcart" && (
            <div className="streetcart-screen">
              <div className="streetcart-scroll phone-scroll">
                <header className="streetcart-header">
                  <button className="icon-circle" type="button" aria-label="Back to CraveLink home" onClick={() => { setScreen("home"); setActiveTab("home"); }}><ArrowLeft size={18} /></button>
                  <div><span className="eyebrow">3 SHOPS · ONE CAMPUS LANE</span><h1>StreetCart</h1></div>
                  <button className="icon-circle" type="button" aria-label="Open unified cart" onClick={() => setCartOpen(true)}><ShoppingBag size={17} /><i className="mini-count">{cartCount}</i></button>
                </header>
                <div className="streetcart-map-card">
                  <div className="map-topline"><span><Navigation size={13} /> 400m food lane</span><span className="map-open"><i /> 3 shops open</span></div>
                  <div className="lane-map">
                    <div className="lane-line" />
                    <div className="lane-stop stop-one"><span>1</span><strong>Royal<br />Biryani</strong><small>0m</small></div>
                    <div className="lane-stop stop-two"><span>2</span><strong>Tibet Momo<br />Corner</strong><small>+120m</small></div>
                    <div className="lane-stop stop-three"><span>3</span><strong>Chill Shake<br />Bar</strong><small>+90m</small></div>
                    <div className="lane-campus"><MapPin size={15} /><span>Campus Gate</span></div>
                  </div>
                  <div className="map-foot"><span>Delivery to {location.label}</span><button type="button" onClick={() => setLocationMenuOpen((open) => !open)}>Change pin <ArrowRight size={12} /></button></div>
                  {locationMenuOpen && <div className="streetcart-location-choices">{locations.map((place) => <button key={place.id} type="button" onClick={() => setPlace(place.id)}>{place.label} · {place.pin}</button>)}</div>}
                </div>
                <div className="section-title-row streetcart-title"><div><span className="eyebrow">PREP-SYNCED · COLD LAST</span><h2>One route, fresher food</h2></div><span className="route-badge"><ArrowDownRight size={13} /> 400m</span></div>
                <div className="route-timeline">
                  <div className="timeline-line" />
                  <div className="route-stop"><span className="timeline-number hot">1</span><div className="route-copy"><div><strong>Royal Biryani</strong><small>Stop 1 · 0m</small></div><b>14m prep</b><p>Start the hot biryani first while the lane route begins.</p></div></div>
                  <div className="route-stop"><span className="timeline-number warm">2</span><div className="route-copy"><div><strong>Tibet Momo Corner</strong><small>Stop 2 · +120m detour</small></div><b>12m prep</b><p>Pick up steaming momos just as the first order is ready.</p></div></div>
                  <div className="route-stop cold-stop"><span className="timeline-number cold">3</span><div className="route-copy"><div><strong>Chill Shake Bar</strong><small>Stop 3 · +90m</small></div><b>3m prep · LAST</b><p>Oreo shake is blended at the final stop so the ice doesn't melt.</p></div></div>
                </div>
                <div className="fee-ledger">
                  <div className="ledger-head"><span className="eyebrow">THE FEE LEDGER</span><strong>One lane. One rider.</strong></div>
                  <div className="ledger-comparison"><div className="ledger-option separate"><span>3 separate orders</span><strong>₹498 <i>+ ₹135 fees</i></strong><b>₹633 total</b></div><div className="ledger-arrow"><ArrowRight size={18} /></div><div className="ledger-option unified"><span>1 unified StreetCart</span><strong>₹498 <i>+ ₹36 lane fee</i></strong><b>₹534 total</b></div></div>
                  <div className="saving-ribbon"><Sparkles size={14} /> You save <strong>₹99</strong> · and one delivery trip</div>
                </div>
                <section className="streetcart-order-list">
                  <div className="section-title-row"><div><span className="eyebrow">YOUR ROOMMATE BUNDLE</span><h2>Three stops, one bag</h2></div><button className="text-action" type="button" onClick={() => setCartOpen(true)}>Edit cart <ArrowRight size={13} /></button></div>
                  {streetCartBundle.map((dish, index) => <div className="bundle-row" key={dish.id}><span className={`bundle-number number-${index + 1}`}>{index + 1}</span><FoodImage dish={dish} /><div className="bundle-copy"><strong>{dish.name}</strong><small>{dish.restaurant}</small></div><strong className="bundle-price">{money(dish.price)}</strong></div>)}
                </section>
                <button className="glossy-button streetcart-checkout" type="button" onClick={() => setCartOpen(true)}>Open unified cart · {money(cartTotal)} <ArrowRight size={16} /></button>
              </div>
              <nav className="bottom-nav" aria-label="Main navigation">
                <button type="button" onClick={() => { setScreen("home"); setActiveTab("home"); }}><span><Zap size={17} /></span><small>Home</small></button>
                <button type="button" onClick={() => { setScreen("home"); setActiveTab("crave"); }}><span><CirclePlay size={17} /></span><small>CraveLink</small></button>
                <button className="nav-bag" type="button" aria-label={`Open unified cart, ${cartCount} items`} onClick={() => setCartOpen(true)}><span className="bag-orbit"><ShoppingBag size={21} /><i>{cartCount}</i></span></button>
                <button type="button" className="active" aria-current="page" onClick={openStreetCart}><span><Navigation size={17} /></span><small>StreetCart</small></button>
                <button type="button" onClick={() => { setActiveTab("trace"); setInspectorOpen((open) => !open); }}><span><Activity size={17} /></span><small>MCP Trace</small></button>
              </nav>
            </div>
          )}
          {screen === "messoff" && (
            <div className="streetcart-screen">
              <div className="streetcart-scroll phone-scroll">
                <header className="streetcart-header">
                  <button className="icon-circle" type="button" aria-label="Back to CraveLink home" onClick={() => { setScreen("home"); setActiveTab("home"); }}><ArrowLeft size={18} /></button>
                  <div><span className="eyebrow">MENU · CUTOFF · REBATE · REORDER</span><h1>MessOff</h1></div>
                  <button className="icon-circle" type="button" aria-label="Open unified cart" onClick={() => setCartOpen(true)}><ShoppingBag size={17} /><i className="mini-count">{cartCount}</i></button>
                </header>

                <div className="streetcart-map-card">
                  <div className="map-topline"><span><Camera size={13} /> Snap this week's mess menu</span><span className="map-open"><i /> {messMenu ? `${messMenu.days.length} days read` : "Not read yet"}</span></div>
                  <p className="detail-description">Mess is prepaid, so ordering in on a bad-menu night feels like paying twice. Skip those meals before the cutoff and spend the rebate instead.</p>
                  <div className="quick-actions">
                    <button type="button" onClick={() => menuInputRef.current?.click()}><ImagePlus size={14} /> {readingMenu ? "Reading…" : "Upload menu photo"}</button>
                    <button type="button" className="streetcart-chip" onClick={() => readMenuImage("/mess/sample-menu.png", "Sample menu photo read")}><Sparkles size={13} /> Use sample menu</button>
                  </div>
                  <input ref={menuInputRef} className="visually-hidden" type="file" accept="image/*" aria-label="Upload a mess menu photo" onChange={(event) => { handleMenuPhoto(event.target.files?.[0]); event.target.value = ""; }} />
                </div>

                {messMenu && rebate && (
                  <>
                    <div className="streetcart-title">
                      <div className="stat-grid">
                        <div className="stat-card stat-peach"><span>Skipping</span><strong>{skippedMeals.length} meals</strong></div>
                        <div className="stat-card stat-butter"><span>Rebate</span><strong>{money(rebate.amount)}</strong></div>
                        <div className="stat-card stat-pink"><span>Cutoff in</span><strong>{countdown(rebate.nextCutoff, new Date(now))}</strong></div>
                        <div className="stat-card stat-sky"><span>Per meal</span><strong>{money(messMenu.rate)}</strong></div>
                      </div>
                      <div className="setup-label"><span>HOSTEL REBATE RULE</span><span className="setup-live"><i /> cutoff {messMenu.cutoffHour % 12 || 12} {messMenu.cutoffHour >= 12 ? "PM" : "AM"}, day before</span></div>
                      <div className="setup-switch" role="group" aria-label="Hostel rebate rule">
                        {rebatePolicies.map((option) => (
                          <button key={option.id} type="button" aria-pressed={policy === option.id} className={policy === option.id ? "active" : ""} onClick={() => { setPolicy(option.id); setRebateStage("draft"); }}>{option.label}</button>
                        ))}
                      </div>
                      <div className="detail-footnote"><CheckCircle2 size={14} /> {rebate.note}</div>
                    </div>

                    <div className="section-title-row streetcart-title"><div><span className="eyebrow">WEEK OF {shortDate(messMenu.days[0]!.date).toUpperCase()}</span><h2>Tap a meal to skip it</h2></div><span className="route-badge"><Clock3 size={13} /> {skippedMeals.length}</span></div>
                    <div className="route-timeline">
                      <div className="timeline-line" />
                      {messMenu.days.map((day, index) => {
                        const slots = mealSlots(messMenu).filter((slot) => slot.dayIndex === index);
                        const skippedHere = slots.filter((slot) => skippedMeals.includes(slot.key));
                        const paid = slots.filter((slot) => rebate.claimable.some((item) => item.key === slot.key));
                        return (
                          <div className={`route-stop ${skippedHere.length === 0 ? "cold-stop" : ""}`} key={day.day}>
                            <span className={`timeline-number ${skippedHere.length === 0 ? "cold" : paid.length > 0 ? "hot" : "warm"}`}>{day.day.slice(0, 1)}</span>
                            <div className="route-copy">
                              <div><strong>{shortDate(day.date)}</strong><small>cutoff {shortDate(slots[0]!.cutoff)}</small></div>
                              <b>{skippedHere.length === 0 ? "Eating in mess" : paid.length > 0 ? `Skip ${skippedHere.map((slot) => slot.meal.toLowerCase()).join(" + ")} · ${money(paid.length * messMenu.rate)} back` : "Skipped · not rebated under this rule"}</b>
                              <p>
                                {slots.map((slot, slotIndex) => (
                                  <span key={slot.key}>
                                    {slotIndex > 0 && " · "}
                                    <button type="button" aria-pressed={skippedMeals.includes(slot.key)} aria-label={`${skippedMeals.includes(slot.key) ? "Eat" : "Skip"} ${slot.meal} on ${shortDate(slot.date)}: ${slot.dish}`} onClick={() => toggleMeal(slot.key)}>
                                      {skippedMeals.includes(slot.key) ? <s>{slot.meal}: {slot.dish}</s> : <>{slot.meal}: {slot.dish}</>}
                                    </button>
                                  </span>
                                ))}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="fee-ledger">
                      <div className="ledger-head"><span className="eyebrow">AUTO-DRAFTED REBATE REQUEST</span><strong>{rebateStage === "draft" ? "Ready to send" : rebateStage === "sent" ? "Sent · waiting for credit" : "Credited"}</strong></div>
                      {rebate.claimable.length > 0 ? (
                        <p className="detail-description">{draftRequest(messMenu, rebate.claimable, rebate.amount).split("\n").map((line, index) => <span key={index}>{line}<br /></span>)}</p>
                      ) : (
                        <p className="detail-description">Nothing to claim yet. Tap the meals you'll skip{policy === "per-meal" ? "" : ", or switch the rule if your hostel pays back single meals"}.</p>
                      )}
                      <div className="quick-actions">
                        <button type="button" disabled={rebate.claimable.length === 0} onClick={copyRequest}><Copy size={13} /> Copy request</button>
                        <button type="button" disabled={rebate.claimable.length === 0 || rebateStage !== "draft"} onClick={() => { setRebateStage("sent"); showToast(`Marked as sent · ${money(rebate.amount)} pending with the mess office`); }}><Check size={13} /> Mark as sent</button>
                        <button type="button" className="streetcart-chip" disabled={rebateStage !== "sent"} onClick={() => creditRebate()}><Wallet size={13} /> Mark credited</button>
                      </div>
                      <div className="saving-ribbon"><Wallet size={14} /> {rebateStage === "credited" ? <>Reclaimed <strong>{money(rebate.amount)}</strong> · {money(messLeft)} left to spend</> : <>Drafted <Check size={11} /> {rebateStage !== "draft" ? "Sent" : "send it"} → credit <strong>{money(rebate.amount)}</strong></>}</div>
                    </div>

                    {rebateStage === "credited" && (
                      <section className="streetcart-order-list">
                        <div className="section-title-row"><div><span className="eyebrow">PAID BY YOUR REBATE · ₹0 SWIGGY DISCOUNT</span><h2>Eat well with {money(messLeft)}</h2></div></div>
                        {dineoutLive && dineoutDeal.price <= messLeft + (booking ? dineoutDeal.price : 0) && (
                          <div className="kit-preview">
                            <div className="kit-preview-icon"><UtensilsCrossed size={17} /></div>
                            <div className="kit-copy"><strong>{dineoutDeal.title}</strong><span>{dineoutDeal.restaurant} · {dineoutDeal.area} · Dineout MCP</span><p>{booking ? `Booked for ${booking.time} · ${booking.id}` : `Fits your ${money(rebate.amount)} rebate exactly · ${slot.time} tonight`}</p></div>
                            <strong className="kit-price">{money(dineoutDeal.price)}</strong>
                            <div className="kit-method">{booking ? <><CheckCircle2 size={13} /> Paid for by skipped mess meals</> : <button className="text-action" type="button" onClick={spendOnBuffet}>Book table · {slot.time} <ArrowRight size={12} /></button>}</div>
                          </div>
                        )}
                        {messPicks.map((dish, index) => (
                          <div className="bundle-row" key={dish.id}>
                            <span className={`bundle-number number-${(index % 3) + 1}`}>{index + 1}</span>
                            <FoodImage dish={dish} />
                            <div className="bundle-copy"><strong>{dish.name}</strong><small>{dish.restaurant} · Food MCP</small></div>
                            <button type="button" className="quick-add" aria-label={`Add ${dish.name} to cart, paid from rebate`} onClick={() => spendOnDish(dish)}><Plus size={17} /></button>
                          </div>
                        ))}
                        {messPicks.length === 0 && !(dineoutLive && !booking && dineoutDeal.price <= messLeft) && <p className="detail-description">Your rebate is fully spent. Nice.</p>}
                      </section>
                    )}
                  </>
                )}
              </div>
              <nav className="bottom-nav" aria-label="Main navigation">
                <button type="button" onClick={() => { setScreen("home"); setActiveTab("home"); }}><span><Zap size={17} /></span><small>Home</small></button>
                <button type="button" onClick={() => { setScreen("home"); setActiveTab("crave"); }}><span><CirclePlay size={17} /></span><small>CraveLink</small></button>
                <button className="nav-bag" type="button" aria-label={`Open unified cart, ${cartCount} items`} onClick={() => setCartOpen(true)}><span className="bag-orbit"><ShoppingBag size={21} /><i>{cartCount}</i></span></button>
                <button type="button" onClick={openStreetCart}><span><Navigation size={17} /></span><small>StreetCart</small></button>
                <button type="button" onClick={() => { setActiveTab("trace"); setInspectorOpen((open) => !open); }}><span><Activity size={17} /></span><small>MCP Trace</small></button>
              </nav>
            </div>
          )}
        </section>

        <aside className={`inspector-panel ${inspectorOpen ? "visible" : ""}`} aria-label="MCP demo and scenarios" aria-hidden={!inspectorOpen}>
          <div className="inspector-header"><div><span className="eyebrow">WALKTHROUGH MODE</span><h2><Activity size={17} /> MCP Demo &amp; Scenarios</h2></div><button type="button" aria-label="Close MCP inspector" onClick={() => setInspectorOpen(false)}><X size={18} /></button></div>
          <div className="simulated-badge"><span><i /> {mcpLive ? "Live Swiggy MCP bridge" : "Interactive demo bridge"}</span><small>{mcpLive ? "Search calls answered by Swiggy · carts stay local" : "Sandbox · add a Swiggy MCP token to go live"}</small></div>
          <div className="scenario-section"><div className="inspector-section-title"><span>ONE-CLICK SCENARIOS</span><span>5</span></div>
            <button type="button" className="scenario-card" onClick={() => runScenario(1)}><span className="scenario-number orange">01</span><span><strong>1. Reel → Diu 362520</strong><small>Hyderabad buffet Reel · Food live · Instamart gated</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(2)}><span className="scenario-number sage">02</span><span><strong>2. Photo/Kettle → Bengaluru 560034</strong><small>Food + Instamart live · kettle-only kit</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(3)}><span className="scenario-number pink">03</span><span><strong>3. 3-Roommate StreetCart 400m</strong><small>Prep-synced · cold shake LAST · ₹99 saved</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(4)}><span className="scenario-number orange"><Zap size={14} /></span><span><strong>Hyderabad Dineout Buffet</strong><small>500007 · exact spot · ₹299 table in 1 tap</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(5)}><span className="scenario-number sage"><Receipt size={14} /></span><span><strong>MessOff → ₹300 rebate → Buffet</strong><small>Menu photo · cutoff timer · rebate pays for Dineout</small></span><ArrowRight size={15} /></button>
          </div>
          <div className="trace-section"><div className="trace-title-row"><div className="inspector-section-title"><span>LIVE JSON-RPC MCP LOG</span><span className="trace-count">{traces.length}</span></div><span className="trace-live"><i /> LIVE</span></div>
            <div className="trace-endpoints"><span><i className="food-endpoint-dot" /> mcp.swiggy.com/food</span><span><i className="im-endpoint-dot" /> mcp.swiggy.com/im</span><span><i className="dineout-endpoint-dot" /> mcp.swiggy.com/dineout</span></div>
            <div className="trace-list" aria-label="Live MCP JSON-RPC log">
              {traces.length === 0 ? <div className="trace-empty"><Activity size={22} /><strong>Waiting for a scenario</strong><span>Run a demo above or use the app to create live trace entries.</span></div> : traces.map((trace) => (
                <details className={`trace-entry ${trace.status === "gated" ? "trace-gated" : ""}`} key={trace.id} open={traces[0]?.id === trace.id}>
                  <summary><span className="trace-method">tools/call</span><strong>{trace.tool}</strong><span className={`trace-status ${trace.status}`}>{trace.status === "gated" ? "GATED" : "200 OK"}</span></summary>
                  <div className="trace-detail"><span className="trace-endpoint-name">{trace.endpoint}</span><span className="trace-latency">{trace.latency} ms · {trace.time}</span><pre>{rpcText(trace)}</pre></div>
                </details>
              ))}
            </div>
          </div>
          <div className="inspector-footnote"><span>✦</span> Prototype only · tool names follow Swiggy's MCP reference; Food, Instamart and Dineout answers are simulated locally.</div>
        </aside>
      </div>

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent side="bottom" className="cart-sheet-content">
          <SheetHeader className="cart-sheet-header">
            <span className="eyebrow">ONE CART · {cartShops.length === 1 ? "ONE SHOP" : `${cartShops.length || "NO"} SHOPS`} · ONE RIDER</span>
            <SheetTitle>{orderPlaced ? "Your rider is on the way" : cartShops.length > 1 ? "Unified StreetCart" : "Your cart"}</SheetTitle>
            <SheetDescription>{orderPlaced ? (coldLast ? "Rider dispatched · your hot and cold picks are on one coordinated route." : "Rider dispatched · your order is on its way.") : `Delivering to ${location.label} · ${location.pin}`}</SheetDescription>
          </SheetHeader>
          {orderPlaced ? (
            <div className="dispatch-confirmation"><div className="dispatch-icon"><CheckCircle2 size={29} /></div><span className="dispatch-kicker">ORDER {orderId}</span><h3>Rider Dispatched</h3><p>Pickup order: {pickupRoute.join(" → ")}{coldLast ? ". The cold one is picked up last." : "."}</p><div className="dispatch-route"><span><Check size={13} /> Order confirmed</span><span><Navigation size={13} /> {cartShops.length > 1 ? `${cartShops.length} shops · 400m lane route active` : "Direct route active"}</span><span><Clock3 size={13} /> Estimated handoff · {cartShops.length > 1 ? 18 : 14} min</span></div><strong className="dispatch-total">Total paid in demo · {money(cartTotal)}</strong></div>
          ) : cart.length === 0 ? (
            <div className="cart-empty"><span><ShoppingBag size={26} /></span><h3>Your bag is taking a breather</h3><p>Add a craving or load the 3-roommate lane bundle to get started.</p><button className="glossy-button" type="button" onClick={() => { setBundleCart(); }}>Add 3-roommate bundle <ArrowRight size={15} /></button></div>
          ) : (
            <div className="cart-sheet-body">
              <div className="cart-items-list">
                {cart.map((line) => <div className="cart-line" key={line.dish.id}><FoodImage dish={line.dish} /><div className="cart-line-copy"><strong>{line.dish.name}</strong><small>{line.dish.restaurant}</small><b>{money(line.dish.price * line.quantity)}</b></div><div className="quantity-control"><button type="button" aria-label={`Decrease ${line.dish.name} quantity`} onClick={() => incrementCart(line.dish.id, -1)}><Minus size={13} /></button><strong>{line.quantity}</strong><button type="button" aria-label={`Increase ${line.dish.name} quantity`} onClick={() => incrementCart(line.dish.id, 1)}><Plus size={13} /></button></div></div>)}
              </div>
              <div className="cart-ledger-mini"><div><span>Items subtotal</span><strong>{money(cartSubtotal)}</strong></div><div><span>{cartShops.length > 1 ? "StreetCart lane fee" : "Delivery fee"}</span><strong>{money(fees.laneFee)}</strong></div>{cartShops.length > 1 && <div className="cart-saved-line"><span>{cartShops.length} separate delivery fees</span><strong>{money(fees.separateFees)} → save {money(fees.savings)}</strong></div>}<div className="cart-total-line"><span>{cartShops.length > 1 ? "Unified order total" : "Order total"}</span><strong>{money(cartTotal)}</strong></div></div>
              {coldLast && <div className="cold-last-note"><span>❄</span><span><strong>Cold last, always</strong><small>{pickupRoute[pickupRoute.length - 1]} is the final pickup on the route.</small></span></div>}
              <button className="glossy-button checkout-button" type="button" onClick={placeUnifiedOrder}>{cartShops.length > 1 ? "Place Unified Order" : "Place Order"} <ArrowRight size={16} /> <strong>{money(cartTotal)}</strong></button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {toastMessage && <div className="toast-message" role="status"><CheckCircle2 size={15} /><span>{toastMessage}</span><button type="button" aria-label="Dismiss message" onClick={() => setToastMessage("")}><X size={13} /></button></div>}
    </main>
  );
}