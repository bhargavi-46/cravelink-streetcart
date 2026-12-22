"use client";

/* Date.now() runs only inside event handlers and effects, never while rendering, so this rule is off for this file. */
/* eslint-disable react-hooks/purity */
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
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
  MoreHorizontal,
  Navigation,
  Plus,
  Receipt,
  Route,
  Search,
  ShoppingBag,
  Smartphone,
  Square,
  Star,
  Sun,
  Trash2,
  UtensilsCrossed,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type ClipboardEvent, type ReactNode } from "react";
import { isDineoutLive, isInstamartLive, type HostelSetup, type LocationPin } from "@/lib/lovable/cravelink-rules";
import { readCraving, type CraveSignal } from "@/lib/lovable/crave-parse";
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
import { bestDish, bookable, findDishes } from "@/lib/lovable/match";
import { LANE_FEE, LANE_SPAN, SHOP_FEE, planCart, type PlanLine } from "@/lib/lovable/streetcart";
import { Drawer } from "./drawer";

type Screen = "home" | "crave" | "browse" | "detail" | "streetcart" | "dine";
type CravePath = "order" | "make" | "dineout";
type Endpoint = "food" | "im" | "dineout";
type BrowseMode = "dish" | "restaurant";
type DineTab = "dineout" | "mess";

/** One thing in the bag: a dish from a shop, or an Instamart kit. */
type CartLine = PlanLine & { image: string; emoji: string; kind: "food" | "kit" };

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
  /** What the student typed or pasted, or the photo's name. */
  input: string;
  /** The phrases a dish was found for. */
  asked: string[];
  picks: Dish[];
  /** True when nothing matched and the picks are simply what is close by. */
  guessed: boolean;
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
  { id: "no-stove", label: "No stove" },
  { id: "kettle", label: "Kettle only" },
  { id: "full-kitchen", label: "Full kitchen" },
];

const endpointUrl: Record<Endpoint, string> = {
  food: "mcp.swiggy.com/food",
  im: "mcp.swiggy.com/im",
  dineout: "mcp.swiggy.com/dineout",
};

const TEMP_LABEL: Record<Temp, string> = { hot: "Hot main, picked up first", snack: "Snack", cold: "Cold, picked up last" };
const CATEGORY_LABEL: Record<Category | "All", string> = { All: "All", Biryani: "Biryani", Momos: "Momos", Pizza: "Pizza", "Rolls & Bowls": "Rolls & bowls", "Shakes & Desserts": "Shakes & desserts", "Buffet/Dineout": "Buffets" };

const SCENARIOS = [
  { n: 1, title: "Reel → Diu 362520", desc: "Hyderabad buffet Reel, closest local match" },
  { n: 2, title: "Photo → kettle kit in Bengaluru", desc: "Hakka noodles, kettle-only kit on Instamart" },
  { n: 3, title: "Fill a 3-shop bag", desc: "Three Diu shops, one StreetCart rider" },
  { n: 4, title: "Hyderabad Dineout buffet", desc: "500007, exact spot, ₹299 table in one tap" },
  { n: 5, title: "MessSkip → wallet → buffet", desc: "Skip 4 meals, the credit pays for the table" },
] as const;

type Place = { id: CityId; label: string; short: string; pin: LocationPin; detail: string; city: string; landmark: string; lat: number; lng: number };

const locations: Place[] = [
  { id: "diu", label: "Diu Campus", short: "Diu", pin: "362520", detail: "Campus Gate, Diu", city: "Diu", landmark: "Campus Gate", lat: 20.7144, lng: 70.9874 },
  { id: "bengaluru", label: "Koramangala", short: "Koramangala", pin: "560034", detail: "5th Block, Bengaluru", city: "Bengaluru", landmark: "5th Block", lat: 12.9352, lng: 77.6245 },
  { id: "hyderabad", label: "Habsiguda", short: "Habsiguda", pin: "500007", detail: "Habsiguda X Roads, Hyderabad", city: "Hyderabad", landmark: "Habsiguda X Roads", lat: 17.4062, lng: 78.5434 },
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

function money(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

/** "A", "A and B", "A, B and C". */
function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

function toItem(dish: Dish): CartLine {
  const shop = restaurantOf(dish);
  return { id: dish.id, name: dish.name, restaurantId: shop.id, restaurant: shop.name, laneX: shop.laneX, price: dish.price, quantity: 1, temp: dish.temp, prep: dish.prep, image: dish.image, emoji: dish.emoji, kind: "food" };
}

/** The look is kept on <html data-theme>, set before the first paint, so this reads it from there. */
const watchTheme = (callback: () => void) => {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};
function useTheme() {
  const dark = useSyncExternalStore(watchTheme, () => document.documentElement.dataset.theme === "dark", () => false);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("cravelink.theme", next);
    } catch {
      /* storage off */
    }
  };
  return [dark, flip] as const;
}

function FoodImage({ dish, className = "", eager = false }: { dish: { image: string; emoji: string; name: string }; className?: string; eager?: boolean }) {
  return (
    <div className={`ck-img ${className}`}>
      <span className="ck-img-fallback" aria-hidden="true">{dish.emoji}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- local photos, some uploaded as data URLs */}
      <img src={dish.image} alt="" loading={eager ? "eager" : "lazy"} onError={(event) => { event.currentTarget.style.display = "none"; }} />
    </div>
  );
}

function VegMark({ veg }: { veg: boolean }) {
  return <span className={`ck-veg ${veg ? "is-veg" : "is-nonveg"}`} role="img" aria-label={veg ? "Veg" : "Non-veg"}><i /></span>;
}

/** Two to four choices in a pill; the chosen one turns solid. */
function Segmented<T extends string | number>({ value, options, onChange, label, fill = false }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (value: T) => void; label: string; fill?: boolean }) {
  return (
    <div className={`ck-seg ${fill ? "is-fill" : ""}`} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={String(option.id)} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>{option.label}</button>
      ))}
    </div>
  );
}

export function CraveApp() {
  const [screen, setScreen] = useState<Screen>("home");
  const [backTo, setBackTo] = useState<Screen>("home");
  const [locationId, setLocationId] = useState<CityId>("diu");
  const location = placeOf(locationId);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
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
  const [phoneView, setPhoneView] = useState(false);
  const [mcpLive, setMcpLive] = useState(false);
  const [frameEl, setFrameEl] = useState<HTMLDivElement | null>(null);
  const [dark, flipTheme] = useTheme();
  const menuInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const rpcCounter = useRef(0);
  const lastSignalRef = useRef<{ signal: CraveSignal; input: string } | null>(null);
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
  const messSlots = messMenu ? mealSlots(messMenu) : [];

  /** One dish from each shop in turn, so the home page isn't three biryanis in a row. */
  const popular = useMemo(() => {
    const byShop = new Map<string, Dish[]>();
    for (const dish of cityDishes) if (dish.category !== "Buffet/Dineout") byShop.set(dish.restaurantId, [...(byShop.get(dish.restaurantId) ?? []), dish]);
    const lists = [...byShop.values()];
    const out: Dish[] = [];
    for (let i = 0; out.length < 8 && lists.some((list) => list[i]); i++) for (const list of lists) if (list[i] && out.length < 8) out.push(list[i]!);
    return out;
  }, [cityDishes]);
  const heroDishes = useMemo(() => CATEGORIES.map((item) => cityDishes.find((dish) => dish.category === item)).filter((dish): dish is Dish => Boolean(dish)), [cityDishes]);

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
  const filtersOn = category !== "All" || vegFilter !== "all" || priceCap > 0 || quickOnly || browseQuery.length > 0;

  const placeMatches = useMemo(() => {
    const words = locationQuery.trim().toLowerCase();
    return locations.filter((place) => !words || `${place.label} ${place.detail} ${place.city} ${place.pin}`.toLowerCase().includes(words));
  }, [locationQuery]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    scrollRef.current?.scrollTo({ top: 0 });
  }, [screen]);

  useEffect(() => {
    fetch("/api/mcp")
      .then((response) => response.json() as Promise<{ live?: boolean }>)
      .then((status) => {
        liveRef.current = Boolean(status.live);
        setMcpLive(Boolean(status.live));
      })
      .catch(() => undefined);
    // The saved layout is read after the first paint, so the server and browser render the same page.
    void Promise.resolve().then(() => {
      try {
        if (window.localStorage.getItem("cravelink.view") === "phone") setPhoneView(true);
      } catch {
        /* first visit */
      }
      setNow(Date.now());
    });
  }, []);

  useEffect(() => {
    if (screen !== "dine" || dineTab !== "mess") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [screen, dineTab]);

  useEffect(() => {
    if (!menuOpen) return;
    const away = (event: PointerEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!inspectorOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector(".ck-drawer")) setInspectorOpen(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [inspectorOpen]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(""), 3600);
  };

  const go = (next: Screen) => {
    setBackTo(screen === "detail" ? backTo : screen);
    setScreen(next);
    setMenuOpen(false);
    setOpenShop(null);
  };

  const togglePhoneView = () => {
    const next = !phoneView;
    setPhoneView(next);
    setMenuOpen(false);
    try {
      window.localStorage.setItem("cravelink.view", next ? "phone" : "web");
    } catch {
      /* storage off */
    }
  };

  /** Beside the app on wide screens; over it, and closed after a scenario, on narrow ones. */
  const panelDocked = () => window.matchMedia("(min-width: 1100px)").matches;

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
      if (!quiet) showToast(`Bag cleared: shops in ${placeOf(next).city} deliver from a different lane`);
    }
    setLocationId(next);
    setLocationOpen(false);
    setOpenShop(null);
    setLaneOnly(false);
    setBooking(null);
    setPlaced(null);
    if (quiet) return;
    appendTraceBatch(serviceCalls(placeOf(next)));
    showToast(`Delivering to ${placeOf(next).label}, ${placeOf(next).pin}`);
  };

  /** Moves to another city and keeps the same kind of dish on screen. */
  const switchKeepingDish = (next: CityId) => {
    const nextPlace = placeOf(next);
    const twin = dishesIn(next).find((dish) => dish.kit === selectedDish.kit) ?? (selectedDish.keys[0] ? bestDish(selectedDish.keys[0], next, nextPlace.pin) : null);
    setPlace(next);
    if (twin) setSelectedId(twin.id);
  };

  const addItem = (item: CartLine, quiet = false) => {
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

  const dineoutCalls = (place: Place): TraceCall[] => [
    { endpoint: "dineout", tool: "get_restaurant_details", input: { restaurantId: dineoutDeal.restaurantId, ...geo(place) }, output: { name: dineoutDeal.restaurant, locality: dineoutDeal.area, distance_m: dineoutDeal.distance, offer: dineoutDeal.title } },
    {
      endpoint: "dineout",
      tool: "get_available_slots",
      input: { restaurantId: dineoutDeal.restaurantId, date: new Date().toISOString().slice(0, 10), ...geo(place) },
      output: { slots: dineoutDeal.slots.map((item) => ({ slotId: item.id, displayTime: item.time, slotGroupName: "Dinner", deals: [{ itemId: dineoutDeal.itemId, title: dineoutDeal.title, isFree: true, displayFee: "Pay ₹299 a guest at the venue" }] })) },
    },
  ];

  const openDish = (dish: Dish, path: CravePath = dish.category === "Buffet/Dineout" ? "dineout" : "order") => {
    setSelectedId(dish.id);
    setCravePath(path);
    go("detail");
    appendTraceBatch([
      { endpoint: "food", tool: "search_menu", input: { query: dish.name, restaurantIdOfAddedItem: dish.restaurantId, ...geo(location) }, output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: dish.veg }] } },
      ...(path === "dineout" && isDineoutLive(location.pin) ? dineoutCalls(location) : []),
    ]);
  };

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
    showToast(fromWallet > 0 ? `Table booked for ${slot.time}, ${money(fromWallet)} paid from your Mess Wallet` : `Table for ${guests} booked at ${slot.time}, ${dineoutDeal.restaurant}`);
  };

  /** True when a craving names a dish we can find on this lane, or a city. */
  const canMatch = (signal: CraveSignal) => signal.city !== null || findDishes(signal.words, locationId, location.pin).picks.length > 0;

  /** Reads a craving and lays out what it found: the dish words, the city check, and the dishes that match. */
  const matchCraving = (signal: CraveSignal, placeId: CityId, how: string, input: string) => {
    const here = placeOf(placeId);
    const spotted = signal.city as CityId | null;
    const elsewhere = spotted !== null && spotted !== placeId ? { area: signal.area ?? placeOf(spotted).city, city: spotted } : null;
    lastSignalRef.current = { signal, input };
    const found = findDishes(signal.words, placeId, here.pin);
    const picks = found.picks.length ? found.picks : dishesIn(placeId).filter((dish) => bookable(dish, here.pin)).slice(0, 3);
    setCraveResult({ signal, how, input, asked: found.asked, picks, guessed: found.picks.length === 0, exact: spotted === placeId, elsewhere });
    setScreen("crave");
    appendTraceBatch([
      { endpoint: "food", tool: "search_restaurants", input: { query: signal.words.slice(0, 60) || picks[0]!.name, ...geo(here) }, output: { best_match: picks[0]!.name, restaurant: picks[0]!.restaurant, spotted_in: signal.area ?? "not stated", exact_spot: spotted === placeId } },
      ...picks.map((dish): TraceCall => ({ endpoint: "food", tool: "search_menu", input: { query: dish.name, restaurantIdOfAddedItem: dish.restaurantId, ...geo(here) }, output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: dish.veg }] } })),
      ...(signal.buffet && isDineoutLive(here.pin) ? dineoutCalls(here) : []),
    ]);
    showToast(elsewhere ? `Spotted in ${elsewhere.area}. Closest match in ${here.city}` : spotted === placeId ? `Exact spot: ${picks[0]!.restaurant}, ${here.city}` : `Found ${listNames(picks.map((dish) => dish.name))}`);
  };

  /** Adds every matched dish at once; from two shops on one lane, that is a StreetCart. */
  const addAllPicks = (picks: Dish[]) => {
    const food = picks.filter((dish) => dish.category !== "Buffet/Dineout");
    food.forEach((dish) => addDish(dish, true));
    const shops = new Set(food.map((dish) => dish.restaurantId)).size;
    showToast(shops > 1 ? `${plural(food.length, "dish", "dishes")} from ${shops} shops, one StreetCart rider` : `${plural(food.length, "dish", "dishes")} added to your bag`);
    if (shops > 1) go("streetcart");
  };

  const submitCraving = (value = craveInput) => {
    const typed = value.trim();
    const query = typed || (photoName ? photoName.replace(/[-_.]/g, " ") : "");
    if (!query) {
      showToast("Paste a Reel link, add a food photo, or type what you want.");
      searchInputRef.current?.focus();
      return;
    }
    const signal = readCraving(query);
    const how = signal.source === "reel" ? "Reel" : signal.source === "shorts" ? "Short" : typed ? "Craving" : "Photo";
    if (canMatch(signal)) {
      matchCraving(signal, locationId, how, typed || photoName);
      return;
    }
    if (signal.source !== "text") {
      showToast(`Reading the ${how === "Short" ? "Short" : "post"}’s title and caption…`);
      fetch(`/api/link?url=${encodeURIComponent(typed)}`)
        .then(async (response) => {
          const info = (await response.json()) as { title?: string; text?: string; error?: string };
          if (!response.ok) throw new Error(info.error ?? "unreadable");
          return info;
        })
        .then((info) => {
          const read = readCraving(`${info.title ?? ""} ${info.text ?? ""} ${query}`);
          if (canMatch(read)) matchCraving(read, locationId, how, typed);
          else showToast(`“${(info.title ?? "This post").slice(0, 60)}” doesn’t name a dish. Add one word, like momos or biryani.`);
        })
        .catch((problem: Error) => showToast(`${problem.message === "unreadable" ? "Couldn’t read that link" : problem.message}. Add a word from its caption, like momos or buffet.`));
      return;
    }
    showToast("Nothing on this lane matches that yet. Try biryani, momos, pizza, noodles, shake or buffet.");
    searchInputRef.current?.focus();
  };

  const startVoiceCapture = () => {
    const speechWindow = window as SpeechWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast("This browser can’t listen. Use Chrome, or type it.");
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
      showToast("Couldn’t hear that clearly. Type it instead.");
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
      showToast("Photo added. Reading any dish name or price on it…");
      const timeout = new Promise<string>((resolve) => window.setTimeout(() => resolve(""), 25000));
      Promise.race([readPhotoText(dataUrl).catch(() => ""), timeout]).then((text) => {
        setReadingPhoto(false);
        const signal = readCraving(`${text} ${nameWords}`);
        if (!canMatch(signal)) {
          showToast("No dish name found on this photo. Type one word, like momos or pizza, then press Find it.");
          searchInputRef.current?.focus();
          return;
        }
        matchCraving(signal, locationId, "Photo", file.name);
      });
    };
    reader.readAsDataURL(file);
  };

  const pasteLink = async () => {
    const pasted = (await navigator.clipboard?.readText?.().catch(() => "")) ?? "";
    const link = /https?:\/\//.test(pasted) ? pasted.trim() : MOMO_SHAKE_REEL;
    setCraveInput(link);
    showToast(link === MOMO_SHAKE_REEL ? "No link on your clipboard, so here’s a sample Reel. Press Find it." : "Link pasted. Press Find it.");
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
    if (cravePath === "dineout" || isBuffet) {
      if (booking) showToast(`Already booked for ${booking.time}, ${booking.id}`);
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
    showToast(`${how}: ${menu.days.length} days read, ${flagged.length} meals you’d likely skip are ticked`);
    return true;
  };

  const openMess = () => {
    setDineTab("mess");
    if (screen !== "dine") go("dine");
    if (!messMenu) loadMenu(SAMPLE_MENU_TEXT, "Sample hostel menu loaded");
  };

  const openDine = (tab: DineTab) => {
    if (tab === "mess") openMess();
    else {
      setDineTab("dineout");
      go("dine");
    }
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
      showToast("Couldn’t find day-wise lunch and dinner rows on that photo. Try a straighter, closer shot.");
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
      .then(() => showToast("Rebate request copied. Paste it into the hostel form or an email."))
      .catch(() => showToast("Copying isn’t allowed here. Select the request text instead."));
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
    showToast(`${money(amount)} Mess Credit added. Wallet now ${money(wallet + amount)}`);
  };

  const runScenario = (number: 1 | 2 | 3 | 4 | 5, fromPanel = true) => {
    if (fromPanel && !panelDocked()) setInspectorOpen(false);
    setPhotoPreview("");
    setPhotoName("");
    setCartOpen(false);
    if (number === 1 || number === 4) {
      const placeId: CityId = number === 1 ? "diu" : "hyderabad";
      setPlace(placeId, true);
      setCraveInput(HYD_BUFFET_REEL);
      appendTraceBatch(serviceCalls(placeOf(placeId)));
      matchCraving(readCraving(HYD_BUFFET_REEL), placeId, "Reel", HYD_BUFFET_REEL);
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
      setBackTo("home");
      setScreen("detail");
      const noodles = dishesIn("bengaluru").find((dish) => dish.id === "blr-hakka-noodles")!;
      const kettle = kitFor(noodles, "kettle");
      appendTraceBatch([
        ...serviceCalls(bengaluru),
        { endpoint: "im", tool: "search_products", input: { query: "hakka noodles kettle kit", ...geo(bengaluru) }, output: kettle.available ? { kit: kettle.title, items: kettle.items, price_inr: kettle.price } : {} },
      ]);
      showToast("Photo matched Hakka Noodles: kettle-only kit in Bengaluru 560034");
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
      showToast(`Sample bag: 3 shops, 1 rider, ${money(sampled.savings)} saved on delivery`);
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

  /* ───────────── Pieces used on several screens ───────────── */

  const here: Screen = screen === "detail" ? backTo : screen;
  const tabs = [
    { id: "find", label: "Find", icon: Search, on: here === "home" || here === "crave", go: () => go("home") },
    { id: "browse", label: "Browse", icon: LayoutGrid, on: here === "browse", go: () => go("browse") },
    { id: "street", label: "StreetCart", icon: Route, on: here === "streetcart", go: () => go("streetcart") },
    { id: "dine", label: "Dine & Mess", icon: UtensilsCrossed, on: here === "dine", go: () => go("dine") },
  ];

  const addControl = (dish: Dish) => {
    if (dish.category === "Buffet/Dineout") return <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => openDish(dish, "dineout")}>Book</button>;
    const qty = quantityOf(dish.id);
    if (qty > 0)
      return (
        <span className="ck-stepper" role="group" aria-label={`${dish.name}, ${qty} in your bag`}>
          <button type="button" aria-label={`Remove one ${dish.name}`} onClick={() => changeQuantity(dish.id, -1)}><Minus size={16} aria-hidden /></button>
          <b className="tnum">{qty}</b>
          <button type="button" aria-label={`Add one more ${dish.name}`} onClick={() => addDish(dish)}><Plus size={16} aria-hidden /></button>
        </span>
      );
    return <button type="button" className="ck-add" aria-label={`Add ${dish.name} to your bag`} onClick={() => addDish(dish)}><Plus size={16} aria-hidden /> Add</button>;
  };

  const dishCard = (dish: Dish) => (
    <li className="ck-card" key={dish.id}>
      <button type="button" className="ck-card-media" tabIndex={-1} aria-hidden onClick={() => openDish(dish)}>
        <FoodImage dish={dish} />
        {dish.category === "Buffet/Dineout" ? <span className="ck-card-badge">Dine-in</span> : <span className="ck-card-badge"><Clock3 size={13} aria-hidden /> {dish.prep} min</span>}
      </button>
      <div className="ck-card-body">
        <button type="button" className="ck-card-name" onClick={() => openDish(dish)}><VegMark veg={dish.veg} /><span>{dish.name}</span></button>
        <p className="ck-card-meta">{dish.restaurant} · {restaurantOf(dish).distance} m</p>
        <div className="ck-card-foot"><strong className="tnum">{money(dish.price)}</strong>{addControl(dish)}</div>
      </div>
    </li>
  );

  const dishRow = (dish: Dish, withMake = true) => (
    <li className="ck-row" key={dish.id}>
      <button type="button" className="ck-row-media" tabIndex={-1} aria-hidden onClick={() => openDish(dish)}><FoodImage dish={dish} /></button>
      <div className="ck-row-copy">
        <button type="button" className="ck-row-name" onClick={() => openDish(dish)}><VegMark veg={dish.veg} /><span>{dish.name}</span></button>
        <p className="ck-row-meta">{dish.restaurant} · {restaurantOf(dish).distance} m · {dish.category === "Buffet/Dineout" ? "dine-in" : `about ${dish.prep} min`}</p>
        {withMake && dish.category !== "Buffet/Dineout" && <button type="button" className="ck-link ck-link-sm" onClick={() => openDish(dish, "make")}><CookingPot size={15} aria-hidden /> Make it instead</button>}
      </div>
      <div className="ck-row-end">
        <strong className="tnum">{money(dish.price)}</strong>
        {addControl(dish)}
      </div>
    </li>
  );

  const composer = (where: "hero" | "again") => (
    <form
      className={`ck-composer ck-reset is-${where}`}
      onSubmit={(event) => { event.preventDefault(); submitCraving(); }}
      onDragOver={(event: DragEvent) => event.preventDefault()}
      onDrop={(event: DragEvent) => {
        event.preventDefault();
        const dropped = event.dataTransfer.files[0];
        const text = event.dataTransfer.getData("text/uri-list") || event.dataTransfer.getData("text/plain");
        if (dropped) handlePhoto(dropped);
        else if (text) { setCraveInput(text); submitCraving(text); }
      }}
      onPaste={(event: ClipboardEvent) => {
        const pasted = [...event.clipboardData.files].find((file) => file.type.startsWith("image/"));
        if (pasted) { event.preventDefault(); handlePhoto(pasted); }
      }}
    >
      <div className="ck-composer-field">
        {photoPreview && (
          <span className="ck-photo-chip">
            {/* eslint-disable-next-line @next/next/no-img-element -- the student's own photo, as a data URL */}
            <img src={photoPreview} alt={`Your photo: ${photoName}`} />
            <button type="button" aria-label="Remove photo" onClick={() => { setPhotoPreview(""); setPhotoName(""); }}><X size={12} aria-hidden /></button>
          </span>
        )}
        <label className="sr-only" htmlFor={`crave-${where}`}>Paste a Reel link or type what you want</label>
        <input
          id={`crave-${where}`}
          ref={searchInputRef}
          value={craveInput}
          onChange={(event) => setCraveInput(event.target.value)}
          placeholder={listening ? "Listening…" : "Paste a Reel link or type a craving"}
          autoComplete="off"
          enterKeyHint="search"
        />
        {craveInput && <button type="button" className="ck-clear" aria-label="Clear" onClick={() => { setCraveInput(""); searchInputRef.current?.focus(); }}><X size={16} aria-hidden /></button>}
      </div>
      <div className="ck-composer-tools">
        <button type="button" className="ck-tool" aria-label="Paste link" onClick={() => void pasteLink()}><Link2 size={19} aria-hidden /><span>Paste link</span></button>
        <button type="button" className="ck-tool" aria-label="Photo" onClick={() => photoInputRef.current?.click()}><Camera size={19} aria-hidden /><span>{readingPhoto ? "Reading…" : "Photo"}</span></button>
        <button type="button" className={`ck-tool ${listening ? "is-live" : ""}`} aria-label={listening ? "Stop" : "Speak"} aria-pressed={listening} onClick={listening ? () => recognitionRef.current?.stop() : startVoiceCapture}>{listening ? <Square size={16} fill="currentColor" aria-hidden /> : <Mic size={19} aria-hidden />}<span>{listening ? "Stop" : "Speak"}</span></button>
        <button type="submit" className="ck-btn ck-btn-ink ck-find">Find it <ArrowRight size={18} aria-hidden /></button>
      </div>
    </form>
  );

  const samples = (
    <div className="ck-samples">
      <span>Try</span>
      <button type="button" onClick={() => { const text = "bhai spicy momos aur thanda chocolate shake chahiye"; setCraveInput(text); submitCraving(text); }}>“Bhai, spicy momos aur shake”</button>
      <button type="button" onClick={() => { const text = "chicken biryani, hakka noodles and a cold coffee"; setCraveInput(text); submitCraving(text); }}>Biryani, noodles, cold coffee</button>
      <button type="button" onClick={() => { setCraveInput(HYD_BUFFET_REEL); submitCraving(HYD_BUFFET_REEL); }}>Hyderabad ₹299 buffet Reel</button>
    </div>
  );

  const placeButton = (
    <button type="button" className="ck-place" onClick={() => { setLocationQuery(""); setLocationOpen(true); setMenuOpen(false); }} aria-label={`Delivering to ${location.label}, ${location.pin}. Change place`}>
      <MapPin size={18} aria-hidden />
      <span className="ck-place-name">{location.short}</span>
      <span className="ck-place-pin tnum">{location.pin}</span>
      <ChevronDown size={16} aria-hidden />
    </button>
  );

  const kitNoun = hostelSetups.find((option) => option.id === hostelSetup)!.label;

  /* ───────────── Screens ───────────── */

  const homeScreen = (
    <>
      <section className="ck-hero ck-tone-flame">
        <div className="ck-wrap ck-hero-grid">
          <div className="ck-hero-copy">
            <h1 className="ck-hero-title">Saw it on a Reel? Eat it.</h1>
            <p className="ck-hero-lede">Paste the link, drop a photo, or type it the way you’d say it. We find it on your lane in {location.city}, or a kit to make it in your room.</p>
            {composer("hero")}
            {samples}
            {craveResult && (
              <button type="button" className="ck-last" onClick={() => setScreen("crave")}>
                <span>Back to your matches for <b>{listNames(craveResult.picks.map((dish) => dish.name))}</b></span><ArrowRight size={16} aria-hidden />
              </button>
            )}
          </div>
          <div className="ck-mosaic" aria-hidden>
            <div className="ck-mosaic-inner">
              {[0, 1].map((column) => (
                <div className="ck-mosaic-col" key={column}>
                  {heroDishes.filter((_, index) => index % 2 === column).map((dish) => <FoodImage key={dish.id} dish={dish} eager />)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ck-wrap ck-section">
        <div className="ck-section-head">
          <div><h2 className="ck-h2">Popular on your lane</h2><p className="ck-muted">Closest to {location.landmark}, {location.city}</p></div>
          <button type="button" className="ck-link" onClick={() => go("browse")}>See all {cityDishes.length} <ArrowRight size={16} aria-hidden /></button>
        </div>
        <ul className="ck-grid">{popular.map(dishCard)}</ul>
      </section>

      <section className="ck-band">
        <div className="ck-wrap ck-band-grid">
          <div>
            <h2 className="ck-band-title">Three cravings, three shops, one rider</h2>
            <p className="ck-band-copy">StreetCart lets you mix dishes from shops within {LANE_SPAN} m of each other. One rider picks them all up, hot food first and cold drinks last, for one ₹{LANE_FEE} fee instead of ₹{SHOP_FEE} a shop.</p>
            <div className="ck-actions">
              <button type="button" className="ck-btn ck-btn-flame" onClick={() => { setBrowseMode("restaurant"); go("browse"); }}>Start a StreetCart <ArrowRight size={18} aria-hidden /></button>
              <button type="button" className="ck-btn ck-btn-outline-light" onClick={() => runScenario(3, false)}>See a 3-shop bag</button>
            </div>
          </div>
          <div className="ck-band-photos" aria-hidden>
            {(["Biryani", "Momos", "Shakes & Desserts"] as Category[]).map((item) => cityDishes.find((dish) => dish.category === item)).filter((dish): dish is Dish => Boolean(dish)).map((dish) => <FoodImage key={dish.id} dish={dish} />)}
          </div>
        </div>
      </section>

      <section className="ck-wrap ck-section">
        <h2 className="ck-h2">Eat out, or eat in for less</h2>
        <div className="ck-tiles">
          <button type="button" className="ck-tile" onClick={() => openDine("dineout")}>
            <span className="ck-tile-copy"><strong>Saw a buffet on a Reel? Book the table.</strong><small>Dineout slots and deals, paid at the venue. Live in Hyderabad 500007 in this demo.</small><span className="ck-link">Dineout tables <ArrowRight size={16} aria-hidden /></span></span>
            <FoodImage dish={{ image: "/food/thali.webp", emoji: "🍽️", name: "Thali" }} className="ck-tile-img" />
          </button>
          <button type="button" className="ck-tile" onClick={() => openDine("mess")}>
            <span className="ck-tile-copy"><strong>Skipping mess? Get the money back.</strong><small>Snap the mess menu, tap the meals you’ll skip, and the rebate lands in a wallet you can spend here.</small><span className="ck-link">MessSkip wallet <ArrowRight size={16} aria-hidden /></span></span>
            <FoodImage dish={{ image: "/food/rajma-chawal.webp", emoji: "🍛", name: "Mess meal" }} className="ck-tile-img" />
          </button>
        </div>
      </section>
    </>
  );

  const craveScreen = craveResult && (
    <section className="ck-wrap ck-results">
      <aside className="ck-results-side">
        <p className="ck-muted">{craveResult.how === "Photo" ? "You sent a photo" : craveResult.how === "Craving" ? "You typed" : `You pasted a ${craveResult.how}`}</p>
        {craveResult.how === "Photo" && photoPreview && (
          // eslint-disable-next-line @next/next/no-img-element -- the student's own photo, as a data URL
          <img className="ck-sent-photo" src={photoPreview} alt={`Your photo: ${photoName}`} />
        )}
        <p className="ck-sent">{craveResult.input || craveResult.signal.words}</p>
        <dl className="ck-facts">
          <div><dt>Asked for</dt><dd>{craveResult.asked.length ? craveResult.asked.join(", ") : "No dish named"}</dd></div>
          <div><dt>Spotted in</dt><dd>{craveResult.signal.area ?? (craveResult.signal.city ? placeOf(craveResult.signal.city as CityId).city : "Not stated")}</dd></div>
          {craveResult.signal.price && <div><dt>Price seen</dt><dd className="tnum">₹{craveResult.signal.price}</dd></div>}
          <div><dt>You are in</dt><dd>{location.label}, {location.pin}</dd></div>
        </dl>
        <button type="button" className="ck-link" onClick={() => { setCraveInput(""); setPhotoPreview(""); setPhotoName(""); document.getElementById("crave-again")?.scrollIntoView({ block: "center", behavior: "smooth" }); window.setTimeout(() => searchInputRef.current?.focus(), 300); }}>Try something else</button>
      </aside>

      <div className="ck-results-main">
        <h1 className="ck-title">{craveResult.picks.length <= 3 ? listNames(craveResult.picks.map((dish) => dish.name)) : `${craveResult.picks.length} matches near you`}</h1>

        {craveResult.exact ? (
          <div className="ck-note is-leaf"><CheckCircle2 size={20} aria-hidden /><p><strong>{craveResult.signal.buffet && dineoutLive ? "Exact spot, and Dineout can book it" : "Exact spot"}</strong> The place in the post is right here in {location.city}.</p></div>
        ) : craveResult.elsewhere ? (
          <div className="ck-note is-flame">
            <MapPin size={20} aria-hidden />
            <p><strong>Closest match nearby</strong> The post is from {craveResult.elsewhere.area}. These are the closest things in {location.city}.</p>
            <button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => { const target = craveResult.elsewhere!.city; setPlace(target, true); appendTraceBatch(serviceCalls(placeOf(target))); if (lastSignalRef.current) matchCraving(lastSignalRef.current.signal, target, craveResult.how, lastSignalRef.current.input); }}>Switch to {placeOf(craveResult.elsewhere.city).city}</button>
          </div>
        ) : craveResult.guessed ? (
          <div className="ck-note"><Navigation size={20} aria-hidden /><p><strong>We couldn’t tell the dish</strong> Here’s what’s closest to you. Add a word like momos or pizza to narrow it down.</p></div>
        ) : (
          <div className="ck-note"><Navigation size={20} aria-hidden /><p><strong>Near you in {location.city}</strong> {craveResult.how === "Craving" ? "Closest shops on your lane that make each one." : "The post didn’t name a city, so these are on your lane."}</p></div>
        )}

        {new Set(craveResult.picks.filter((dish) => dish.category !== "Buffet/Dineout").map((dish) => dish.restaurantId)).size > 1 && (
          <div className="ck-callout">
            <p><strong>Want them all on one trip?</strong> They come from {new Set(craveResult.picks.filter((dish) => dish.category !== "Buffet/Dineout").map((dish) => dish.restaurantId)).size} shops on one lane. One rider, one ₹{LANE_FEE} fee.</p>
            <button type="button" className="ck-btn ck-btn-flame" onClick={() => addAllPicks(craveResult.picks)}>Plan the trip <ArrowRight size={18} aria-hidden /></button>
          </div>
        )}

        <ul className="ck-rows">{craveResult.picks.map((dish) => dishRow(dish))}</ul>

        <div className="ck-again" id="crave-again">
          <h2 className="ck-h3">Look for something else</h2>
          {composer("again")}
        </div>
      </div>
    </section>
  );

  const browseScreen = (
    <section className="ck-wrap ck-page">
      <div className="ck-page-head">
        <div>
          <h1 className="ck-title">Browse</h1>
          <p className="ck-muted">{plural(cityShops.length, "shop")} and {plural(cityDishes.length, "dish", "dishes")} near {location.label}, {location.pin}</p>
        </div>
        <Segmented label="Browse by" value={browseMode} onChange={(mode) => { setBrowseMode(mode); if (mode === "dish") setLaneOnly(false); }} options={[{ id: "dish", label: "Dishes" }, { id: "restaurant", label: "Restaurants" }]} />
      </div>

      {browseMode === "dish" ? (
        <>
          <label className="ck-search">
            <Search size={19} aria-hidden />
            <span className="sr-only">Search dishes or shops</span>
            <input value={browseQuery} onChange={(event) => setBrowseQuery(event.target.value)} placeholder="Search dishes or shops" />
            {browseQuery && <button type="button" className="ck-clear" aria-label="Clear search" onClick={() => setBrowseQuery("")}><X size={16} aria-hidden /></button>}
          </label>
          <div className="ck-chips" role="group" aria-label="Kind of food">
            {(["All", ...CATEGORIES] as (Category | "All")[]).map((item) => {
              const on = category === item;
              return (
                <button key={item} type="button" className={`ck-chip ${on ? "is-on" : ""}`} aria-pressed={on} onClick={() => setCategory((current) => (item === "All" || current === item ? "All" : item))}>
                  {CATEGORY_LABEL[item]}{on && item !== "All" && <X size={14} aria-hidden />}
                </button>
              );
            })}
          </div>
          <div className="ck-chips" role="group" aria-label="Filters">
            <button type="button" className={`ck-chip ${vegFilter === "veg" ? "is-on" : ""}`} aria-pressed={vegFilter === "veg"} onClick={() => setVegFilter((value) => (value === "veg" ? "all" : "veg"))}><VegMark veg /> Veg{vegFilter === "veg" && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${vegFilter === "nonveg" ? "is-on" : ""}`} aria-pressed={vegFilter === "nonveg"} onClick={() => setVegFilter((value) => (value === "nonveg" ? "all" : "nonveg"))}><VegMark veg={false} /> Non-veg{vegFilter === "nonveg" && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${priceCap === 150 ? "is-on" : ""}`} aria-pressed={priceCap === 150} onClick={() => setPriceCap((value) => (value === 150 ? 0 : 150))}>Under ₹150{priceCap === 150 && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${priceCap === 250 ? "is-on" : ""}`} aria-pressed={priceCap === 250} onClick={() => setPriceCap((value) => (value === 250 ? 0 : 250))}>Under ₹250{priceCap === 250 && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${quickOnly ? "is-on" : ""}`} aria-pressed={quickOnly} onClick={() => setQuickOnly((value) => !value)}><Clock3 size={15} aria-hidden /> Ready in 12 min{quickOnly && <X size={14} aria-hidden />}</button>
          </div>
          <div className="ck-count" aria-live="polite">
            <span>{plural(browseDishes.length, "dish", "dishes")}</span>
            {filtersOn && <button type="button" className="ck-link ck-link-sm" onClick={() => { setCategory("All"); setVegFilter("all"); setPriceCap(0); setQuickOnly(false); setBrowseQuery(""); }}>Clear all filters</button>}
          </div>
          {browseDishes.length > 0 ? <ul className="ck-grid">{browseDishes.map(dishCard)}</ul> : (
            <div className="ck-empty"><h2 className="ck-h3">Nothing matches all of that</h2><p className="ck-muted">Remove a filter, or search for something else.</p><button type="button" className="ck-btn ck-btn-ink" onClick={() => { setCategory("All"); setVegFilter("all"); setPriceCap(0); setQuickOnly(false); setBrowseQuery(""); }}>Clear all filters</button></div>
          )}
        </>
      ) : (
        <>
          {laneOnly && (
            <div className="ck-note is-flame"><Navigation size={20} aria-hidden /><p><strong>Shops on your lane</strong> Within {LANE_SPAN} m of your bag, so one rider can pick up from all of them.</p><button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => setLaneOnly(false)}>Show all</button></div>
          )}
          <ul className="ck-shops">
            {cityShops.filter((shop) => !laneOnly || (laneFits(shop.laneX) && !cartShopIds.includes(shop.id))).map((shop) => {
              const menu = menuOf(shop.id);
              return (
                <li key={shop.id}>
                  <button type="button" className="ck-shop" onClick={() => setOpenShop(shop.id)}>
                    <FoodImage dish={{ image: shop.image, emoji: "🏪", name: shop.name }} className="ck-shop-img" />
                    <span className="ck-shop-copy">
                      <strong>{shop.name}</strong>
                      <small>{shop.cuisine}</small>
                      <span className="ck-shop-meta tnum"><span><Star size={13} fill="currentColor" aria-hidden /> {shop.rating}</span><span>{shop.distance} m</span><span>{shop.eta} min</span><span>{plural(menu.length, "item")}</span></span>
                      {(cartShopIds.includes(shop.id) || (cartShopIds.length > 0 && laneFits(shop.laneX)) || shop.dineout) && (
                        <span className="ck-tags">
                          {cartShopIds.includes(shop.id) && <em className="ck-tag is-ink">In your bag</em>}
                          {cartShopIds.length > 0 && !cartShopIds.includes(shop.id) && laneFits(shop.laneX) && <em className="ck-tag is-leaf">Same lane, no extra fee</em>}
                          {shop.dineout && <em className="ck-tag">{dineoutLive ? "Dineout" : "Dine-in"}</em>}
                        </span>
                      )}
                    </span>
                    <ChevronRight size={20} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );

  const actionLabel = cravePath === "make" && !isBuffet ? "Meal kit" : isBuffet ? "Pay at the venue" : "Price";
  const actionAmount = isBuffet ? bookingCost - (booking ? booking.fromWallet : walletForBooking) : cravePath === "make" ? (kit.available ? kit.price : selectedDish.price) : selectedDish.price;
  const inBagId = cravePath === "make" ? `kit-${selectedDish.id}-${hostelSetup}` : selectedDish.id;

  const detailScreen = (
    <section className="ck-wrap ck-detail">
      <button type="button" className="ck-back" onClick={() => setScreen(backTo)}><ArrowLeft size={18} aria-hidden /> Back</button>
      <div className="ck-detail-grid">
        <div className="ck-detail-media"><FoodImage dish={selectedDish} eager /></div>
        <div className="ck-detail-main">
          <p className="ck-muted">{selectedShop.name} · <Star size={14} fill="currentColor" aria-hidden className="ck-star" /> {selectedShop.rating} · {selectedShop.distance} m from {location.landmark}</p>
          <h1 className="ck-title">{selectedDish.name}</h1>
          <p className="ck-detail-sub"><strong className="tnum">{money(selectedDish.price)}</strong><span><VegMark veg={selectedDish.veg} /> {selectedDish.veg ? "Veg" : "Non-veg"} · {CATEGORY_LABEL[selectedDish.category]}</span></p>
          <p className="ck-detail-desc">{selectedDish.description}</p>
          <dl className="ck-stats">
            <div><dt>Prep</dt><dd>{isBuffet ? "Dine-in" : `${selectedDish.prep} min`}</dd></div>
            <div><dt>Protein</dt><dd>{selectedDish.protein} g</dd></div>
            <div><dt>Distance</dt><dd>{selectedShop.distance} m</dd></div>
            <div><dt>In the bag</dt><dd>{selectedDish.temp === "cold" ? "Last" : selectedDish.temp === "snack" ? "Middle" : "First"}</dd></div>
          </dl>

          {!isBuffet && (
            <div className="ck-block">
              <h2 className="ck-h3">Order it or make it?</h2>
              <Segmented label="Order it or make it" fill value={cravePath === "make" ? "make" : "order"} onChange={(path) => choosePath(path)} options={[{ id: "order", label: <><ShoppingBag size={17} aria-hidden /> Order it</> }, { id: "make", label: <><CookingPot size={17} aria-hidden /> Make it</> }]} />
            </div>
          )}

          {cravePath === "make" && !isBuffet && (
            <div className="ck-block">
              <div className="ck-block-head"><h3 className="ck-label">Your hostel setup</h3><span className={`ck-live ${instamartLive ? "is-live" : ""}`}><i /> {instamartLive ? "Instamart delivers here" : `No Instamart in ${location.pin} yet`}</span></div>
              <Segmented label="Hostel setup" fill value={hostelSetup} onChange={setHostelSetup} options={hostelSetups} />
              {kit.available ? (
                <div className="ck-kit">
                  <div className="ck-kit-head"><div><strong>{kit.title}</strong><small>For {selectedDish.name}, {kitNoun.toLowerCase()}</small></div><b className="tnum">{money(kit.price)}</b></div>
                  <ul className="ck-kit-items">{kit.items.map((item) => <li key={item}>{item}</li>)}</ul>
                  <p className="ck-kit-note"><Zap size={16} aria-hidden /> {kit.note}</p>
                </div>
              ) : (
                <div className="ck-note"><ShoppingBag size={20} aria-hidden /><p><strong>Better ordered: no {kitNoun.toLowerCase()} kit</strong> {kit.reason}</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => choosePath("order")}>Order it, {money(selectedDish.price)}</button></div>
              )}
              {kit.available && !instamartLive && (
                <div className="ck-note is-flame"><MapPin size={20} aria-hidden /><p><strong>Instamart doesn’t deliver kits to {location.pin} yet</strong> Kits deliver in Bengaluru 560034 and Hyderabad 500007.</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => switchKeepingDish("bengaluru")}>See it in Bengaluru</button></div>
              )}
            </div>
          )}

          {isBuffet && (
            <div className="ck-block">
              {!dineoutLive ? (
                <div className="ck-note is-flame"><MapPin size={20} aria-hidden /><p><strong>Dineout booking isn’t live in {location.pin} yet</strong> {selectedShop.name} takes walk-ins. In this demo, tables can be booked in Hyderabad 500007.</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => { setPlace("hyderabad"); setSelectedId(dineoutDeal.dishId); }}>Try Hyderabad</button></div>
              ) : (
                <>
                  <div className="ck-block-head"><h3 className="ck-label">Tonight</h3><span className="ck-live is-live"><i /> Dineout live</span></div>
                  <Segmented label="Time" fill value={slotId} onChange={(id) => { setSlotId(id); setBooking(null); }} options={dineoutDeal.slots.map((item) => ({ id: item.id, label: item.time }))} />
                  <Segmented label="Guests" fill value={guests} onChange={(count) => { setGuests(count); setBooking(null); }} options={[1, 2, 4].map((count) => ({ id: count, label: plural(count, "guest") }))} />
                  <div className="ck-kit">
                    <div className="ck-kit-head"><div><strong>{dineoutDeal.title}</strong><small>{dineoutDeal.restaurant}, {dineoutDeal.area} · {dineoutDeal.distance} m</small></div><b className="tnum">{money(bookingCost)}</b></div>
                    <ul className="ck-kit-items">{dineoutDeal.spread.map((item) => <li key={item}>{item}</li>)}</ul>
                    <p className="ck-kit-note">{booking ? <><CheckCircle2 size={16} aria-hidden /> Booked for {booking.time}, {plural(booking.guests, "guest")}, {booking.id}{booking.fromWallet > 0 ? `. ${money(booking.fromWallet)} paid from your Mess Wallet` : ""}</> : <><Clock3 size={16} aria-hidden /> Free to book. Pay at the venue{walletForBooking > 0 ? `, minus ${money(walletForBooking)} from your Mess Wallet` : ""}.</>}</p>
                  </div>
                  {wallet > 0 && !booking && (
                    <label className="ck-check"><input type="checkbox" checked={payFromWallet} onChange={(event) => setPayFromWallet(event.target.checked)} /><span>Pay {money(Math.min(wallet, bookingCost))} from Mess Wallet <small>Balance {money(wallet)}</small></span></label>
                  )}
                </>
              )}
            </div>
          )}

          <div className="ck-actionbar">
            <div className="ck-action-price"><span>{actionLabel}</span><strong className="tnum">{money(actionAmount)}</strong></div>
            {isBuffet ? (
              <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" disabled={!dineoutLive} onClick={addSelectedPath}>{!dineoutLive ? `Not bookable in ${location.pin}` : booking ? <>Booked for {booking.time} <Check size={18} aria-hidden /></> : <>Reserve {slot.time} <ArrowRight size={18} aria-hidden /></>}</button>
            ) : cravePath === "make" && (!kit.available || !instamartLive) ? (
              <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" onClick={() => choosePath("order")}>Order it instead <ArrowRight size={18} aria-hidden /></button>
            ) : (
              <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" onClick={addSelectedPath}>{cravePath === "make" ? "Add kit to bag" : "Add to bag"} {quantityOf(inBagId) > 0 ? <b className="ck-inbag tnum">{quantityOf(inBagId)} in bag</b> : <Plus size={18} aria-hidden />}</button>
            )}
          </div>
        </div>
      </div>
    </section>
  );

  const laneStops = plan.pickup.map((shop, index) => ({ shop, n: index + 1 })).sort((a, b) => a.shop.laneX - b.shop.laneX);
  const laneStart = laneStops.length ? laneStops[0]!.shop.laneX : 0;

  const streetScreen = (
    <section className="ck-wrap ck-page">
      {!plan.streetCart ? (
        <div className="ck-intro">
          <div className="ck-intro-copy">
            <p className="ck-muted">StreetCart</p>
            <h1 className="ck-title">{plan.shops.length === 1 ? `Add a second shop near ${plan.shops[0]!.name}` : "Two or three shops, one rider"}</h1>
            <p className="ck-lede">Add dishes from shops within {LANE_SPAN} m of each other. One rider picks them all up, hot food first and cold drinks last, and you pay one ₹{LANE_FEE} fee instead of ₹{SHOP_FEE} a shop.</p>
            <div className="ck-actions">
              <button className="ck-btn ck-btn-flame" type="button" onClick={() => { setLaneOnly(plan.shops.length > 0); setBrowseMode("restaurant"); go("browse"); }}>{plan.shops.length > 0 ? "Shops on this lane" : "Browse shops"} <ArrowRight size={18} aria-hidden /></button>
              <button className="ck-btn ck-btn-ghost" type="button" onClick={() => runScenario(3, false)}>See a 3-shop bag</button>
            </div>
          </div>
          <ol className="ck-steps">
            <li><b>1</b><span><strong>Pick dishes from nearby shops</strong>Browse by dish or by restaurant. Shops on the same lane are marked.</span></li>
            <li><b>2</b><span><strong>We plan one route</strong>Hot mains are collected first, drinks and desserts last, so nothing goes cold or soggy.</span></li>
            <li><b>3</b><span><strong>One rider, one fee</strong>₹{LANE_FEE} for the whole lane instead of ₹{SHOP_FEE} for every shop.</span></li>
          </ol>
        </div>
      ) : (
        <div className="ck-street">
          <div className="ck-street-main">
            <p className="ck-muted">StreetCart · one rider</p>
            <h1 className="ck-title">{plan.laneShops} shops, {plan.laneSpan} m apart</h1>
            <ol className="ck-route">
              {plan.pickup.map((shop, index) => (
                <li key={shop.id}>
                  <b className="ck-route-n">{index + 1}</b>
                  <div className="ck-route-copy">
                    <div className="ck-route-top"><strong>{shop.name}</strong><span className="tnum">{shop.prep} min prep</span></div>
                    <p className={`ck-temp is-${shop.temp}`}><i /> {TEMP_LABEL[shop.temp]}</p>
                    <p className="ck-muted">{shop.lines.map((line) => `${line.name}${line.quantity > 1 ? ` ×${line.quantity}` : ""}`).join(", ")}</p>
                  </div>
                </li>
              ))}
            </ol>
            {plan.shops.some((shop) => !shop.onLane) && (
              <div className="ck-note is-flame"><Navigation size={20} aria-hidden /><p><strong>{listNames(plan.shops.filter((shop) => !shop.onLane).map((shop) => shop.name))} is off this lane</strong> It’s more than {LANE_SPAN} m away, so it comes with its own rider and its own ₹{SHOP_FEE} fee.</p></div>
            )}
            <div className="ck-actions">
              <button className="ck-btn ck-btn-flame" type="button" onClick={() => setCartOpen(true)}><Receipt size={18} aria-hidden /> See the bill, {money(payable)}</button>
              <button className="ck-btn ck-btn-ghost" type="button" onClick={() => { setLaneOnly(true); setBrowseMode("restaurant"); go("browse"); }}><Plus size={18} aria-hidden /> Add another shop</button>
            </div>
          </div>
          <div className="ck-street-side">
            <div className="ck-lane" aria-label={`Shops along the lane, ${plan.laneSpan} m from first to last`}>
              <div className="ck-lane-top"><span>The lane</span><span className="tnum">{plan.laneSpan} m</span></div>
              <div className="ck-lane-track">
                <span className="ck-lane-line" aria-hidden />
                {laneStops.map(({ shop, n }, index) => {
                  const left = plan.laneSpan ? ((shop.laneX - laneStart) / plan.laneSpan) * 84 + 8 : 50;
                  const edge = index === 0 && laneStops.length > 1 ? "is-start" : index === laneStops.length - 1 && laneStops.length > 1 ? "is-end" : "";
                  return (
                    <div className={`ck-lane-pin ${edge} ${index % 2 ? "is-up" : ""}`} key={shop.id} style={{ left: `${left}%` }}>
                      <b>{n}</b>
                      <span><strong>{shop.name}</strong><small className="tnum">{shop.laneX - laneStart} m</small></span>
                    </div>
                  );
                })}
              </div>
              <p className="ck-muted">Delivering to {location.label}, {location.pin}</p>
            </div>
            <dl className="ck-fees">
              <div className="is-strike"><dt>{plural(plan.shops.length, "separate delivery", "separate deliveries")} ({plan.shops.length} × ₹{SHOP_FEE})</dt><dd className="tnum"><s>{money(plan.separateFees)}</s></dd></div>
              <div><dt>StreetCart, one rider{plan.shops.length > plan.laneShops ? ` + ${plan.shops.length - plan.laneShops} off-lane` : ""}</dt><dd className="tnum">{money(plan.fees)}</dd></div>
              <div className="is-save"><dt>You save on delivery</dt><dd className="tnum">{money(plan.savings)}</dd></div>
            </dl>
          </div>
        </div>
      )}
    </section>
  );

  const dineScreen = (
    <section className="ck-wrap ck-page">
      <div className="ck-page-head">
        <div>
          <h1 className="ck-title">Dine & Mess</h1>
          <p className="ck-muted">{location.label}, {location.pin}</p>
        </div>
        <Segmented label="Dineout or MessSkip" value={dineTab} onChange={(tab) => (tab === "mess" ? openMess() : setDineTab("dineout"))} options={[{ id: "dineout", label: "Dineout tables" }, { id: "mess", label: <>MessSkip{wallet > 0 ? <span className="tnum"> · {money(wallet)}</span> : ""}</> }]} />
      </div>

      {dineTab === "dineout" ? (
        <div className="ck-narrow">
          {!dineoutLive && <div className="ck-note is-flame"><MapPin size={20} aria-hidden /><p><strong>Dineout booking isn’t live in {location.pin} yet</strong> These places take walk-ins. In this demo, tables can be booked in Hyderabad 500007.</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => setPlace("hyderabad")}>Switch to Hyderabad</button></div>}
          <ul className="ck-shops">
            {cityDishes.filter((dish) => dish.category === "Buffet/Dineout").map((dish) => (
              <li key={dish.id}>
                <button type="button" className="ck-shop" onClick={() => openDish(dish, "dineout")}>
                  <FoodImage dish={dish} className="ck-shop-img" />
                  <span className="ck-shop-copy">
                    <strong>{dish.name}</strong>
                    <small>{dish.restaurant} · {restaurantOf(dish).distance} m</small>
                    <span className="ck-shop-desc">{dish.description}</span>
                    <span className="ck-tags">{dineoutLive ? <em className="ck-tag is-leaf">Book in one tap</em> : <em className="ck-tag">Walk-in only</em>}{wallet > 0 && dineoutLive && <em className="ck-tag is-ink">Wallet {money(wallet)} usable</em>}</span>
                  </span>
                  <ChevronRight size={20} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="ck-banner" onClick={() => { setCraveInput(HYD_BUFFET_REEL); go("home"); window.setTimeout(() => searchInputRef.current?.focus(), 120); }}>
            <span><strong>Saw a buffet on a Reel?</strong><small>Paste it in Find. If it’s near you, the table is one tap away.</small></span><ArrowRight size={20} aria-hidden />
          </button>
        </div>
      ) : (
        <div className="ck-mess">
          <div className="ck-mess-side">
            <div className="ck-wallet">
              <span>Mess Wallet</span>
              <strong className="tnum">{money(wallet)}</strong>
              <small>Spend it at checkout or on a Dineout table.</small>
            </div>
            <div className="ck-panel-card">
              <div className="ck-block-head"><h3 className="ck-label">This week’s mess menu</h3><span className="ck-muted">{messMenu ? plural(messMenu.days.length, "day") : "Not read yet"}</span></div>
              <div className="ck-actions">
                <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => menuInputRef.current?.click()}><ImagePlus size={17} aria-hidden /> {readingMenu ? "Reading…" : "Upload menu photo"}</button>
                <button type="button" className="ck-btn ck-btn-soft ck-btn-sm" onClick={() => readMenuImage("/mess/sample-menu.png", "Sample menu photo read")}>Read a sample</button>
              </div>
              <input ref={menuInputRef} className="sr-only" type="file" accept="image/*" tabIndex={-1} aria-label="Upload a mess menu photo" onChange={(event) => { handleMenuPhoto(event.target.files?.[0]); event.target.value = ""; }} />
            </div>
            {messMenu && rebate && (
              <div className="ck-panel-card">
                <div className="ck-block-head"><h3 className="ck-label">Hostel rebate rule</h3><span className="ck-muted tnum">Next cutoff in {countdown(rebate.nextCutoff, new Date(now))}</span></div>
                <Segmented label="Hostel rebate rule" fill value={policy} onChange={setPolicy} options={rebatePolicies} />
                <p className="ck-muted ck-small">Cutoff is {messMenu.cutoffHour % 12 || 12} {messMenu.cutoffHour >= 12 ? "PM" : "AM"} the day before. {rebate.note}</p>
                <div className="ck-sum">
                  <span>{plural(rebate.claimable.length, "meal")} × {money(messMenu.rate)}</span>
                  <strong className="tnum">{money(rebate.amount)}</strong>
                </div>
                <button className="ck-btn ck-btn-flame ck-btn-block" type="button" disabled={pendingCredit <= 0} onClick={() => applyCredit()}>{pendingCredit > 0 ? <>Add {money(pendingCredit)} to my wallet <ArrowRight size={18} aria-hidden /></> : creditedAmount > 0 ? <>Credit added <Check size={18} aria-hidden /></> : "Tap meals to skip first"}</button>
                {rebate.claimable.length > 0 && <button type="button" className="ck-link ck-link-sm" onClick={copyRequest}><Copy size={15} aria-hidden /> Copy the request for the mess office</button>}
              </div>
            )}
          </div>
          <div className="ck-mess-main">
            {messMenu ? (
              <>
                <div className="ck-section-head"><div><h2 className="ck-h2">Your mess week</h2><p className="ck-muted">Week of {shortDate(messMenu.days[0]!.date)}. Tap a meal to skip it, or a day to skip both.</p></div></div>
                <div className="ck-week" role="group" aria-label="Mess meals this week">
                  {messMenu.days.map((day, index) => {
                    const slots = messSlots.filter((item) => item.dayIndex === index);
                    const keys = slots.map((item) => item.key);
                    const whole = keys.every((key) => skippedMeals.includes(key));
                    return (
                      <div className="ck-day" key={day.day}>
                        <button type="button" className={`ck-day-head ${whole ? "is-on" : ""}`} aria-pressed={whole} aria-label={`${whole ? "Eat" : "Skip"} both meals on ${shortDate(day.date)}`} onClick={() => toggleMeals(keys)}><b>{day.day.slice(0, 3)}</b><small className="tnum">{day.date.getDate()}</small></button>
                        {slots.map((item) => {
                          const skipped = skippedMeals.includes(item.key);
                          const paid = rebate?.claimable.some((claim) => claim.key === item.key) ?? false;
                          const missed = item.cutoff.getTime() <= now;
                          return (
                            <button key={item.key} type="button" aria-pressed={skipped} className={`ck-meal ${skipped ? (paid ? "is-paid" : "is-unpaid") : ""} ${missed ? "is-missed" : ""}`} aria-label={`${skipped ? "Eat" : "Skip"} ${item.meal.toLowerCase()} on ${shortDate(item.date)}: ${item.dish}`} onClick={() => toggleMeals([item.key])}>
                              <small>{item.meal}</small>
                              <span>{item.dish}</span>
                              {skipped && <i aria-hidden>{paid ? <Check size={14} /> : <Minus size={14} />}</i>}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
                <ul className="ck-legend"><li><i className="is-paid" /> Skipped, paid back</li><li><i className="is-unpaid" /> Skipped, rule won’t pay</li><li><i className="is-missed" /> Past the cutoff</li></ul>
              </>
            ) : (
              <div className="ck-empty"><h2 className="ck-h3">Read this week’s menu first</h2><p className="ck-muted">Upload a photo of the mess board, or read the sample, and we’ll tick the meals you’d likely skip.</p></div>
            )}
            {wallet > 0 && (
              <div className="ck-spend">
                <h2 className="ck-h3">Spend {money(wallet)}</h2>
                <p className="ck-muted">Paid from your wallet, no Swiggy discount needed.</p>
                {dineoutLive && (
                  <button type="button" className="ck-shop" onClick={() => openDish(dishesIn("hyderabad").find((dish) => dish.id === dineoutDeal.dishId)!, "dineout")}>
                    <FoodImage dish={{ image: "/food/thali.webp", emoji: "🍽️", name: dineoutDeal.title }} className="ck-shop-img" />
                    <span className="ck-shop-copy"><strong>{dineoutDeal.title}</strong><small>{dineoutDeal.restaurant} · {wallet >= dineoutDeal.price ? "fully covered by your wallet" : `your wallet covers ${money(wallet)}`}</small></span>
                    <ChevronRight size={20} aria-hidden />
                  </button>
                )}
                <ul className="ck-rows">{walletPicks.map((dish) => dishRow(dish, false))}</ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );

  const shopMenu = openShop ? cityShops.find((shop) => shop.id === openShop) ?? null : null;
  const showBagBar = cartCount > 0 || placed !== null;

  return (
    <div className={`ck-stage ${phoneView ? "is-phone" : ""} ${inspectorOpen ? "has-panel" : ""}`}>
      {phoneView && (
        <div className="ck-stagebar">
          <span className="ck-stagebar-brand">CraveLink <small>phone view</small></span>
          <div className="ck-stagebar-tools">
            <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={togglePhoneView}><Monitor size={17} aria-hidden /> Website view</button>
            <button type="button" className="ck-icon-btn" onClick={flipTheme} aria-label={dark ? "Switch to the light look" : "Switch to the dark look"}>{dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}</button>
            <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" aria-expanded={inspectorOpen} onClick={() => setInspectorOpen((open) => !open)}><Activity size={17} aria-hidden /> How it works</button>
          </div>
        </div>
      )}

      <div className="ck-frame" ref={setFrameEl}>
        <div className="ck-scroll" ref={scrollRef}>
          <div className={`ck ck-on-${screen}`}>
            <header className={`ck-header ${screen === "home" ? "ck-tone-flame" : ""}`}>
              <div className="ck-wrap ck-header-row">
                <button type="button" className="ck-brand" onClick={() => go("home")} aria-label="CraveLink home">CraveLink</button>
                <nav className="ck-tabs" aria-label="Main">
                  {tabs.map((tab) => <button key={tab.id} type="button" className={`ck-tab ${tab.on ? "is-on" : ""}`} aria-current={tab.on ? "page" : undefined} onClick={tab.go}>{tab.label}</button>)}
                </nav>
                <div className="ck-header-end">
                  {placeButton}
                  <button type="button" className="ck-icon-btn ck-wide" onClick={flipTheme} aria-label={dark ? "Switch to the light look" : "Switch to the dark look"} title={dark ? "Light look" : "Dark look"}>{dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}</button>
                  <button type="button" className="ck-icon-btn ck-phone-toggle" onClick={togglePhoneView} aria-pressed={phoneView} aria-label="Phone view" title="Phone view"><Smartphone size={20} aria-hidden /></button>
                  <button type="button" className={`ck-how ck-wide ${inspectorOpen ? "is-on" : ""}`} aria-expanded={inspectorOpen} onClick={() => setInspectorOpen((open) => !open)}><Activity size={18} aria-hidden /><span>How it works</span></button>
                  <button type="button" className={`ck-bag ck-wide ${cartCount ? "is-full" : ""}`} onClick={() => setCartOpen(true)} aria-label={cartCount ? `Open your bag: ${plural(cartCount, "item")}, ${money(payable)}` : "Open your bag, empty"}>
                    <ShoppingBag size={20} aria-hidden />{cartCount > 0 && <span className="tnum">{cartCount} · {money(payable)}</span>}
                  </button>
                  <div className="ck-more" ref={moreRef}>
                    <button type="button" className="ck-icon-btn" aria-label="More options" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><MoreHorizontal size={22} aria-hidden /></button>
                    {menuOpen && (
                      <div className="ck-menu ck-reset">
                        <button type="button" className="ck-menu-item" role="switch" aria-checked={dark} onClick={flipTheme}>{dark ? <Sun size={19} aria-hidden /> : <Moon size={19} aria-hidden />}<span>Dark look</span><span className={`ck-switch ${dark ? "is-on" : ""}`} aria-hidden /></button>
                        <button type="button" className="ck-menu-item" onClick={() => { setMenuOpen(false); setInspectorOpen(true); }}><Activity size={19} aria-hidden /><span>How it works</span></button>
                        <button type="button" className="ck-menu-item ck-menu-wide" onClick={togglePhoneView}>{phoneView ? <Monitor size={19} aria-hidden /> : <Smartphone size={19} aria-hidden />}<span>{phoneView ? "Website view" : "Phone view"}</span></button>
                        <a className="ck-menu-item" href="/credits"><ImagePlus size={19} aria-hidden /><span>Photo credits</span></a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </header>

            <main className="ck-main">
              {screen === "home" && homeScreen}
              {screen === "crave" && (craveScreen || homeScreen)}
              {screen === "browse" && browseScreen}
              {screen === "detail" && detailScreen}
              {screen === "streetcart" && streetScreen}
              {screen === "dine" && dineScreen}
            </main>

            <footer className="ck-footer">
              <div className="ck-wrap ck-footer-row">
                <p>A student prototype for Swiggy’s Food for Thought Challenge 2.0. Not a Swiggy product. Shops, prices, offers and timings are samples.</p>
                <p className="ck-footer-links"><button type="button" onClick={() => setInspectorOpen(true)}>How it works</button><a href="/credits">Photo credits</a></p>
              </div>
            </footer>

            <div className="ck-dock">
              {showBagBar && screen !== "detail" && (
                <button type="button" className="ck-bagbar" onClick={() => setCartOpen(true)}>
                  {placed && cartCount === 0 ? (
                    <><span className="ck-bagbar-copy"><b>Order {placed.id} placed</b><small>{placed.streetCart ? `One rider, ${placed.shops} shops` : "Rider on the way"}</small></span><span className="ck-bagbar-cta">Track <ArrowRight size={18} aria-hidden /></span></>
                  ) : (
                    <><span className="ck-bagbar-copy"><b className="tnum">{plural(cartCount, "item")} · {money(payable)}</b><small>{plan.streetCart ? `StreetCart: ${plan.laneShops} shops, one rider` : plan.shops.length > 1 ? `${plan.shops.length} shops` : kitLines.length && !foodLines.length ? "Instamart kit" : `From ${plan.shops[0]?.name ?? "Instamart"}`}</small></span><span className="ck-bagbar-cta">View bag <ArrowRight size={18} aria-hidden /></span></>
                  )}
                </button>
              )}
              {screen !== "detail" && (
                <nav className="ck-bottomnav" aria-label="Main">
                  {tabs.map((tab) => <button key={tab.id} type="button" className={tab.on ? "is-on" : ""} aria-current={tab.on ? "page" : undefined} onClick={tab.go}><tab.icon size={22} aria-hidden /><span>{tab.label}</span></button>)}
                </nav>
              )}
            </div>
          </div>
        </div>

        <input ref={photoInputRef} className="sr-only" type="file" accept="image/*" tabIndex={-1} aria-label="Choose a food photo" onChange={(event) => { handlePhoto(event.target.files?.[0]); event.target.value = ""; }} />

        {toastMessage && (
          <div className={`ck-toast ${showBagBar && screen !== "detail" ? "is-raised" : ""} ${screen === "detail" ? "is-detail" : ""}`} role="status">
            <CheckCircle2 size={18} aria-hidden /><span>{toastMessage}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setToastMessage("")}><X size={16} aria-hidden /></button>
          </div>
        )}
      </div>

      <button type="button" className="ck-panel-backdrop" tabIndex={-1} aria-hidden onClick={() => setInspectorOpen(false)} />
      <aside className={`ck-panel ${inspectorOpen ? "is-open" : ""}`} aria-label="How it works" inert={!inspectorOpen}>
        <header className="ck-panel-head">
          <div><h2>How it works</h2><p>Every tap calls a Swiggy MCP tool. Watch the calls here.</p></div>
          <button type="button" className="ck-icon-btn" aria-label="Close How it works" onClick={() => setInspectorOpen(false)}><X size={20} aria-hidden /></button>
        </header>
        <div className="ck-panel-body">
          <p className={`ck-live ${mcpLive ? "is-live" : ""}`}><i /> {mcpLive ? "Live Swiggy MCP: searches answered by Swiggy, carts stay local" : "Demo bridge: answers are simulated until a Swiggy MCP token is set"}</p>
          <h3 className="ck-label">Run a scenario</h3>
          <ol className="ck-scenarios">
            {SCENARIOS.map((item) => (
              <li key={item.n}><button type="button" onClick={() => runScenario(item.n)}><b className="tnum">0{item.n}</b><span><strong>{item.title}</strong><small>{item.desc}</small></span><ArrowRight size={18} aria-hidden /></button></li>
            ))}
          </ol>
          <div className="ck-log-head"><h3 className="ck-label">JSON-RPC log <span className="ck-log-count tnum">{traces.length}</span></h3><span className="ck-endpoints"><span><i className="is-food" /> food</span><span><i className="is-im" /> im</span><span><i className="is-dineout" /> dineout</span></span></div>
          <div className="ck-log" aria-label="Swiggy MCP calls">
            {traces.length === 0 ? (
              <p className="ck-log-empty">Nothing yet. Run a scenario above, or use the app: each search, add and order shows up here.</p>
            ) : traces.map((trace) => (
              <details className={`ck-log-entry ${trace.status === "gated" ? "is-gated" : ""}`} key={trace.id} open={traces[0]?.id === trace.id}>
                <summary><i className={`is-${trace.endpoint.split("/").pop()}`} /><strong>{trace.tool}</strong><span className="ck-log-status">{trace.status === "gated" ? "gated" : "200"}</span></summary>
                <div className="ck-log-detail"><span>{trace.endpoint} · {trace.latency} ms · {trace.time}</span><pre>{rpcText(trace)}</pre></div>
              </details>
            ))}
          </div>
          <p className="ck-fine">Prototype only. Tool names follow Swiggy’s MCP reference; answers are simulated unless a Swiggy token is set.</p>
        </div>
      </aside>

      <Drawer
        open={cartOpen}
        onOpenChange={setCartOpen}
        container={frameEl}
        title={placed ? "Your rider is on the way" : cart.length === 0 ? "Your bag is empty" : "Your bag"}
        description={placed ? `Order ${placed.id}` : plan.streetCart ? `StreetCart: ${plan.laneShops} shops, one rider, to ${location.label} ${location.pin}` : `Delivering to ${location.label}, ${location.pin}`}
        footer={!placed && cart.length > 0 ? <button className="ck-btn ck-btn-flame ck-btn-block ck-btn-lg" type="button" onClick={placeOrder}>Place order · <span className="tnum">{money(payable)}</span></button> : undefined}
      >
        {placed ? (
          <div className="ck-placed">
            <span className="ck-placed-icon"><CheckCircle2 size={30} aria-hidden /></span>
            <h3 className="ck-h3">Rider dispatched</h3>
            <p className="ck-muted">Pickup order: {placed.pickup.join(" → ")}{placed.coldLast ? ". The cold one is picked up last." : "."}</p>
            <ul className="ck-placed-steps">
              <li><Check size={16} aria-hidden /> Order confirmed</li>
              <li><Navigation size={16} aria-hidden /> {placed.streetCart ? `${placed.shops} shops, one route` : "Direct route"}</li>
              <li><Clock3 size={16} aria-hidden /> At your door in about {placed.streetCart ? 22 : 16} min</li>
            </ul>
            <p className="ck-placed-total tnum">Paid {money(placed.total)}{placed.credit > 0 ? `, ${money(placed.credit)} from your Mess Wallet` : ""}</p>
            <button className="ck-btn ck-btn-ink" type="button" onClick={() => { setPlaced(null); setCartOpen(false); go("browse"); }}>Order something else</button>
          </div>
        ) : cart.length === 0 ? (
          <div className="ck-empty">
            <span className="ck-empty-icon"><ShoppingBag size={28} aria-hidden /></span>
            <p className="ck-muted">Add dishes from one shop, or mix two or three shops on the same lane for one delivery fee.</p>
            <button className="ck-btn ck-btn-flame" type="button" onClick={() => { setCartOpen(false); setBrowseMode("dish"); go("browse"); }}>Browse dishes <ArrowRight size={18} aria-hidden /></button>
          </div>
        ) : (
          <div className="ck-receipt">
            {(plan.streetCart ? [...plan.pickup, ...plan.shops.filter((shop) => !shop.onLane)] : plan.shops).map((shop) => (
              <section className="ck-receipt-shop" key={shop.id}>
                <div className="ck-receipt-head"><strong>{shop.name}</strong><small>{plan.streetCart ? (shop.onLane ? `Stop ${plan.pickup.findIndex((item) => item.id === shop.id) + 1} of ${plan.laneShops}` : "Own rider, off the lane") : `${cityShops.find((item) => item.id === shop.id)?.distance ?? 0} m away`}</small></div>
                {shop.lines.map((line) => (
                  <div className="ck-line" key={line.id}>
                    <span className="ck-line-name">{line.name}<small className="tnum">{money(line.price)} each</small></span>
                    <span className="ck-stepper is-small" role="group" aria-label={`${line.name}, ${line.quantity}`}>
                      <button type="button" aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.id, -1)}><Minus size={14} aria-hidden /></button>
                      <b className="tnum">{line.quantity}</b>
                      <button type="button" aria-label={`Add one more ${line.name}`} onClick={() => changeQuantity(line.id, 1)}><Plus size={14} aria-hidden /></button>
                    </span>
                    <span className="ck-line-amount tnum">{money(line.price * line.quantity)}</span>
                    <button type="button" className="ck-line-remove" aria-label={`Remove ${line.name} from your bag`} onClick={() => removeLine(line.id)}><Trash2 size={16} aria-hidden /></button>
                  </div>
                ))}
              </section>
            ))}
            {kitLines.length > 0 && (
              <section className="ck-receipt-shop">
                <div className="ck-receipt-head"><strong>Instamart kits</strong><small>Delivered separately</small></div>
                {kitLines.map((line) => (
                  <div className="ck-line" key={line.id}>
                    <span className="ck-line-name">{line.name}<small className="tnum">{money(line.price)} each</small></span>
                    <span className="ck-stepper is-small" role="group" aria-label={`${line.name}, ${line.quantity}`}>
                      <button type="button" aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.id, -1)}><Minus size={14} aria-hidden /></button>
                      <b className="tnum">{line.quantity}</b>
                      <button type="button" aria-label={`Add one more ${line.name}`} onClick={() => changeQuantity(line.id, 1)}><Plus size={14} aria-hidden /></button>
                    </span>
                    <span className="ck-line-amount tnum">{money(line.price * line.quantity)}</span>
                    <button type="button" className="ck-line-remove" aria-label={`Remove ${line.name} from your bag`} onClick={() => removeLine(line.id)}><Trash2 size={16} aria-hidden /></button>
                  </div>
                ))}
              </section>
            )}
            {plan.shops.length > 0 && (
              <div className="ck-receipt-links">
                <button type="button" className="ck-link ck-link-sm" onClick={() => { setCartOpen(false); setLaneOnly(true); setBrowseMode("restaurant"); go("browse"); }}><Plus size={15} aria-hidden /> Add from another shop on this lane</button>
                {plan.streetCart && <button type="button" className="ck-link ck-link-sm" onClick={() => { setCartOpen(false); go("streetcart"); }}><Route size={15} aria-hidden /> See the route</button>}
              </div>
            )}
            <dl className="ck-totals">
              <div><dt>Items</dt><dd className="tnum">{money(plan.subtotal + kitTotal)}</dd></div>
              {plan.shops.length > 1 ? (
                <>
                  <div className="is-strike"><dt>{plan.shops.length} separate delivery fees</dt><dd className="tnum"><s>{money(plan.separateFees)}</s></dd></div>
                  <div><dt>{plan.streetCart ? `One StreetCart fee${plan.shops.length > plan.laneShops ? ` + ${plan.shops.length - plan.laneShops} off-lane` : ""}` : "Delivery fees"}</dt><dd className="tnum">{money(plan.fees)}</dd></div>
                  {plan.savings > 0 && <div className="is-save"><dt>StreetCart saving</dt><dd className="tnum">−{money(plan.savings)}</dd></div>}
                </>
              ) : plan.shops.length === 1 ? (
                <div><dt>Delivery fee</dt><dd className="tnum">{money(plan.fees)}</dd></div>
              ) : null}
              {walletUse > 0 && <div className="is-save"><dt>Mess Wallet</dt><dd className="tnum">−{money(walletUse)}</dd></div>}
              <div className="is-total"><dt>To pay</dt><dd className="tnum">{money(payable)}</dd></div>
            </dl>
            {wallet > 0 && (
              <label className="ck-check"><input type="checkbox" checked={useWallet} onChange={(event) => setUseWallet(event.target.checked)} /><span>Use my Mess Wallet <small>Balance {money(wallet)}</small></span></label>
            )}
          </div>
        )}
      </Drawer>

      <Drawer
        open={shopMenu !== null}
        onOpenChange={(open) => { if (!open) setOpenShop(null); }}
        container={frameEl}
        title={shopMenu?.name ?? ""}
        description={shopMenu ? `${shopMenu.cuisine} · ${shopMenu.distance} m · ${shopMenu.eta} min · ★ ${shopMenu.rating}` : undefined}
        footer={shopMenu ? (
          <div className="ck-actions">
            <button type="button" className="ck-btn ck-btn-ghost" onClick={() => { setOpenShop(null); setLaneOnly(true); setBrowseMode("restaurant"); }}><Navigation size={17} aria-hidden /> Shops on this lane</button>
            {cartCount > 0 && <button type="button" className="ck-btn ck-btn-flame" onClick={() => { setOpenShop(null); setCartOpen(true); }}>View bag · {cartCount}</button>}
          </div>
        ) : undefined}
      >
        {shopMenu && <ul className="ck-rows">{menuOf(shopMenu.id).map((dish) => dishRow(dish, false))}</ul>}
      </Drawer>

      <Drawer
        open={locationOpen}
        onOpenChange={setLocationOpen}
        container={frameEl}
        kind="dialog"
        title="Where are you?"
        description="Pick your campus or area. This demo covers three places."
      >
        <label className="ck-search">
          <Search size={19} aria-hidden />
          <span className="sr-only">Pincode, campus or area</span>
          <input value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="Pincode, campus or area" inputMode="search" />
        </label>
        <ul className="ck-places">
          {placeMatches.map((place) => (
            <li key={place.id}>
              <button type="button" className={place.id === locationId ? "is-on" : ""} aria-current={place.id === locationId ? "true" : undefined} onClick={() => setPlace(place.id)}>
                <MapPin size={18} aria-hidden />
                <span><strong>{place.label}</strong><small>{place.detail}</small></span>
                <span className="tnum">{place.pin}</span>
                {place.id === locationId && <Check size={18} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        {placeMatches.length === 0 && <p className="ck-muted">Not in this demo yet. Try 362520, 560034 or 500007.</p>}
        <p className="ck-fine">Food delivery works in all three. Instamart kits deliver in 560034 and 500007. Dineout tables book in 500007.</p>
      </Drawer>
    </div>
  );
}
