"use client";

/* The Lovable design. Date.now() runs only inside event handlers and effects, never while rendering,
   and the copy uses plain apostrophes, so these two rules are off for this file only. */
/* eslint-disable react-hooks/purity, react/no-unescaped-entities */
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CirclePlay,
  Clock3,
  CookingPot,
  Copy,
  ImagePlus,
  LayoutGrid,
  Link2,
  MapPin,
  Mic,
  Minus,
  Monitor,
  Moon,
  Navigation,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Sun,
  Trash2,
  UtensilsCrossed,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { isDineoutLive, isInstamartLive, type HostelSetup, type LocationPin } from "@/lib/lovable/cravelink-rules";
import { readCraving, type CraveSignal, type DishKey } from "@/lib/lovable/crave-parse";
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
  CATEGORIES,
  dishesIn,
  kitFor,
  menuOf,
  restaurantOf,
  restaurantsIn,
  type Category,
  type CityId,
  type Dish,
  type Temp,
} from "@/lib/lovable/catalog";
import { LANE_FEE, LANE_SPAN, SHOP_FEE, planCart, type PlanLine } from "@/lib/lovable/streetcart";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./sheet";

type Screen = "home" | "crave" | "browse" | "detail" | "streetcart" | "dine";
type CravePath = "order" | "make" | "dineout";
type Endpoint = "food" | "im" | "dineout";
type BrowseMode = "dish" | "restaurant";
type DineTab = "dineout" | "mess";

/** One thing in the bag: a dish from a shop, or an Instamart kit. */
type CartItem = PlanLine & { image: string; emoji: string; kind: "food" | "kit" };
type CartLine = CartItem;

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

type CraveResult = {
  signal: CraveSignal;
  how: string;
  picks: Dish[];
  exact: boolean;
  elsewhere: { area: string; city: CityId } | null;
};

type PlacedOrder = { id: string; pickup: string[]; coldLast: boolean; total: number; credit: number; shops: number; streetCart: boolean };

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

/** The table-booking side of the Hyderabad demo, shaped like Dineout MCP's slot and deal fields. */
const dineoutDeal = {
  restaurantId: "spice-junction",
  dishId: "hyd-buffet-299",
  itemId: "spice-junction-habsiguda-buffet299",
  restaurant: "Spice Junction",
  area: "Habsiguda X Roads",
  distance: 350,
  title: "₹299 Unlimited Buffet",
  price: 299,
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

const hostelSetups: { id: HostelSetup; label: string }[] = [
  { id: "no-stove", label: "No Stove" },
  { id: "kettle", label: "Kettle Only" },
  { id: "full-kitchen", label: "Full Kitchen" },
];

const endpointUrl: Record<Endpoint, string> = {
  food: "mcp.swiggy.com/food",
  im: "mcp.swiggy.com/im",
  dineout: "mcp.swiggy.com/dineout",
};

const TEMP_LABEL: Record<Temp, string> = { hot: "Hot main", snack: "Snack", cold: "Cold · picked up last" };

type Place = { id: CityId; label: string; pin: LocationPin; detail: string; city: string; landmark: string; lat: number; lng: number };

const locations: Place[] = [
  { id: "diu", label: "Diu Campus", pin: "362520", detail: "Diu · Campus Gate", city: "Diu", landmark: "Campus Gate", lat: 20.7144, lng: 70.9874 },
  { id: "bengaluru", label: "Koramangala Blr", pin: "560034", detail: "Bengaluru · 5th Block", city: "Bengaluru", landmark: "5th Block", lat: 12.9352, lng: 77.6245 },
  { id: "hyderabad", label: "Hyderabad", pin: "500007", detail: "Habsiguda X Roads", city: "Hyderabad", landmark: "Habsiguda X Roads", lat: 17.4062, lng: 78.5434 },
];

const placeOf = (id: CityId): Place => locations.find((place) => place.id === id) ?? locations[0]!;
const geo = (place: Place) => ({ latitude: place.lat, longitude: place.lng });

/** What a location switch asks each Swiggy MCP server, and how each one answers in that pin. */
function serviceCalls(place: Place): TraceCall[] {
  const shops = restaurantsIn(place.id);
  return [
    { endpoint: "food", tool: "search_restaurants", input: { query: "open now", ...geo(place) }, output: { pin_code: place.pin, serviceable: true, restaurants_open: shops.length, nearest: shops[0]?.name } },
    isInstamartLive(place.pin)
      ? { endpoint: "im", tool: "search_products", input: { query: "meal kits", ...geo(place) }, output: { pin_code: place.pin, serviceable: true, products: 18 } }
      : { endpoint: "im", tool: "search_products", status: "gated", input: { query: "meal kits", ...geo(place) }, output: { message: `Instamart doesn't deliver to ${place.pin} yet` } },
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

/** When the exact dish isn't on this lane, the closest thing that is. */
const NEAREST: Partial<Record<DishKey, DishKey>> = { buffet: "biryani", haleem: "biryani", lassi: "shake", burger: "paneer" };

/** Buffets only count where Dineout can actually book them. */
const bookable = (dish: Dish, place: Place) => dish.category !== "Buffet/Dineout" || isDineoutLive(place.pin);

function bestDish(key: DishKey, place: Place): Dish | null {
  const pool = dishesIn(place.id).filter((dish) => bookable(dish, place));
  const near = NEAREST[key];
  return pool.find((dish) => dish.keys.includes(key)) ?? (near ? pool.find((dish) => dish.keys.includes(near)) : undefined) ?? null;
}

function money(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

function toItem(dish: Dish): CartItem {
  const shop = restaurantOf(dish);
  return { id: dish.id, name: dish.name, restaurantId: shop.id, restaurant: shop.name, laneX: shop.laneX, price: dish.price, quantity: 1, temp: dish.temp, prep: dish.prep, image: dish.image, emoji: dish.emoji, kind: "food" };
}

function FoodImage({ dish, className = "", eager = false }: { dish: { image: string; emoji: string; name: string }; className?: string; eager?: boolean }) {
  return (
    <div className={`food-image ${className}`}>
      <span className="food-fallback" aria-hidden="true">{dish.emoji}</span>
      <img
        src={dish.image}
        alt={dish.name}
        loading={eager ? "eager" : "lazy"}
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
    </div>
  );
}

function VegMark({ veg }: { veg: boolean }) {
  return <span className={`veg-mark ${veg ? "veg" : "nonveg"}`} role="img" aria-label={veg ? "Veg" : "Non-veg"}><i /></span>;
}

export function CraveApp() {
  const [screen, setScreen] = useState<Screen>("home");
  const [backTo, setBackTo] = useState<Screen>("home");
  const [locationId, setLocationId] = useState<CityId>("diu");
  const location = placeOf(locationId);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [selectedId, setSelectedId] = useState("royal-chicken-biryani");
  const [cravePath, setCravePath] = useState<CravePath>("order");
  const [hostelSetup, setHostelSetup] = useState<HostelSetup>("kettle");
  const [browseMode, setBrowseMode] = useState<BrowseMode>("dish");
  const [browseQuery, setBrowseQuery] = useState("");
  const [category, setCategory] = useState<Category | "All">("All");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [priceCap, setPriceCap] = useState(0);
  const [quickOnly, setQuickOnly] = useState(false);
  const [openShop, setOpenShop] = useState<string | null>(null);
  const [laneOnly, setLaneOnly] = useState(false);
  const [craveInput, setCraveInput] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [listening, setListening] = useState(false);
  const [craveResult, setCraveResult] = useState<CraveResult | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [orderCount, setOrderCount] = useState(0);
  const [useWallet, setUseWallet] = useState(true);
  const [wallet, setWallet] = useState(0);
  const [creditedAmount, setCreditedAmount] = useState(0);
  const [dineTab, setDineTab] = useState<DineTab>("dineout");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [traces, setTraces] = useState<TraceLine[]>([]);
  const [toastMessage, setToastMessage] = useState("");
  const [slotId, setSlotId] = useState(dineoutDeal.slots[1]!.id);
  const [guests, setGuests] = useState(1);
  const [payFromWallet, setPayFromWallet] = useState(true);
  const [booking, setBooking] = useState<{ id: string; time: string; guests: number; fromWallet: number } | null>(null);
  const [messMenu, setMessMenu] = useState<MessMenu | null>(null);
  const [skippedMeals, setSkippedMeals] = useState<string[]>([]);
  const [policy, setPolicy] = useState<Policy>("per-meal");
  const [readingMenu, setReadingMenu] = useState(false);
  const [now, setNow] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [view, setView] = useState<"mobile" | "web">("mobile");
  const [mcpLive, setMcpLive] = useState(false);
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

  const instamartLive = isInstamartLive(location.pin);
  const dineoutLive = isDineoutLive(location.pin);
  const cityDishes = useMemo(() => dishesIn(locationId), [locationId]);
  const cityShops = useMemo(() => restaurantsIn(locationId), [locationId]);
  const selectedDish = cityDishes.find((dish) => dish.id === selectedId) ?? cityDishes[0]!;
  const selectedShop = restaurantOf(selectedDish);
  const isBuffet = selectedDish.category === "Buffet/Dineout";
  const kit = kitFor(selectedDish, hostelSetup);
  const slot = dineoutDeal.slots.find((item) => item.id === slotId) ?? dineoutDeal.slots[0]!;
  const bookingCost = dineoutDeal.price * guests;
  const walletForBooking = payFromWallet ? Math.min(wallet, bookingCost) : 0;

  const foodLines = cart.filter((line) => line.kind === "food");
  const kitLines = cart.filter((line) => line.kind === "kit");
  const kitTotal = kitLines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const plan = planCart(foodLines, 0);
  const walletUse = useWallet ? Math.min(wallet, plan.subtotal + plan.fees + kitTotal) : 0;
  const payable = plan.subtotal + plan.fees + kitTotal - walletUse;
  const cartCount = cart.reduce((total, line) => total + line.quantity, 0);
  const cartShopIds = plan.shops.map((shop) => shop.id);

  const rebate = messMenu ? computeRebate(messMenu, skippedMeals, policy, new Date(now)) : null;
  const pendingCredit = rebate ? Math.max(0, rebate.amount - creditedAmount) : 0;
  const walletPicks = cityDishes.filter((dish) => dish.category !== "Buffet/Dineout" && dish.price <= wallet).sort((a, b) => b.price - a.price).slice(0, 4);

  /** Shops that can join the bag's lane: all within 500m of every shop already in it. */
  const laneFits = (laneX: number) => {
    const xs = plan.shops.filter((shop) => !plan.streetCart || shop.onLane).map((shop) => shop.laneX);
    if (xs.length === 0) return laneX <= LANE_SPAN;
    return Math.max(...xs, laneX) - Math.min(...xs, laneX) <= LANE_SPAN;
  };

  const browseDishes = useMemo(() => {
    const words = browseQuery.trim().toLowerCase();
    return cityDishes.filter(
      (dish) =>
        (category === "All" || dish.category === category) &&
        (vegFilter === "all" || (vegFilter === "veg" ? dish.veg : !dish.veg)) &&
        (priceCap === 0 || dish.price < priceCap) &&
        (!quickOnly || (dish.prep > 0 && dish.prep <= 12)) &&
        (!words || `${dish.name} ${dish.restaurant} ${dish.category}`.toLowerCase().includes(words)),
    );
  }, [cityDishes, category, vegFilter, priceCap, quickOnly, browseQuery]);

  useEffect(() => {
    if (phoneRef.current) phoneRef.current.querySelectorAll(".phone-scroll").forEach((node) => (node.scrollTop = 0));
  }, [screen]);

  useEffect(() => {
    fetch("/api/mcp")
      .then((response) => response.json() as Promise<{ live?: boolean }>)
      .then((status) => {
        liveRef.current = Boolean(status.live);
        setMcpLive(Boolean(status.live));
      })
      .catch(() => undefined);
    // Saved look and layout are read after the first paint, so the server and browser render the same page.
    void Promise.resolve().then(() => {
      try {
        const prefs = JSON.parse(window.localStorage.getItem("cravelink.lovable") ?? "{}") as { theme?: "light" | "dark"; view?: "mobile" | "web" };
        if (prefs.theme === "dark") setTheme("dark");
        if (prefs.view === "web") setView("web");
      } catch {
        /* first visit */
      }
      setNow(Date.now());
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("lovable-dark", theme === "dark");
    window.localStorage.setItem("cravelink.lovable", JSON.stringify({ theme, view }));
    return () => document.documentElement.classList.remove("lovable-dark");
  }, [theme, view]);

  useEffect(() => {
    if (screen !== "dine" || dineTab !== "mess") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [screen, dineTab]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(""), 3600);
  };

  const go = (next: Screen) => {
    setBackTo(screen === "detail" ? backTo : screen);
    setScreen(next);
    setLocationMenuOpen(false);
    setOpenShop(null);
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
      body: JSON.stringify({ server: call.endpoint, request: { jsonrpc: "2.0", id: entry.rpcId, method: "tools/call", params: { name: call.tool, arguments: call.input } } }),
    })
      .then((response) => response.json() as Promise<{ result?: Record<string, unknown>; error?: { message?: string } }>)
      .then((answer) => {
        setTraces((current) =>
          current.map((line) =>
            line.id === entry.id
              ? { ...line, latency: Date.now() - began, status: answer.error ? "gated" : "ok", output: answer.error ? { message: answer.error.message ?? "Swiggy MCP refused the call" } : { live: true, ...(answer.result ?? {}) } }
              : line,
          ),
        );
      })
      .catch(() => undefined);
  };

  const setPlace = (next: CityId, quiet = false) => {
    if (next !== locationId && cart.some((line) => line.kind === "food")) {
      setCart((current) => current.filter((line) => line.kind === "kit"));
      if (!quiet) showToast(`Bag cleared · shops in ${placeOf(next).city} deliver from a different lane`);
    }
    setLocationId(next);
    setLocationMenuOpen(false);
    setOpenShop(null);
    setLaneOnly(false);
    setBooking(null);
    setPlaced(null);
    if (quiet) return;
    appendTraceBatch(serviceCalls(placeOf(next)));
    showToast(`${placeOf(next).label} · ${placeOf(next).pin} selected`);
  };

  /** Moves to another city and keeps the same kind of dish on screen. */
  const switchKeepingDish = (next: CityId) => {
    const twin = dishesIn(next).find((dish) => dish.kit === selectedDish.kit) ?? (selectedDish.keys[0] ? bestDish(selectedDish.keys[0], placeOf(next)) : null);
    setPlace(next);
    if (twin) setSelectedId(twin.id);
  };

  const addItem = (item: CartItem, quiet = false) => {
    setCart((current) =>
      current.some((line) => line.id === item.id) ? current.map((line) => (line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line)) : [...current, item],
    );
    setPlaced(null);
    appendTraceBatch([
      item.kind === "food"
        ? { endpoint: "food", tool: "update_food_cart", input: { restaurantId: item.restaurantId, restaurantName: item.restaurant, cartItems: [{ menu_item_id: item.id, quantity: 1 }] }, output: { item: item.name, price_inr: item.price, pin_code: location.pin } }
        : { endpoint: "im", tool: "update_cart", input: { items: [{ skuId: item.id, spinId: `${item.id}-1`, quantity: 1 }] }, output: { item: item.name, price_inr: item.price, pin_code: location.pin } },
    ]);
    if (!quiet) showToast(`${item.name} added to your bag`);
  };

  const addDish = (dish: Dish, quiet = false) => addItem(toItem(dish), quiet);

  const changeQuantity = (id: string, delta: number) => {
    setCart((current) => current.map((line) => (line.id === id ? { ...line, quantity: line.quantity + delta } : line)).filter((line) => line.quantity > 0));
    setPlaced(null);
  };

  const removeLine = (id: string) => {
    setCart((current) => current.filter((line) => line.id !== id));
    setPlaced(null);
  };

  const quantityOf = (id: string) => cart.find((line) => line.id === id)?.quantity ?? 0;

  const openDish = (dish: Dish, path: CravePath = dish.category === "Buffet/Dineout" ? "dineout" : "order") => {
    setSelectedId(dish.id);
    setCravePath(path);
    go("detail");
    appendTraceBatch([
      { endpoint: "food", tool: "search_menu", input: { query: dish.name, restaurantIdOfAddedItem: dish.restaurantId, ...geo(location) }, output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: dish.veg }] } },
      ...(path === "dineout" && isDineoutLive(location.pin) ? dineoutCalls(location) : []),
    ]);
  };

  const dineoutCalls = (place: Place): TraceCall[] => [
    { endpoint: "dineout", tool: "get_restaurant_details", input: { restaurantId: dineoutDeal.restaurantId, ...geo(place) }, output: { name: dineoutDeal.restaurant, locality: dineoutDeal.area, distance_m: dineoutDeal.distance, offer: dineoutDeal.title } },
    {
      endpoint: "dineout",
      tool: "get_available_slots",
      input: { restaurantId: dineoutDeal.restaurantId, date: new Date().toISOString().slice(0, 10), ...geo(place) },
      output: { slots: dineoutDeal.slots.map((item) => ({ slotId: item.id, displayTime: item.time, slotGroupName: "Dinner", deals: [{ itemId: dineoutDeal.itemId, title: dineoutDeal.title, isFree: true, displayFee: "Pay ₹299 a guest at the venue" }] })) },
    },
  ];

  const reserveTable = (fromWallet = walletForBooking) => {
    const id = `DO-${location.pin}-${slot.id}`;
    appendTraceBatch([
      {
        endpoint: "dineout",
        tool: "book_table",
        input: { restaurantId: dineoutDeal.restaurantId, slotId: slot.id, itemId: dineoutDeal.itemId, guestCount: guests },
        output: { bookingId: id, status: "CONFIRMED", restaurant: dineoutDeal.restaurant, time: slot.time, guests, bill_inr: bookingCost, mess_wallet_inr: fromWallet, pay_at_venue_inr: bookingCost - fromWallet },
      },
    ]);
    setWallet((balance) => balance - fromWallet);
    setBooking({ id, time: slot.time, guests, fromWallet });
    showToast(fromWallet > 0 ? `Table booked at ${slot.time} · ${money(fromWallet)} paid from Mess Wallet` : `Table for ${guests} booked at ${slot.time} · ${dineoutDeal.restaurant}`);
  };

  /** Reads a craving and lays out what it found: the dish words, the city check, and the dishes that match. */
  const matchCraving = (signal: CraveSignal, placeId: CityId, how: string) => {
    const here = placeOf(placeId);
    const spotted = signal.city as CityId | null;
    const elsewhere = spotted !== null && spotted !== placeId ? { area: signal.area ?? placeOf(spotted).city, city: spotted } : null;
    lastSignalRef.current = signal;
    const picks: Dish[] = [];
    for (const key of signal.dishes) {
      const dish = bestDish(key, here);
      if (dish && !picks.includes(dish)) picks.push(dish);
    }
    if (picks.length === 0) picks.push(...dishesIn(placeId).filter((dish) => bookable(dish, here)).slice(0, 3));
    setCraveResult({ signal, how, picks, exact: spotted === placeId, elsewhere });
    setScreen("crave");
    appendTraceBatch([
      { endpoint: "food", tool: "search_restaurants", input: { query: signal.words.slice(0, 60) || picks[0]!.name, ...geo(here) }, output: { best_match: picks[0]!.name, restaurant: picks[0]!.restaurant, spotted_in: signal.area ?? "not stated", exact_spot: spotted === placeId } },
      ...picks.map((dish): TraceCall => ({ endpoint: "food", tool: "search_menu", input: { query: dish.name, restaurantIdOfAddedItem: dish.restaurantId, ...geo(here) }, output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: dish.veg }] } })),
      ...(signal.buffet && isDineoutLive(here.pin) ? dineoutCalls(here) : []),
    ]);
    showToast(elsewhere ? `Spotted in ${elsewhere.area} · closest match in ${here.city}` : spotted === placeId ? `Exact spot match · ${picks[0]!.restaurant}, ${here.city}` : `${how} matched · ${picks.map((dish) => dish.name).join(" + ")}`);
  };

  /** Adds every matched dish at once; from two shops on one lane, that is a StreetCart. */
  const addAllPicks = (picks: Dish[]) => {
    const food = picks.filter((dish) => dish.category !== "Buffet/Dineout");
    food.forEach((dish) => addDish(dish, true));
    const shops = new Set(food.map((dish) => dish.restaurantId)).size;
    showToast(shops > 1 ? `${food.length} dishes from ${shops} shops · one StreetCart rider` : `${food.length} dishes added to your bag`);
    if (shops > 1) go("streetcart");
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
      const transcript = event.results[0]?.[0]?.transcript;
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
    const loaded = (await import(/* webpackIgnore: true */ /* @vite-ignore */ url)) as { default?: unknown; createWorker?: unknown };
    const lib = (loaded.default ?? loaded) as {
      createWorker: (lang: string) => Promise<{ recognize: (image: string) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> }>;
    };
    const worker = await lib.createWorker("eng");
    try {
      return (await worker.recognize(dataUrl)).data.text;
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
          const info = (await response.json()) as { title?: string; text?: string; error?: string };
          if (!response.ok) throw new Error(info.error ?? "unreadable");
          return info;
        })
        .then((info) => {
          const read = readCraving(`${info.title ?? ""} ${info.text ?? ""} ${query}`);
          if (read.dishes.length > 0 || read.city) matchCraving(read, locationId, how);
          else showToast(`"${(info.title ?? "This post").slice(0, 60)}" doesn't name a dish. Add one word, like momos or biryani.`);
        })
        .catch((problem: Error) => showToast(`${problem.message === "unreadable" ? "Couldn't read that link" : problem.message}. Add a word from its caption, like momos or buffet.`));
      return;
    }
    showToast("No dish found in that. Try momos, biryani, shake, paneer, haleem or buffet.");
    searchInputRef.current?.focus();
  };

  const choosePath = (path: CravePath) => {
    setCravePath(path);
    if (path === "make") {
      appendTraceBatch([
        instamartLive && kit.available
          ? { endpoint: "im", tool: "search_products", input: { query: kit.title, ...geo(location) }, output: { kit: kit.title, items: kit.items, price_inr: kit.price } }
          : { endpoint: "im", tool: "search_products", status: "gated", input: { query: `${selectedDish.name} kit`, ...geo(location) }, output: { message: instamartLive ? "No kit for this setup" : `Instamart doesn't deliver to ${location.pin} yet` } },
      ]);
    }
  };

  const addSelectedPath = () => {
    if (cravePath === "dineout") {
      if (booking) showToast(`Already booked · ${booking.time} · ${booking.id}`);
      else reserveTable();
      return;
    }
    if (cravePath === "make") {
      if (!instamartLive || !kit.available) return;
      addItem({ id: `kit-${selectedDish.id}-${hostelSetup}`, name: kit.title, restaurantId: "instamart", restaurant: "Instamart", laneX: 0, price: kit.price, quantity: 1, temp: "snack", prep: 0, image: selectedDish.image, emoji: "🧺", kind: "kit" });
      return;
    }
    addDish(selectedDish);
  };

  const placeOrder = () => {
    if (cart.length === 0) return;
    const id = `SC-${location.pin}-${101 + orderCount}`;
    const pickup = (plan.streetCart ? plan.pickup : plan.shops).map((shop) => shop.name);
    const calls: TraceCall[] = [];
    if (foodLines.length > 0) {
      calls.push({
        endpoint: "food",
        tool: "place_food_order",
        input: { addressId: `addr-${location.pin}`, paymentMethod: "UPI", mess_wallet_inr: walletUse },
        output: { orderId: id, shops: plan.shops.map((shop) => shop.name), pickup_order: pickup.join(" → "), rider: plan.streetCart ? `1 shared rider · ${plan.laneSpan}m lane` : `${plan.shops.length} rider${plan.shops.length > 1 ? "s" : ""}`, delivery_fees_inr: plan.fees, savings_inr: plan.savings, total_inr: payable },
      });
    }
    if (kitLines.length > 0) {
      calls.push({ endpoint: "im", tool: "checkout", input: { addressId: `addr-${location.pin}`, paymentMethod: "UPI" }, output: { orderId: `IM-${location.pin}-${17 + orderCount}`, items: kitLines.map((line) => line.name), eta_minutes: 11 } });
    }
    appendTraceBatch(calls);
    setWallet((balance) => balance - walletUse);
    setPlaced({ id, pickup, coldLast: plan.streetCart && plan.pickup.at(-1)?.temp === "cold", total: payable, credit: walletUse, shops: plan.shops.length, streetCart: plan.streetCart });
    setOrderCount((count) => count + 1);
    setCart([]);
  };

  /** Puts a read menu on screen with the meals you'd likely skip already ticked. */
  const loadMenu = (text: string, how: string): boolean => {
    const menu = parseMenu(text, nextMonday(new Date()));
    if (!menu) return false;
    const flagged = flagDisliked(menu);
    setMessMenu(menu);
    setSkippedMeals(flagged);
    setPolicy("per-meal");
    setCreditedAmount(0);
    setNow(Date.now());
    showToast(`${how} · ${menu.days.length} days read · ${flagged.length} meals you'd likely skip are ticked`);
    return true;
  };

  const openMess = () => {
    setDineTab("mess");
    go("dine");
    if (!messMenu) loadMenu(SAMPLE_MENU_TEXT, "Sample hostel menu loaded");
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

  const toggleMeals = (keys: string[]) => {
    setSkippedMeals((current) => {
      const allOn = keys.every((key) => current.includes(key));
      return allOn ? current.filter((key) => !keys.includes(key)) : [...new Set([...current, ...keys])];
    });
  };

  const copyRequest = () => {
    if (!messMenu || !rebate) return;
    navigator.clipboard
      ?.writeText(draftRequest(messMenu, rebate.claimable, rebate.amount))
      .then(() => showToast("Rebate request copied · paste it into the hostel form or mail"))
      .catch(() => showToast("Copying isn't allowed here · select the request text instead"));
  };

  /** Moves the rebate for skipped meals into the Mess Wallet, where checkout and Dineout can spend it. */
  const applyCredit = (amount = pendingCredit, total = rebate?.amount ?? 0, place: Place = location) => {
    if (amount <= 0) return;
    setWallet((balance) => balance + amount);
    setCreditedAmount(total);
    setUseWallet(true);
    setPayFromWallet(true);
    const calls: TraceCall[] = [
      {
        endpoint: "food",
        tool: "search_menu",
        input: { query: `meals under ₹${wallet + amount}`, ...geo(place) },
        output: { budget_inr: wallet + amount, funded_by: "mess rebate", swiggy_discount_inr: 0, items: dishesIn(place.id).filter((dish) => dish.category !== "Buffet/Dineout" && dish.price <= wallet + amount).slice(0, 4).map((dish) => ({ menu_item_id: dish.id, name: dish.name, price: dish.price })) },
      },
    ];
    if (isDineoutLive(place.pin) && dineoutDeal.price <= wallet + amount) calls.push(...dineoutCalls(place));
    appendTraceBatch(calls);
    showToast(`${money(amount)} Mess Credit added · wallet now ${money(wallet + amount)}`);
  };

  const runScenario = (number: 1 | 2 | 3 | 4 | 5) => {
    setInspectorOpen(true);
    setPhotoPreview("");
    setPhotoName("");
    if (number === 1 || number === 4) {
      const placeId: CityId = number === 1 ? "diu" : "hyderabad";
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
      setSelectedId("blr-hakka-noodles");
      setHostelSetup("kettle");
      setCravePath("make");
      setBackTo("crave");
      setScreen("detail");
      const noodles = dishesIn("bengaluru").find((dish) => dish.id === "blr-hakka-noodles")!;
      const kettle = kitFor(noodles, "kettle");
      appendTraceBatch([
        ...serviceCalls(bengaluru),
        { endpoint: "im", tool: "search_products", input: { query: "hakka noodles kettle kit", ...geo(bengaluru) }, output: kettle.available ? { kit: kettle.title, items: kettle.items, price_inr: kettle.price } : {} },
      ]);
      showToast("Photo matched Hakka Noodles · Kettle-only kit in Bengaluru 560034");
      return;
    }
    if (number === 3) {
      const diu = placeOf("diu");
      setPlace("diu", true);
      const sample = ["royal-chicken-biryani", "tibet-chilli-momos", "oreo-thick-shake"].map((id) => dishesIn("diu").find((dish) => dish.id === id)!);
      setCart(sample.map(toItem));
      setPlaced(null);
      setBackTo("home");
      setScreen("streetcart");
      const sampled = planCart(sample.map(toItem));
      appendTraceBatch([
        ...serviceCalls(diu).slice(0, 1),
        ...sample.map((dish): TraceCall => ({ endpoint: "food", tool: "update_food_cart", input: { restaurantId: dish.restaurantId, cartItems: [{ menu_item_id: dish.id, quantity: 1 }] }, output: { item: dish.name, price_inr: dish.price } })),
      ]);
      showToast(`Sample bag: 3 shops, 1 rider · ${money(sampled.savings)} saved on delivery`);
      return;
    }
    const hyderabad = placeOf("hyderabad");
    setPlace("hyderabad", true);
    setDineTab("mess");
    setBackTo("home");
    setScreen("dine");
    const menu = parseMenu(SAMPLE_MENU_TEXT, nextMonday(new Date()))!;
    const flagged = flagDisliked(menu);
    const found = computeRebate(menu, flagged, "per-meal", new Date());
    setMessMenu(menu);
    setSkippedMeals(flagged);
    setPolicy("per-meal");
    setNow(Date.now());
    setCreditedAmount(0);
    setWallet(0);
    setBooking(null);
    appendTraceBatch(serviceCalls(hyderabad).slice(0, 1));
    applyCredit(found.amount, found.amount, hyderabad);
  };

  const locationControl = (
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
          <div className="location-menu-note"><span>Food live in all 3 pins</span><span>Instamart kits in 560034 &amp; 500007 · Dineout in 500007</span></div>
        </div>
      )}
    </div>
  );

  const bottomNav = (
    <nav className="bottom-nav" aria-label="Main navigation">
      <button type="button" className={screen === "home" ? "active" : ""} aria-current={screen === "home" ? "page" : undefined} onClick={() => go("home")}><span><Zap size={17} /></span><small>Home</small></button>
      <button type="button" className={screen === "crave" ? "active" : ""} aria-current={screen === "crave" ? "page" : undefined} onClick={() => go("crave")}><span><CirclePlay size={17} /></span><small>CraveLink</small></button>
      <button className="nav-bag" type="button" aria-label={`Open your bag, ${cartCount} items`} onClick={() => setCartOpen(true)}><span className="bag-orbit"><ShoppingBag size={21} /><i>{cartCount}</i></span></button>
      <button type="button" className={screen === "browse" || screen === "streetcart" ? "active" : ""} aria-current={screen === "browse" ? "page" : undefined} onClick={() => go("browse")}><span><LayoutGrid size={17} /></span><small>Browse</small></button>
      <button type="button" className={screen === "dine" ? "active" : ""} aria-current={screen === "dine" ? "page" : undefined} onClick={() => go("dine")}><span><UtensilsCrossed size={17} /></span><small>Dine & Mess</small></button>
    </nav>
  );

  const screenHeader = (eyebrow: string, title: string, back: Screen = "home") => (
    <header className="streetcart-header">
      <button className="icon-circle" type="button" aria-label="Back" onClick={() => go(back)}><ArrowLeft size={18} /></button>
      <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div>
      <button className="icon-circle" type="button" aria-label={`Open your bag, ${cartCount} items`} onClick={() => setCartOpen(true)}><ShoppingBag size={17} /><i className="mini-count">{cartCount}</i></button>
    </header>
  );

  const dishCard = (dish: Dish) => (
    <article className="food-card" key={dish.id}>
      <div className="food-card-media" onClick={() => openDish(dish)}>
        <FoodImage dish={dish} />
        <span className="food-tag"><VegMark veg={dish.veg} /> {dish.category === "Buffet/Dineout" ? "Dine-in" : `${dish.prep} min`}</span>
      </div>
      <button className="food-card-info" type="button" onClick={() => openDish(dish)}>
        <span className="food-card-name">{dish.name}</span>
        <span className="food-card-meta">{dish.restaurant} <i /> {restaurantOf(dish).distance}m</span>
      </button>
      <div className="food-card-bottom">
        <strong>{money(dish.price)}</strong>
        {dish.category === "Buffet/Dineout" ? (
          <button type="button" className="text-action" onClick={() => openDish(dish, "dineout")}>Book <ArrowRight size={12} /></button>
        ) : quantityOf(dish.id) > 0 ? (
          <span className="mini-stepper"><button type="button" aria-label={`Remove one ${dish.name}`} onClick={() => changeQuantity(dish.id, -1)}><Minus size={12} /></button><b>{quantityOf(dish.id)}</b><button type="button" aria-label={`Add one more ${dish.name}`} onClick={() => addDish(dish)}><Plus size={12} /></button></span>
        ) : (
          <button type="button" className="quick-add" aria-label={`Add ${dish.name} to your bag`} onClick={() => addDish(dish)}><Plus size={17} /></button>
        )}
      </div>
    </article>
  );

  const shopMenu = openShop ? restaurantsIn(locationId).find((shop) => shop.id === openShop) : null;

  return (
    <main className={`demo-stage ${view === "web" ? "web-view" : ""}`}>
      <div className="stage-topbar">
        <span className="topbar-brand"><Sparkles size={15} /> CraveLink × StreetCart</span>
        <div className="topbar-controls">
          <div className="view-toggle" role="group" aria-label="Layout">
            <button type="button" aria-pressed={view === "mobile"} className={view === "mobile" ? "active" : ""} onClick={() => setView("mobile")}><Smartphone size={14} /> Mobile App</button>
            <button type="button" aria-pressed={view === "web"} className={view === "web" ? "active" : ""} onClick={() => { setView("web"); setInspectorOpen(true); }}><Monitor size={14} /> Website View</button>
          </div>
          <button type="button" className="theme-toggle" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}>{theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}</button>
          <button className="inspector-launch" type="button" aria-expanded={inspectorOpen} onClick={() => setInspectorOpen((open) => !open)}>
            <Activity size={16} />
            <span>MCP Demo &amp; Scenarios</span>
            <span className={`launch-indicator ${inspectorOpen ? "is-open" : ""}`} />
          </button>
        </div>
      </div>

      <div className={`stage-layout ${inspectorOpen ? "with-inspector" : ""}`}>
        <section className="phone-shell" ref={phoneRef} aria-label="CraveLink app">
          {screen === "home" && (
            <div className="home-screen">
              <div className="home-scroll phone-scroll">
                <header className="home-header">
                  <div className="home-top-row">
                    {locationControl}
                    <div className="header-actions">
                      {wallet > 0 && <button type="button" className="wallet-chip" onClick={openMess}><Wallet size={13} /> {money(wallet)}</button>}
                      <button className="header-icon" type="button" aria-label="Notifications" onClick={() => showToast("You're all caught up on campus food updates.")}><Bell size={17} /></button>
                    </div>
                  </div>
                  <div className="home-greeting"><div><span className="eyebrow">SAW FOOD ONLINE? HUNGRY ON CAMPUS?</span><h1>Get it, make it,<br /><em>or eat there.</em></h1></div><span className="greeting-spark"><Sparkles size={22} /></span></div>
                  <p className="home-lede">Three ways to eat well from your campus lane in {location.city}. Pick one to start.</p>
                </header>
                <section className="feature-grid" aria-label="What CraveLink does">
                  <button type="button" className="feature-card feature-peach" onClick={() => go("crave")}>
                    <span className="feature-icon"><CirclePlay size={18} /></span>
                    <span className="feature-num">1</span>
                    <strong>CraveLink</strong>
                    <small>Paste a food Reel, drop a photo or type in Hinglish → order it or get a Make-It kit.</small>
                    <span className="feature-open">Match a craving <ArrowRight size={13} /></span>
                  </button>
                  <button type="button" className="feature-card feature-butter" onClick={() => go("browse")}>
                    <span className="feature-icon"><Store size={18} /></span>
                    <span className="feature-num">2</span>
                    <strong>Browse & StreetCart</strong>
                    <small>Pick dishes from nearby shops. Mix 2–3 shops within 500m and pay one ₹{LANE_FEE} delivery fee.</small>
                    <span className="feature-open">Browse {cityShops.length} shops <ArrowRight size={13} /></span>
                  </button>
                  <button type="button" className="feature-card feature-pink" onClick={() => go("dine")}>
                    <span className="feature-icon"><UtensilsCrossed size={18} /></span>
                    <span className="feature-num">3</span>
                    <strong>Dineout & MessSkip</strong>
                    <small>Book the table from a Reel, or turn skipped hostel mess meals into credit you can spend.</small>
                    <span className="feature-open">Open <ArrowRight size={13} /></span>
                  </button>
                </section>
                <section className="matched-section">
                  <div className="section-title-row matched-heading"><div><span className="eyebrow">CLOSEST TO {location.landmark.toUpperCase()}</span><h2>Popular on your lane</h2></div><button className="text-action" type="button" onClick={() => go("browse")}>See all {cityDishes.length} <ArrowRight size={13} /></button></div>
                  <div className="food-grid">{cityDishes.filter((dish) => dish.category !== "Buffet/Dineout").slice(0, 4).map(dishCard)}</div>
                </section>
                <div className="home-footer-note"><span>✦</span> Student prototype for Swiggy Food for Thought 2.0 · not a Swiggy product</div>
              </div>
              {bottomNav}
            </div>
          )}

          {screen === "crave" && (
            <div className="home-screen">
              <div className="home-scroll phone-scroll">
                <header className="home-header">
                  <div className="home-top-row">{locationControl}<span className="screen-tag"><CirclePlay size={13} /> CraveLink</span></div>
                  <div className="home-greeting"><div><span className="eyebrow">STEP 1 · SHOW US THE CRAVING</span><h1>Seen it?<br /><em>Find it nearby.</em></h1></div></div>
                  <div className="crave-search-zone" onDragOver={(event) => event.preventDefault()} onPaste={(event) => { const pasted = [...event.clipboardData.files].find((file) => file.type.startsWith("image/")); if (pasted) { event.preventDefault(); handlePhoto(pasted); } }} onDrop={(event) => { event.preventDefault(); const dropped = event.dataTransfer.files[0]; const text = event.dataTransfer.getData("text/uri-list") || event.dataTransfer.getData("text/plain"); if (dropped) handlePhoto(dropped); else if (text) { setCraveInput(text); submitCraving(text); } }}>
                    <div className="search-box">
                      {photoPreview ? <div className="photo-chip"><img src={photoPreview} alt={`Uploaded food: ${photoName}`} /><span>Photo ready</span><button aria-label="Remove photo" type="button" onClick={() => { setPhotoPreview(""); setPhotoName(""); }}><X size={12} /></button></div> : <Search size={17} className="search-symbol" />}
                      <input ref={searchInputRef} aria-label="Paste a Reel URL or describe your craving" placeholder="Paste Reel link, drop photo, or type Hinglish..." value={craveInput} onChange={(event) => setCraveInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") submitCraving(); }} />
                    </div>
                    <div className="quick-actions">
                      <button type="button" onClick={async () => { const pasted = (await navigator.clipboard?.readText?.().catch(() => "")) ?? ""; const link = /https?:\/\//.test(pasted) ? pasted.trim() : MOMO_SHAKE_REEL; setCraveInput(link); showToast(link === MOMO_SHAKE_REEL ? "Sample Reel pasted · tap Match craving" : "Reel link pasted from your clipboard · tap Match craving"); }}><Link2 size={13} /> Paste Reel</button>
                      <button type="button" onClick={() => photoInputRef.current?.click()}><ImagePlus size={14} /> {readingPhoto ? "Reading…" : "Upload photo"}</button>
                      <button type="button" className={listening ? "voice-live" : ""} onClick={listening ? () => recognitionRef.current?.stop() : startVoiceCapture}><Mic size={14} /> {listening ? "Listening…" : "Speak"}</button>
                    </div>
                    <input ref={photoInputRef} className="visually-hidden" type="file" accept="image/*" aria-label="Upload a food photo" onChange={(event) => { handlePhoto(event.target.files?.[0]); event.target.value = ""; }} />
                    <div className="reel-examples"><span>Try a sample</span><button type="button" onClick={() => { setCraveInput("bhai spicy momos aur thanda chocolate shake chahiye"); submitCraving("bhai spicy momos aur thanda chocolate shake chahiye"); }}>“Bhai, spicy momos…”</button><button type="button" onClick={() => { setCraveInput(HYD_BUFFET_REEL); submitCraving(HYD_BUFFET_REEL); }}>Hyd ₹299 Buffet Reel ↗</button><button type="button" onClick={() => { setCraveInput(MOMO_SHAKE_REEL); submitCraving(MOMO_SHAKE_REEL); }}>Momos + shake Reel ↗</button></div>
                    <button className="match-craving-button" type="button" onClick={() => submitCraving()}><Sparkles size={14} /> Match craving <ArrowRight size={14} /></button>
                  </div>
                </header>

                {craveResult ? (
                  <section className="crave-result">
                    <div className="extract-card">
                      <span className="eyebrow">STEP 2 · WHAT WE READ FROM YOUR {craveResult.how.toUpperCase()}</span>
                      <div className="extract-rows">
                        <div><span>Craving</span><strong>{craveResult.signal.dishes.length ? craveResult.signal.dishes.join(" + ") : "Not named · showing nearby picks"}</strong></div>
                        <div><span>Spotted in</span><strong>{craveResult.signal.area ?? (craveResult.signal.city ? placeOf(craveResult.signal.city as CityId).city : "Not stated")}</strong></div>
                        {craveResult.signal.price && <div><span>Price seen</span><strong>₹{craveResult.signal.price}</strong></div>}
                        <div><span>You are in</span><strong>{location.city} · {location.pin}</strong></div>
                      </div>
                      {craveResult.exact ? (
                        <div className="city-check exact"><CheckCircle2 size={14} /><span><strong>{craveResult.signal.buffet && dineoutLive ? "Exact Spot + Dineout" : "Exact Spot Match"}</strong><small>The place in the post is in your city.</small></span></div>
                      ) : craveResult.elsewhere ? (
                        <div className="city-check closest"><MapPin size={14} /><span><strong>Closest Local Match</strong><small>The post is from {craveResult.elsewhere.area}. These are the closest things in {location.city}.</small></span><button type="button" onClick={() => { const target = craveResult.elsewhere!.city; setPlace(target, true); appendTraceBatch(serviceCalls(placeOf(target))); if (lastSignalRef.current) matchCraving(lastSignalRef.current, target, craveResult.how); }}>Switch to {placeOf(craveResult.elsewhere.city).city} →</button></div>
                      ) : (
                        <div className="city-check near"><Navigation size={14} /><span><strong>Near you in {location.city}</strong><small>The post didn't name a city, so we matched your lane.</small></span></div>
                      )}
                    </div>
                    <div className="section-title-row match-heading"><div><span className="eyebrow">STEP 3 · ORDER IT OR MAKE IT</span><h2>{craveResult.picks.length} match{craveResult.picks.length > 1 ? "es" : ""} near you</h2></div></div>
                    <div className="match-list">
                      {craveResult.picks.map((dish) => (
                        <div className="match-row" key={dish.id}>
                          <FoodImage dish={dish} />
                          <div className="bundle-copy"><strong><VegMark veg={dish.veg} /> {dish.name}</strong><small>{dish.restaurant} · {restaurantOf(dish).distance}m · {money(dish.price)}</small></div>
                          <div className="match-actions">
                            {dish.category === "Buffet/Dineout" ? (
                              <button type="button" className="match-primary" onClick={() => openDish(dish, "dineout")}>Book table</button>
                            ) : (
                              <>
                                <button type="button" className="match-primary" onClick={() => addDish(dish)}>{quantityOf(dish.id) ? `Added · ${quantityOf(dish.id)}` : "+ Add"}</button>
                                <button type="button" className="match-secondary" onClick={() => openDish(dish, "make")}>Make it</button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    {new Set(craveResult.picks.filter((dish) => dish.category !== "Buffet/Dineout").map((dish) => dish.restaurantId)).size > 1 && (
                      <button type="button" className="lane-banner" onClick={() => addAllPicks(craveResult.picks)}>
                        <Navigation size={15} />
                        <span><strong>Add all as one StreetCart</strong><small>{new Set(craveResult.picks.map((dish) => dish.restaurantId)).size} shops on one lane · one rider, one ₹{LANE_FEE} fee</small></span>
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </section>
                ) : (
                  <section className="crave-howto">
                    <div className="route-stop"><span className="timeline-number hot">1</span><div className="route-copy"><div><strong>Show us the craving</strong></div><p>A Reel or Shorts link, a food photo or screenshot, or a line like “spicy momos chahiye”.</p></div></div>
                    <div className="route-stop"><span className="timeline-number warm">2</span><div className="route-copy"><div><strong>We read it and check the city</strong></div><p>Exact spot if the place is near you, otherwise the closest dish on your lane.</p></div></div>
                    <div className="route-stop"><span className="timeline-number cold">3</span><div className="route-copy"><div><strong>Order it or make it</strong></div><p>One tap to add it to your bag, or pick a kit for no stove, a kettle or a full kitchen.</p></div></div>
                  </section>
                )}
              </div>
              {bottomNav}
            </div>
          )}

          {screen === "browse" && (
            <div className="streetcart-screen">
              <div className="streetcart-scroll phone-scroll">
                {screenHeader(`${cityShops.length} SHOPS · ${cityDishes.length} DISHES · ${location.pin}`, "Browse")}
                <div className="browse-tools">
                  <div className="setup-switch two" role="tablist" aria-label="Browse by">
                    <button type="button" role="tab" aria-selected={browseMode === "dish"} className={browseMode === "dish" ? "active" : ""} onClick={() => setBrowseMode("dish")}>By Dish</button>
                    <button type="button" role="tab" aria-selected={browseMode === "restaurant"} className={browseMode === "restaurant" ? "active" : ""} onClick={() => setBrowseMode("restaurant")}>By Restaurant</button>
                  </div>
                  {browseMode === "dish" ? (
                    <>
                      <label className="browse-search"><Search size={15} /><input value={browseQuery} onChange={(event) => setBrowseQuery(event.target.value)} placeholder="Search dishes or shops" aria-label="Search dishes or shops" />{browseQuery && <button type="button" aria-label="Clear search" onClick={() => setBrowseQuery("")}><X size={13} /></button>}</label>
                      <div className="chip-row" role="group" aria-label="Category">
                        {(["All", ...CATEGORIES] as (Category | "All")[]).map((item) => <button key={item} type="button" aria-pressed={category === item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
                      </div>
                      <div className="chip-row" role="group" aria-label="Filters">
                        <button type="button" aria-pressed={vegFilter === "veg"} className={vegFilter === "veg" ? "active" : ""} onClick={() => setVegFilter((value) => (value === "veg" ? "all" : "veg"))}><VegMark veg /> Veg</button>
                        <button type="button" aria-pressed={vegFilter === "nonveg"} className={vegFilter === "nonveg" ? "active" : ""} onClick={() => setVegFilter((value) => (value === "nonveg" ? "all" : "nonveg"))}><VegMark veg={false} /> Non-veg</button>
                        <button type="button" aria-pressed={priceCap === 150} className={priceCap === 150 ? "active" : ""} onClick={() => setPriceCap((value) => (value === 150 ? 0 : 150))}>Under ₹150</button>
                        <button type="button" aria-pressed={priceCap === 250} className={priceCap === 250 ? "active" : ""} onClick={() => setPriceCap((value) => (value === 250 ? 0 : 250))}>Under ₹250</button>
                        <button type="button" aria-pressed={quickOnly} className={quickOnly ? "active" : ""} onClick={() => setQuickOnly((value) => !value)}><Clock3 size={11} /> Ready in 12 min</button>
                      </div>
                      <p className="result-count">{browseDishes.length} dish{browseDishes.length === 1 ? "" : "es"}{(category !== "All" || vegFilter !== "all" || priceCap || quickOnly || browseQuery) && <button type="button" onClick={() => { setCategory("All"); setVegFilter("all"); setPriceCap(0); setQuickOnly(false); setBrowseQuery(""); }}>Clear filters</button>}</p>
                      <div className="food-grid">{browseDishes.map(dishCard)}</div>
                      {browseDishes.length === 0 && <div className="empty-note">Nothing matches those filters here. Try clearing one.</div>}
                    </>
                  ) : (
                    <>
                      {laneOnly && <div className="lane-filter"><Navigation size={13} /><span>Shops within {LANE_SPAN}m of your bag, so one rider can pick up from all of them.</span><button type="button" onClick={() => setLaneOnly(false)}>Show all</button></div>}
                      <div className="restaurant-list">
                        {cityShops.filter((shop) => !laneOnly || (laneFits(shop.laneX) && !cartShopIds.includes(shop.id))).map((shop) => {
                          const menu = menuOf(shop.id);
                          return (
                            <button type="button" className="shop-card" key={shop.id} onClick={() => setOpenShop(shop.id)}>
                              <FoodImage dish={{ image: shop.image, emoji: "🏪", name: shop.name }} />
                              <span className="shop-copy">
                                <strong>{shop.name}</strong>
                                <small>{shop.cuisine}</small>
                                <span className="shop-meta"><span><Star size={10} fill="currentColor" /> {shop.rating}</span><span>{shop.distance}m</span><span>{shop.eta} min</span><span>{menu.length} items</span></span>
                                <span className="shop-badges">
                                  {cartShopIds.includes(shop.id) && <em className="in-bag">In your bag</em>}
                                  {cartShopIds.length > 0 && !cartShopIds.includes(shop.id) && laneFits(shop.laneX) && <em className="on-lane">Same lane · no extra fee</em>}
                                  {shop.dineout && <em className="dine">{isDineoutLive(location.pin) ? "Dineout" : "Dine-in only"}</em>}
                                </span>
                              </span>
                              <ArrowRight size={15} />
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {shopMenu && (
                <div className="shop-drawer-backdrop" onClick={() => setOpenShop(null)}>
                  <div className="shop-drawer" role="dialog" aria-label={`${shopMenu.name} menu`} onClick={(event) => event.stopPropagation()}>
                    <div className="shop-drawer-head">
                      <div><span className="eyebrow">{shopMenu.cuisine.toUpperCase()} · {shopMenu.distance}M · {shopMenu.eta} MIN</span><h3>{shopMenu.name}</h3></div>
                      <button type="button" className="icon-circle" aria-label="Close menu" onClick={() => setOpenShop(null)}><X size={16} /></button>
                    </div>
                    <div className="shop-drawer-list">
                      {menuOf(shopMenu.id).map((dish) => (
                        <div className="menu-row" key={dish.id}>
                          <FoodImage dish={dish} />
                          <button type="button" className="bundle-copy" onClick={() => openDish(dish)}><strong><VegMark veg={dish.veg} /> {dish.name}</strong><small>{dish.description}</small></button>
                          <div className="menu-row-end">
                            <b>{money(dish.price)}</b>
                            {dish.category === "Buffet/Dineout" ? <button type="button" className="text-action" onClick={() => openDish(dish, "dineout")}>Book</button> : quantityOf(dish.id) > 0 ? <span className="mini-stepper"><button type="button" aria-label={`Remove one ${dish.name}`} onClick={() => changeQuantity(dish.id, -1)}><Minus size={12} /></button><b>{quantityOf(dish.id)}</b><button type="button" aria-label={`Add one more ${dish.name}`} onClick={() => addDish(dish)}><Plus size={12} /></button></span> : <button type="button" className="quick-add" aria-label={`Add ${dish.name}`} onClick={() => addDish(dish)}><Plus size={15} /></button>}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="shop-drawer-foot">
                      <button type="button" className="match-secondary" onClick={() => { setOpenShop(null); setLaneOnly(true); setBrowseMode("restaurant"); }}><Navigation size={13} /> Add from another shop on this lane</button>
                      {cartCount > 0 && <button type="button" className="glossy-button" onClick={() => { setOpenShop(null); setCartOpen(true); }}>View bag · {cartCount}</button>}
                    </div>
                  </div>
                </div>
              )}
              {bottomNav}
            </div>
          )}

          {screen === "detail" && (
            <div className="detail-screen">
              <div className="detail-scroll phone-scroll">
                <header className="detail-header">
                  <button className="icon-circle" type="button" aria-label="Back" onClick={() => setScreen(backTo)}><ArrowLeft size={18} /></button>
                  <h1>{isBuffet ? "Book a Table" : "Dish Details"}</h1>
                  <button className="icon-circle" type="button" aria-label={`Open your bag, ${cartCount} items`} onClick={() => setCartOpen(true)}><ShoppingBag size={16} /></button>
                </header>
                <div className="detail-hero">
                  <FoodImage dish={selectedDish} eager />
                  <span className="floating-tag food-mcp-tag"><VegMark veg={selectedDish.veg} /> {selectedDish.veg ? "Veg" : "Non-veg"} · {selectedDish.category}</span>
                  <span className="floating-tag eta-tag"><Clock3 size={12} /> {isBuffet ? "Dine-in" : `${selectedDish.prep} min`} · {selectedShop.distance}m</span>
                </div>
                <section className="detail-body">
                  <div className="detail-title-row">
                    <div><span className="eyebrow">{selectedShop.name.toUpperCase()} · ★ {selectedShop.rating}</span><h2>{selectedDish.name}</h2></div>
                    <strong className="detail-price">{money(selectedDish.price)}</strong>
                  </div>
                  <div className="detail-place"><MapPin size={15} /><span>{selectedShop.name} · {selectedShop.distance}m from {location.landmark} · {selectedShop.eta} min</span></div>
                  <p className="detail-description">{selectedDish.description}</p>
                  {!isBuffet && (
                    <div className="path-block">
                      <div className="section-title-row"><div><span className="eyebrow">PICK YOUR PATH</span><h3>Order it or make it?</h3></div></div>
                      <div className="path-switch" role="tablist" aria-label="Choose how to get it">
                        <button type="button" role="tab" aria-selected={cravePath === "order"} className={cravePath === "order" ? "selected" : ""} onClick={() => choosePath("order")}>
                          <span className="path-icon path-orange"><ShoppingBag size={16} /></span><span><strong>Order It</strong><small>{money(selectedDish.price)} · {selectedShop.name}</small></span>
                        </button>
                        <button type="button" role="tab" aria-selected={cravePath === "make"} className={cravePath === "make" ? "selected" : ""} onClick={() => choosePath("make")}>
                          <span className="path-icon path-green"><CookingPot size={16} /></span><span><strong>Make It</strong><small>Kit for your hostel setup</small></span>
                        </button>
                      </div>
                    </div>
                  )}
                  {cravePath === "make" && !isBuffet && (
                    <div className="make-panel">
                      <div className="setup-label"><span>YOUR HOSTEL SETUP</span><span className="setup-live"><i /> {instamartLive ? "Instamart live" : `Instamart not live in ${location.pin}`}</span></div>
                      <div className="setup-switch" role="group" aria-label="Hostel setup">
                        {hostelSetups.map((option) => (
                          <button key={option.id} type="button" aria-pressed={hostelSetup === option.id} className={hostelSetup === option.id ? "active" : ""} onClick={() => setHostelSetup(option.id)}>{option.label}</button>
                        ))}
                      </div>
                      {kit.available ? (
                        <div className="kit-preview">
                          <div className="kit-preview-icon"><CookingPot size={17} /></div>
                          <div className="kit-copy"><strong>{kit.title}</strong><span>For {selectedDish.name} · {hostelSetups.find((option) => option.id === hostelSetup)!.label}</span></div>
                          <strong className="kit-price">{money(kit.price)}</strong>
                          <div className="kit-ingredients">{kit.items.map((item) => <span key={item}>{item}</span>)}</div>
                          <div className="kit-method"><Zap size={13} /> {kit.note}</div>
                        </div>
                      ) : (
                        <div className="gate-card order-better"><span className="gate-lock"><ShoppingBag size={13} /></span><div><strong>Better ordered · no {hostelSetups.find((option) => option.id === hostelSetup)!.label.toLowerCase()} kit</strong><p>{kit.reason}</p></div><button type="button" onClick={() => choosePath("order")}>Order it instead · {money(selectedDish.price)} →</button></div>
                      )}
                      {kit.available && !instamartLive && (
                        <div className="gate-card"><span className="gate-lock">↗</span><div><strong>Instamart doesn't deliver kits to {location.pin} yet</strong><p>The kit above is what you'd get. Kits deliver in Bengaluru 560034 and Hyderabad 500007.</p></div><button type="button" onClick={() => switchKeepingDish("bengaluru")}>See it in Bengaluru →</button></div>
                      )}
                    </div>
                  )}
                  {isBuffet && (
                    <div className="make-panel">
                      {!dineoutLive ? (
                        <div className="gate-card"><span className="gate-lock">↗</span><div><strong>Dineout booking isn't live in {location.pin} yet</strong><p>{selectedShop.name} takes walk-ins. In this demo, table booking works in Hyderabad 500007.</p></div><button type="button" onClick={() => { setPlace("hyderabad"); setSelectedId(dineoutDeal.dishId); }}>Try Hyderabad →</button></div>
                      ) : (
                        <>
                          <div className="setup-label"><span>TONIGHT · PICK A SLOT</span><span className="setup-live"><i /> Dineout live</span></div>
                          <div className="setup-switch" role="group" aria-label="Time slot">
                            {dineoutDeal.slots.map((item) => <button key={item.id} type="button" aria-pressed={slotId === item.id} className={slotId === item.id ? "active" : ""} onClick={() => { setSlotId(item.id); setBooking(null); }}>{item.time}</button>)}
                          </div>
                          <div className="setup-switch" role="group" aria-label="Guests">
                            {[1, 2, 4].map((count) => <button key={count} type="button" aria-pressed={guests === count} className={guests === count ? "active" : ""} onClick={() => { setGuests(count); setBooking(null); }}>{count} guest{count > 1 ? "s" : ""}</button>)}
                          </div>
                          <div className="kit-preview">
                            <div className="kit-preview-icon"><UtensilsCrossed size={17} /></div>
                            <div className="kit-copy"><strong>{dineoutDeal.title}</strong><span>{dineoutDeal.restaurant} · {dineoutDeal.area} · {dineoutDeal.distance}m</span></div>
                            <strong className="kit-price">{money(bookingCost)}</strong>
                            <div className="kit-ingredients">{dineoutDeal.spread.map((item) => <span key={item}>{item}</span>)}</div>
                            <div className="kit-method">{booking ? <><CheckCircle2 size={13} /> Booked for {booking.time} · {booking.guests} guest{booking.guests > 1 ? "s" : ""} · {booking.id}{booking.fromWallet > 0 ? ` · ${money(booking.fromWallet)} paid from Mess Wallet` : ""}</> : <><Clock3 size={13} /> Free to book. Pay at the venue{walletForBooking > 0 ? `, minus ${money(walletForBooking)} from your Mess Wallet` : ""}.</>}</div>
                          </div>
                          {wallet > 0 && !booking && (
                            <label className="wallet-toggle"><input type="checkbox" checked={payFromWallet} onChange={(event) => setPayFromWallet(event.target.checked)} /><Wallet size={14} /><span>Pay {money(Math.min(wallet, bookingCost))} from Mess Wallet <small>balance {money(wallet)}</small></span></label>
                          )}
                        </>
                      )}
                    </div>
                  )}
                  <div className="stat-grid">
                    <div className="stat-card stat-butter"><span>Prep</span><strong>{isBuffet ? "Dine-in" : `${selectedDish.prep} min`}</strong></div>
                    <div className="stat-card stat-peach"><span>Protein</span><strong>{selectedDish.protein}g</strong></div>
                    <div className="stat-card stat-pink"><span>Distance</span><strong>{selectedShop.distance}m</strong></div>
                    <div className="stat-card stat-sky"><span>Bag spot</span><strong>{selectedDish.temp === "cold" ? "Last" : selectedDish.temp === "snack" ? "Middle" : "First"}</strong></div>
                  </div>
                </section>
              </div>
              <div className="detail-action-bar">
                <div className="action-price"><span>{cravePath === "make" && !isBuffet ? "Meal kit" : isBuffet ? `Pay at venue` : "Price"}</span><strong>{money(isBuffet ? bookingCost - (booking ? booking.fromWallet : walletForBooking) : cravePath === "make" ? (kit.available ? kit.price : selectedDish.price) : selectedDish.price)}</strong></div>
                {isBuffet ? (
                  <button className="glossy-button detail-add" type="button" disabled={!dineoutLive} onClick={addSelectedPath}>{!dineoutLive ? `Not bookable in ${location.pin}` : booking ? `Booked · ${booking.time}` : `Reserve ${slot.time} · ${guests} guest${guests > 1 ? "s" : ""}`} {booking ? <Check size={16} /> : <ArrowRight size={16} />}</button>
                ) : cravePath === "make" && (!kit.available || !instamartLive) ? (
                  <button className="glossy-button detail-add" type="button" onClick={() => choosePath("order")}>Order it instead · {money(selectedDish.price)} <ArrowRight size={16} /></button>
                ) : (
                  <button className="glossy-button detail-add" type="button" onClick={addSelectedPath}>{cravePath === "make" ? `Add kit · ${money(kit.available ? kit.price : 0)}` : `Add to bag · ${money(selectedDish.price)}`} {quantityOf(cravePath === "make" ? `kit-${selectedDish.id}-${hostelSetup}` : selectedDish.id) > 0 ? <b className="in-bag-count">{quantityOf(cravePath === "make" ? `kit-${selectedDish.id}-${hostelSetup}` : selectedDish.id)} in bag</b> : <ArrowRight size={16} />}</button>
                )}
              </div>
            </div>
          )}

          {screen === "streetcart" && (
            <div className="streetcart-screen">
              <div className="streetcart-scroll phone-scroll">
                {screenHeader(plan.streetCart ? `${plan.laneShops} SHOPS · ${plan.laneSpan}M LANE · 1 RIDER` : "ONE RIDER FOR NEARBY SHOPS", "StreetCart", "browse")}
                {!plan.streetCart ? (
                  <div className="empty-state">
                    <span><Navigation size={24} /></span>
                    <h3>{plan.shops.length === 1 ? `Add a second shop near ${plan.shops[0]!.name}` : "StreetCart starts with 2 shops"}</h3>
                    <p>Add dishes from two or more shops within {LANE_SPAN}m of each other. One rider picks them all up, and you pay one ₹{LANE_FEE} lane fee instead of ₹{SHOP_FEE} a shop.</p>
                    <button className="glossy-button" type="button" onClick={() => { setLaneOnly(plan.shops.length > 0); setBrowseMode("restaurant"); go("browse"); }}>{plan.shops.length > 0 ? "Shops on this lane" : "Browse shops"} <ArrowRight size={15} /></button>
                  </div>
                ) : (
                  <>
                    <div className="streetcart-map-card">
                      <div className="map-topline"><span><Navigation size={13} /> {plan.laneSpan}m food lane</span><span className="map-open"><i /> {plan.laneShops} shops in your bag</span></div>
                      <div className="lane-track" aria-label="Shops along the lane">
                        <div className="lane-track-line" />
                        {plan.pickup.map((shop, index) => {
                          const xs = plan.pickup.map((item) => item.laneX);
                          const left = plan.laneSpan ? ((shop.laneX - Math.min(...xs)) / plan.laneSpan) * 84 + 8 : 50;
                          return <div className={`lane-pin temp-${shop.temp}`} key={shop.id} style={{ left: `${left}%` }}><span>{index + 1}</span><strong>{shop.name}</strong><small>{shop.laneX - Math.min(...xs)}m</small></div>;
                        })}
                      </div>
                      <div className="map-foot"><span>Delivering to {location.label} · {location.pin}</span></div>
                    </div>
                    <div className="section-title-row streetcart-title"><div><span className="eyebrow">PICKUP ORDER · HOT FIRST, COLD LAST</span><h2>One route, fresher food</h2></div></div>
                    <div className="route-timeline">
                      <div className="timeline-line" />
                      {plan.pickup.map((shop, index) => (
                        <div className={`route-stop ${shop.temp === "cold" ? "cold-stop" : ""}`} key={shop.id}>
                          <span className={`timeline-number ${shop.temp === "hot" ? "hot" : shop.temp === "snack" ? "warm" : "cold"}`}>{index + 1}</span>
                          <div className="route-copy"><div><strong>{shop.name}</strong><small>Stop {index + 1} · {TEMP_LABEL[shop.temp]}</small></div><b>{shop.prep} min prep</b><p>{shop.lines.map((line) => `${line.name}${line.quantity > 1 ? ` ×${line.quantity}` : ""}`).join(", ")}</p></div>
                        </div>
                      ))}
                    </div>
                    {plan.shops.some((shop) => !shop.onLane) && <div className="gate-card off-lane"><span className="gate-lock">!</span><div><strong>{plan.shops.filter((shop) => !shop.onLane).map((shop) => shop.name).join(", ")} is off this lane</strong><p>It's more than {LANE_SPAN}m away, so it goes with its own rider and its own ₹{SHOP_FEE} fee.</p></div></div>}
                    <div className="fee-ledger">
                      <div className="ledger-head"><span className="eyebrow">DELIVERY FEES</span><strong>One lane. One rider.</strong></div>
                      <div className="ledger-comparison">
                        <div className="ledger-option separate"><span>{plan.shops.length} separate orders</span><strong>{plan.shops.length} × ₹{SHOP_FEE}</strong><b>{money(plan.separateFees)}</b></div>
                        <div className="ledger-arrow"><ArrowRight size={18} /></div>
                        <div className="ledger-option unified"><span>StreetCart</span><strong>₹{LANE_FEE} lane{plan.shops.length > plan.laneShops ? ` + ${plan.shops.length - plan.laneShops} × ₹${SHOP_FEE}` : ""}</strong><b>{money(plan.fees)}</b></div>
                      </div>
                      <div className="saving-ribbon"><Sparkles size={14} /> You save <strong>{money(plan.savings)}</strong> on delivery</div>
                    </div>
                    <div className="streetcart-actions">
                      <button className="match-secondary" type="button" onClick={() => { setLaneOnly(true); setBrowseMode("restaurant"); go("browse"); }}><Plus size={13} /> Add from another shop on this lane</button>
                      <button className="glossy-button streetcart-checkout" type="button" onClick={() => setCartOpen(true)}><Receipt size={16} /> See receipt · {money(payable)}</button>
                    </div>
                  </>
                )}
              </div>
              {bottomNav}
            </div>
          )}

          {screen === "dine" && (
            <div className="streetcart-screen">
              <div className="streetcart-scroll phone-scroll">
                {screenHeader(`${location.city.toUpperCase()} · ${location.pin}`, "Dineout & MessSkip")}
                <div className="browse-tools">
                  <div className="setup-switch two" role="tablist" aria-label="Dineout or MessSkip">
                    <button type="button" role="tab" aria-selected={dineTab === "dineout"} className={dineTab === "dineout" ? "active" : ""} onClick={() => setDineTab("dineout")}>Dineout tables</button>
                    <button type="button" role="tab" aria-selected={dineTab === "mess"} className={dineTab === "mess" ? "active" : ""} onClick={openMess}>MessSkip wallet{wallet > 0 ? ` · ${money(wallet)}` : ""}</button>
                  </div>
                </div>
                {dineTab === "dineout" ? (
                  <section className="dine-list">
                    {!dineoutLive && <div className="gate-card"><span className="gate-lock">↗</span><div><strong>Dineout booking isn't live in {location.pin} yet</strong><p>These places take walk-ins. In this demo, table booking works in Hyderabad 500007.</p></div><button type="button" onClick={() => setPlace("hyderabad")}>Switch to Hyderabad →</button></div>}
                    {cityDishes.filter((dish) => dish.category === "Buffet/Dineout").map((dish) => (
                      <button type="button" className="shop-card" key={dish.id} onClick={() => openDish(dish, "dineout")}>
                        <FoodImage dish={dish} />
                        <span className="shop-copy"><strong>{dish.name}</strong><small>{dish.restaurant} · {restaurantOf(dish).distance}m</small><span className="shop-meta"><span>{dish.description}</span></span><span className="shop-badges">{dineoutLive ? <em className="on-lane">Book in 1 tap</em> : <em className="dine">Walk-in only</em>}{wallet > 0 && dineoutLive && <em className="in-bag">Mess Wallet {money(wallet)} usable</em>}</span></span>
                        <ArrowRight size={15} />
                      </button>
                    ))}
                    <button type="button" className="lane-banner" onClick={() => { setCraveInput(HYD_BUFFET_REEL); go("crave"); }}><CirclePlay size={15} /><span><strong>Saw a buffet on a Reel?</strong><small>Paste it in CraveLink. If it's near you, the table is one tap away.</small></span><ArrowRight size={15} /></button>
                  </section>
                ) : (
                  <section className="mess-section">
                    <div className="wallet-card">
                      <div><span className="eyebrow">MESS WALLET</span><strong>{money(wallet)}</strong><small>Spend it at checkout or on a Dineout table.</small></div>
                      <Wallet size={26} />
                    </div>
                    <div className="streetcart-map-card">
                      <div className="map-topline"><span><Camera size={13} /> This week's mess menu</span><span className="map-open"><i /> {messMenu ? `${messMenu.days.length} days` : "Not read"}</span></div>
                      <div className="quick-actions">
                        <button type="button" onClick={() => menuInputRef.current?.click()}><ImagePlus size={14} /> {readingMenu ? "Reading…" : "Upload menu photo"}</button>
                        <button type="button" className="streetcart-chip" onClick={() => readMenuImage("/mess/sample-menu.png", "Sample menu photo read")}><Sparkles size={13} /> Read sample photo</button>
                      </div>
                      <input ref={menuInputRef} className="visually-hidden" type="file" accept="image/*" aria-label="Upload a mess menu photo" onChange={(event) => { handleMenuPhoto(event.target.files?.[0]); event.target.value = ""; }} />
                    </div>
                    {messMenu && rebate && (
                      <>
                        <div className="setup-label mess-rule"><span>HOSTEL REBATE RULE</span><span className="setup-live"><i /> cutoff {messMenu.cutoffHour % 12 || 12} {messMenu.cutoffHour >= 12 ? "PM" : "AM"} the day before · next in {countdown(rebate.nextCutoff, new Date(now))}</span></div>
                        <div className="setup-switch" role="group" aria-label="Hostel rebate rule">
                          {rebatePolicies.map((option) => <button key={option.id} type="button" aria-pressed={policy === option.id} className={policy === option.id ? "active" : ""} onClick={() => setPolicy(option.id)}>{option.label}</button>)}
                        </div>
                        <div className="section-title-row"><div><span className="eyebrow">WEEK OF {shortDate(messMenu.days[0]!.date).toUpperCase()} · TAP TO SKIP</span><h2>Your mess week</h2></div></div>
                        <div className="mess-calendar" role="group" aria-label="Mess meals this week">
                          {messMenu.days.map((day, index) => {
                            const slots = mealSlots(messMenu).filter((item) => item.dayIndex === index);
                            const keys = slots.map((item) => item.key);
                            return (
                              <div className="cal-day" key={day.day}>
                                <button type="button" className={`cal-head ${keys.every((key) => skippedMeals.includes(key)) ? "all" : ""}`} aria-label={`Skip all of ${shortDate(day.date)}`} onClick={() => toggleMeals(keys)}><b>{day.day.slice(0, 3)}</b><small>{day.date.getDate()}</small></button>
                                {slots.map((item) => {
                                  const skipped = skippedMeals.includes(item.key);
                                  const paid = rebate.claimable.some((claim) => claim.key === item.key);
                                  const missed = item.cutoff.getTime() <= now;
                                  return (
                                    <button key={item.key} type="button" aria-pressed={skipped} className={`cal-cell ${skipped ? (paid ? "paid" : "unpaid") : ""} ${missed ? "missed" : ""}`} title={`${item.meal}: ${item.dish}`} aria-label={`${skipped ? "Eat" : "Skip"} ${item.meal} on ${shortDate(item.date)}: ${item.dish}`} onClick={() => toggleMeals([item.key])}>
                                      <small>{item.meal === "Lunch" ? "L" : "D"}</small>
                                      <span>{item.dish}</span>
                                      {skipped && <i>{paid ? <Check size={10} /> : "–"}</i>}
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                        <div className="mess-legend"><span><i className="paid" /> Skipped, rebated</span><span><i className="unpaid" /> Skipped, rule won't pay</span><span><i className="missed" /> Past cutoff</span></div>
                        <div className="mess-counter">
                          <span>{rebate.claimable.length} meal{rebate.claimable.length === 1 ? "" : "s"} skipped × {money(messMenu.rate)}/meal</span>
                          <strong>= {money(rebate.amount)} Mess Wallet credit</strong>
                          <small>{rebate.note}</small>
                        </div>
                        <button className="glossy-button mess-apply" type="button" disabled={pendingCredit <= 0} onClick={() => applyCredit()}>{pendingCredit > 0 ? <>Apply {money(pendingCredit)} Mess Credit to Wallet <ArrowRight size={15} /></> : creditedAmount > 0 ? <>Credit applied <Check size={15} /></> : "Tap meals to skip first"}</button>
                        {rebate.claimable.length > 0 && <button type="button" className="text-action mess-copy" onClick={copyRequest}><Copy size={12} /> Copy the rebate request for the mess office</button>}
                        {wallet > 0 && (
                          <section className="streetcart-order-list">
                            <div className="section-title-row"><div><span className="eyebrow">PAID FROM YOUR WALLET · NO SWIGGY DISCOUNT NEEDED</span><h2>Spend {money(wallet)}</h2></div></div>
                            {dineoutLive && (
                              <button type="button" className="shop-card" onClick={() => openDish(dishesIn("hyderabad").find((dish) => dish.id === dineoutDeal.dishId)!, "dineout")}>
                                <FoodImage dish={{ image: "/food/thali.webp", emoji: "🍽️", name: dineoutDeal.title }} />
                                <span className="shop-copy"><strong>{dineoutDeal.title}</strong><small>{dineoutDeal.restaurant} · {wallet >= dineoutDeal.price ? "fully covered by your wallet" : `wallet covers ${money(wallet)}`}</small></span>
                                <ArrowRight size={15} />
                              </button>
                            )}
                            {walletPicks.map((dish) => (
                              <div className="bundle-row" key={dish.id}>
                                <span className="bundle-number number-1"><Wallet size={10} /></span>
                                <FoodImage dish={dish} />
                                <div className="bundle-copy"><strong>{dish.name}</strong><small>{dish.restaurant} · {money(dish.price)}</small></div>
                                <button type="button" className="quick-add" aria-label={`Add ${dish.name} to your bag`} onClick={() => addDish(dish)}><Plus size={17} /></button>
                              </div>
                            ))}
                          </section>
                        )}
                      </>
                    )}
                  </section>
                )}
              </div>
              {bottomNav}
            </div>
          )}
        </section>

        <aside className={`inspector-panel ${inspectorOpen ? "visible" : ""}`} aria-label="MCP demo and scenarios" aria-hidden={!inspectorOpen}>
          <div className="inspector-header"><div><span className="eyebrow">WALKTHROUGH MODE</span><h2><Activity size={17} /> MCP Demo &amp; Scenarios</h2></div><button type="button" aria-label="Close MCP inspector" onClick={() => setInspectorOpen(false)}><X size={18} /></button></div>
          <div className="simulated-badge"><span><i /> {mcpLive ? "Live Swiggy MCP bridge" : "Interactive demo bridge"}</span><small>{mcpLive ? "Search calls answered by Swiggy · carts stay local" : "Sandbox · add a Swiggy MCP token to go live"}</small></div>
          <div className="scenario-section"><div className="inspector-section-title"><span>ONE-CLICK SCENARIOS</span><span>5</span></div>
            <button type="button" className="scenario-card" onClick={() => runScenario(1)}><span className="scenario-number orange">01</span><span><strong>Reel → Diu 362520</strong><small>Hyderabad buffet Reel · closest local match</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(2)}><span className="scenario-number sage">02</span><span><strong>Photo → Kettle kit · Bengaluru</strong><small>Hakka Noodles · kettle-only kit on Instamart</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(3)}><span className="scenario-number pink">03</span><span><strong>Auto-fill 3-shop sample</strong><small>Fills the bag from 3 Diu shops · StreetCart receipt</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(4)}><span className="scenario-number orange"><Zap size={14} /></span><span><strong>Hyderabad Dineout Buffet</strong><small>500007 · exact spot · ₹299 table in 1 tap</small></span><ArrowRight size={15} /></button>
            <button type="button" className="scenario-card" onClick={() => runScenario(5)}><span className="scenario-number sage"><Receipt size={14} /></span><span><strong>MessSkip → Wallet → Buffet</strong><small>Skip 4 meals · credit lands · pays the table</small></span><ArrowRight size={15} /></button>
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
          <div className="inspector-footnote"><span>✦</span> Prototype only · tool names follow Swiggy's MCP reference; answers are simulated unless a Swiggy token is set.</div>
        </aside>
      </div>

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent side="bottom" className="cart-sheet-content">
          <SheetHeader className="cart-sheet-header">
            <span className="eyebrow">{placed ? `ORDER ${placed.id}` : plan.streetCart ? `STREETCART · ${plan.laneShops} SHOPS · 1 RIDER` : `YOUR BAG · ${location.pin}`}</span>
            <SheetTitle>{placed ? "Your rider is on the way" : cart.length === 0 ? "Your bag is empty" : "Receipt"}</SheetTitle>
            <SheetDescription>{placed ? (placed.streetCart ? "One rider, one route across the lane." : "Rider dispatched.") : `Delivering to ${location.label} · ${location.pin}`}</SheetDescription>
          </SheetHeader>
          {placed ? (
            <div className="dispatch-confirmation">
              <div className="dispatch-icon"><CheckCircle2 size={29} /></div>
              <span className="dispatch-kicker">ORDER {placed.id}</span>
              <h3>Rider dispatched</h3>
              <p>Pickup order: {placed.pickup.join(" → ")}{placed.coldLast ? ". The cold one is picked up last." : "."}</p>
              <div className="dispatch-route"><span><Check size={13} /> Order confirmed</span><span><Navigation size={13} /> {placed.streetCart ? `${placed.shops} shops · one lane route` : "Direct route"}</span><span><Clock3 size={13} /> Estimated handoff · {placed.streetCart ? 22 : 16} min</span></div>
              <strong className="dispatch-total">Paid {money(placed.total)}{placed.credit > 0 ? ` · ${money(placed.credit)} from Mess Wallet` : ""}</strong>
              <button className="text-action" type="button" onClick={() => { setPlaced(null); setCartOpen(false); go("browse"); }}>Order something else <ArrowRight size={12} /></button>
            </div>
          ) : cart.length === 0 ? (
            <div className="cart-empty"><span><ShoppingBag size={26} /></span><h3>Your bag is empty</h3><p>Add dishes from one shop, or mix two or three shops on the same lane for one delivery fee.</p><button className="glossy-button" type="button" onClick={() => { setCartOpen(false); setBrowseMode("dish"); go("browse"); }}>Browse Dishes <ArrowRight size={15} /></button></div>
          ) : (
            <div className="receipt">
              {(plan.streetCart ? [...plan.pickup, ...plan.shops.filter((shop) => !shop.onLane)] : plan.shops).map((shop) => (
                <div className="receipt-shop" key={shop.id}>
                  <div className="receipt-shop-head"><strong>{shop.name}</strong><small>{plan.streetCart ? (shop.onLane ? `Stop ${plan.pickup.findIndex((item) => item.id === shop.id) + 1} of ${plan.laneShops}` : "Own rider · off lane") : `${restaurantsIn(locationId).find((item) => item.id === shop.id)?.distance ?? 0}m away`}</small></div>
                  {shop.lines.map((line) => (
                    <div className="receipt-line" key={line.id}>
                      <span className="receipt-name">{line.name}<small>{money(line.price)} each</small></span>
                      <span className="receipt-qty"><button type="button" aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.id, -1)}><Minus size={11} /></button><b>{line.quantity}</b><button type="button" aria-label={`Add one more ${line.name}`} onClick={() => changeQuantity(line.id, 1)}><Plus size={11} /></button></span>
                      <span className="receipt-amount">{money(line.price * line.quantity)}</span>
                      <button type="button" className="receipt-remove" aria-label={`Remove ${line.name} from bag`} onClick={() => removeLine(line.id)}><Trash2 size={12} /></button>
                    </div>
                  ))}
                  <div className="receipt-row sub"><span>Shop subtotal</span><span>{money(shop.subtotal)}</span></div>
                </div>
              ))}
              {kitLines.length > 0 && (
                <div className="receipt-shop">
                  <div className="receipt-shop-head"><strong>Instamart kits</strong><small>Delivered separately</small></div>
                  {kitLines.map((line) => (
                    <div className="receipt-line" key={line.id}>
                      <span className="receipt-name">{line.name}<small>{money(line.price)} each</small></span>
                      <span className="receipt-qty"><button type="button" aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.id, -1)}><Minus size={11} /></button><b>{line.quantity}</b><button type="button" aria-label={`Add one more ${line.name}`} onClick={() => changeQuantity(line.id, 1)}><Plus size={11} /></button></span>
                      <span className="receipt-amount">{money(line.price * line.quantity)}</span>
                      <button type="button" className="receipt-remove" aria-label={`Remove ${line.name} from bag`} onClick={() => removeLine(line.id)}><Trash2 size={12} /></button>
                    </div>
                  ))}
                </div>
              )}
              <div className="receipt-totals">
                <div className="receipt-row"><span>Items</span><span>{money(plan.subtotal + kitTotal)}</span></div>
                {plan.shops.length > 1 ? (
                  <>
                    <div className="receipt-row strike"><span>{plan.shops.length} separate delivery fees ({plan.shops.length} × ₹{SHOP_FEE})</span><s>{money(plan.separateFees)}</s></div>
                    <div className="receipt-row"><span>{plan.streetCart ? `1 StreetCart lane fee${plan.shops.length > plan.laneShops ? ` + ${plan.shops.length - plan.laneShops} off-lane` : ""}` : "Delivery fees"}</span><span>{money(plan.fees)}</span></div>
                    {plan.savings > 0 && <div className="receipt-row save"><span>StreetCart saving</span><span>−{money(plan.savings)}</span></div>}
                  </>
                ) : plan.shops.length === 1 ? (
                  <div className="receipt-row"><span>Delivery fee</span><span>{money(plan.fees)}</span></div>
                ) : null}
                {wallet > 0 && (
                  <label className="wallet-toggle"><input type="checkbox" checked={useWallet} onChange={(event) => setUseWallet(event.target.checked)} /><Wallet size={14} /><span>Use Mess Wallet <small>balance {money(wallet)}</small></span></label>
                )}
                {walletUse > 0 && <div className="receipt-row save"><span>Mess Credit applied</span><span>−{money(walletUse)}</span></div>}
                <div className="receipt-row total"><span>To pay</span><span>{money(payable)}</span></div>
              </div>
              {plan.shops.length > 0 && (
                <button type="button" className="match-secondary" onClick={() => { setCartOpen(false); setLaneOnly(true); setBrowseMode("restaurant"); go("browse"); }}><Plus size={13} /> Add from another shop on this lane</button>
              )}
              {plan.streetCart && <button type="button" className="text-action" onClick={() => { setCartOpen(false); go("streetcart"); }}>See the StreetCart route <ArrowRight size={12} /></button>}
              <button className="glossy-button checkout-button" type="button" onClick={placeOrder}>Place Order <ArrowRight size={16} /> <strong>{money(payable)}</strong></button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {toastMessage && <div className="toast-message" role="status"><CheckCircle2 size={15} /><span>{toastMessage}</span><button type="button" aria-label="Dismiss message" onClick={() => setToastMessage("")}><X size={13} /></button></div>}
    </main>
  );
}
