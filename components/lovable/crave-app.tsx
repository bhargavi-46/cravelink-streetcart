"use client";

/*
 * Date.now() and refs are read only inside event handlers and effects, never while rendering. The screens are
 * built by helper functions (renderHome and the rest), and the lint rules can't tell that the click handlers
 * made there run later, so these two rules are off for this file.
 */
/* eslint-disable react-hooks/purity, react-hooks/refs */
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  CookingPot,
  Copy,
  CupSoda,
  Gift,
  Hourglass,
  ImagePlus,
  LayoutGrid,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  Minus,
  Monitor,
  Moon,
  MoreHorizontal,
  Navigation,
  Plus,
  QrCode,
  Receipt,
  Route,
  Search,
  Send,
  ShoppingBag,
  Smartphone,
  Square,
  Star,
  Sun,
  Trash2,
  UtensilsCrossed,
  Vault as VaultIcon,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ClipboardEvent, type DragEvent } from "react";
import {
  CATEGORIES,
  CLOSED,
  OFFERS,
  alternativeFor,
  dishById,
  dishesIn,
  kitFor,
  menuOf,
  offerFor,
  restaurantOf,
  restaurantsIn,
  type Category,
  type CityId,
  type Dish,
  type Offer,
  type Temp,
} from "@/lib/lovable/catalog";
import { billFor, type BagLine } from "@/lib/lovable/checkout";
import { readCraving, type CraveSignal } from "@/lib/lovable/crave-parse";
import { isDineoutLive, isInstamartLive, type HostelSetup, type LocationPin } from "@/lib/lovable/cravelink-rules";
import { bestDish, bookable, findDishes } from "@/lib/lovable/match";
import { SAMPLE_MENU_TEXT, computeRebate, draftRequest, flagDisliked, mealSlots, nextMonday, parseMenu, shortDate, type MealSlot, type MessMenu, type Policy } from "@/lib/lovable/messoff";
import { checkOffer, offerWindow } from "@/lib/lovable/offers";
import { LANE_FEE, LANE_SPAN, SHOP_FEE, cancelStop, delayStop, planCart, startTracking, type TrackedOrder } from "@/lib/lovable/streetcart";
import { ADDON_PRICE, VAULT_DAYS, afterCancel, daysLeft, economics, giftParam, mintTokens, newCode, receiveGift, redeem, release, reserve, send, statusOf, usable, whatsapp, type VaultToken } from "@/lib/lovable/vault";
import { approve, balance, lockedMeals, pendingAmount, refund, sendForApproval, spend, type LedgerEntry, type SkipRequest } from "@/lib/lovable/wallet";
import { Countdown, DraftInput, FoodImage, Qr, Segmented, Toast, VegMark, listNames, money, plural } from "./bits";
import { Drawer } from "./drawer";
import { McpPanel, type ScenarioNumber } from "./mcp-panel";
import { OrderTracker } from "./order-tracker";
import { draftStore, showToast, traceStore, type Server, type TraceLine } from "./stores";

type Screen = "home" | "crave" | "browse" | "detail" | "streetcart" | "vault" | "dine";
type CravePath = "order" | "make" | "dineout";
type BrowseMode = "dish" | "restaurant";
type DineTab = "dineout" | "mess";

type TraceCall = { endpoint: Server; tool: string; status?: "ok" | "gated" | "error"; input: Record<string, unknown>; output: Record<string, unknown> };

type CraveResult = {
  signal: CraveSignal;
  how: string;
  input: string;
  asked: string[];
  picks: Dish[];
  guessed: boolean;
  exact: boolean;
  elsewhere: { area: string; city: CityId } | null;
  swapped: string[];
};

type PlacedOrder = { tracked: TrackedOrder; banked: number; kits: string[]; total: number };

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
type SpeechWindow = Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };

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
const VAULT_KEY = "cravelink.vault.v2";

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
const endpointUrl: Record<Server, string> = { food: "mcp.swiggy.com/food", im: "mcp.swiggy.com/im", dineout: "mcp.swiggy.com/dineout", local: "this app (no Swiggy tool)" };
const TEMP_LABEL: Record<Temp, string> = { hot: "Hot main, picked up first", snack: "Snack", cold: "Cold, picked up last" };
const CATEGORY_LABEL: Record<Category | "All", string> = { All: "All", Biryani: "Biryani", Momos: "Momos", Pizza: "Pizza", "Rolls & Bowls": "Rolls & bowls", "Shakes & Desserts": "Shakes & desserts", "Buffet/Dineout": "Buffets" };

type Place = { id: CityId; label: string; short: string; pin: LocationPin; detail: string; city: string; landmark: string; lat: number; lng: number };
const locations: Place[] = [
  { id: "diu", label: "Diu Campus", short: "Diu", pin: "362520", detail: "Campus Gate, Diu", city: "Diu", landmark: "Campus Gate", lat: 20.7144, lng: 70.9874 },
  { id: "bengaluru", label: "Koramangala", short: "Koramangala", pin: "560034", detail: "5th Block, Bengaluru", city: "Bengaluru", landmark: "5th Block", lat: 12.9352, lng: 77.6245 },
  { id: "hyderabad", label: "Habsiguda", short: "Habsiguda", pin: "500007", detail: "Habsiguda X Roads, Hyderabad", city: "Hyderabad", landmark: "Habsiguda X Roads", lat: 17.4062, lng: 78.5434 },
];
const placeOf = (id: CityId): Place => locations.find((place) => place.id === id) ?? locations[0]!;
const geo = (place: Place) => ({ latitude: place.lat, longitude: place.lng });
const pad = (n: number) => String(n).padStart(2, "0");
/** A mess meal's key in the wallet ledger: unique across weeks, unlike "Monday-Lunch". */
const mealKey = (slot: Pick<MealSlot, "date" | "meal">) => `${slot.date.getFullYear()}-${pad(slot.date.getMonth() + 1)}-${pad(slot.date.getDate())}-${slot.meal}`;
const shortCode = (prefix: string) => newCode(prefix, new Set()).slice(0, prefix.length + 5);
const day = (at: number) => new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** What a location switch asks each Swiggy MCP server, and how each one answers in that pin. */
function serviceCalls(place: Place): TraceCall[] {
  const shops = restaurantsIn(place.id);
  return [
    { endpoint: "food", tool: "search_restaurants", input: { query: "open now", ...geo(place) }, output: { pin_code: place.pin, serviceable: true, restaurants_open: shops.filter((shop) => !CLOSED[shop.id]).length, nearest: shops[0]?.name } },
    isInstamartLive(place.pin)
      ? { endpoint: "im", tool: "search_products", input: { query: "meal kits", ...geo(place) }, output: { pin_code: place.pin, serviceable: true, products: 18 } }
      : { endpoint: "im", tool: "search_products", status: "gated", input: { query: "meal kits", ...geo(place) }, output: { message: `Instamart doesn't deliver to ${place.pin} yet` } },
    isDineoutLive(place.pin)
      ? { endpoint: "dineout", tool: "search_restaurants_dineout", input: { query: "buffet", ...geo(place) }, output: { restaurants: 6, top: `${dineoutDeal.restaurant} · ${dineoutDeal.title}` } }
      : { endpoint: "dineout", tool: "search_restaurants_dineout", status: "gated", input: { query: "buffet", ...geo(place) }, output: { message: `Dineout table booking isn't live near ${place.pin} in this demo` } },
  ];
}

function toLine(dish: Dish): BagLine {
  const shop = restaurantOf(dish);
  const offer = offerFor(dish.id);
  return { id: dish.id, dishId: dish.id, name: dish.name, restaurantId: shop.id, restaurant: shop.name, laneX: shop.laneX, price: dish.price, quantity: 1, temp: dish.temp, prep: dish.prep, image: dish.image, emoji: dish.emoji, kind: "food", ...(offer?.channel === "food" ? { offerId: offer.id, bank: true } : {}) };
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

export function CraveApp() {
  const [screen, setScreen] = useState<Screen>("home");
  const [backTo, setBackTo] = useState<Screen>("home");
  const [locationId, setLocationId] = useState<CityId>("diu");
  const location = placeOf(locationId);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [switchTo, setSwitchTo] = useState<CityId | null>(null);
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
  const [dealsOnly, setDealsOnly] = useState(false);
  const [openShop, setOpenShop] = useState<string | null>(null);
  const [laneOnly, setLaneOnly] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [listening, setListening] = useState(false);
  const [craveResult, setCraveResult] = useState<CraveResult | null>(null);
  const [carts, setCarts] = useState<Partial<Record<CityId, BagLine[]>>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [bagView, setBagView] = useState<"bag" | "track">("bag");
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [orderCount, setOrderCount] = useState(0);
  const [useWallet, setUseWallet] = useState(true);
  const [mess, setMess] = useState<{ requests: SkipRequest[]; ledger: LedgerEntry[] }>({ requests: [], ledger: [] });
  const [dineTab, setDineTab] = useState<DineTab>("dineout");
  const [inspectorOpen, setInspectorOpen] = useState(false);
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
  const [vault, setVault] = useState<VaultToken[]>([]);
  const [closed, setClosed] = useState<Record<string, string>>(CLOSED);
  const [counterId, setCounterId] = useState<string | null>(null);
  const [sendId, setSendId] = useState<string | null>(null);
  const [sendName, setSendName] = useState("");
  const [dealToBuy, setDealToBuy] = useState<Offer | null>(null);
  const [giftFrom, setGiftFrom] = useState<VaultToken | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [dark, flipTheme] = useTheme();
  const menuInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const rpcCounter = useRef(0);
  const lastSignalRef = useRef<{ signal: CraveSignal; input: string } | null>(null);
  const traceClock = useRef(0);
  const liveRef = useRef(false);
  const vaultLoaded = useRef(false);
  const sessionStart = useRef(0);
  const messRef = useRef(mess);
  const focusMain = useRef(false);

  const instamartLive = isInstamartLive(location.pin);
  const dineoutLive = isDineoutLive(location.pin);
  const cityDishes = useMemo(() => dishesIn(locationId), [locationId]);
  const cityShops = useMemo(() => restaurantsIn(locationId), [locationId]);
  const isOpen = (restaurantId: string) => !closed[restaurantId];
  const selectedDish = cityDishes.find((dish) => dish.id === selectedId) ?? cityDishes[0]!;
  const selectedShop = restaurantOf(selectedDish);
  const isBuffet = selectedDish.category === "Buffet/Dineout";
  const kit = kitFor(selectedDish, hostelSetup);
  const slot = dineoutDeal.slots.find((item) => item.id === slotId) ?? dineoutDeal.slots[0]!;
  const bookingCost = dineoutDeal.price * guests;

  const cart = carts[locationId] ?? [];
  const wallet = balance(mess.ledger);
  const pending = pendingAmount(mess.requests);
  const walletForBooking = payFromWallet ? Math.min(wallet, bookingCost) : 0;
  const bill = billFor(cart, { wallet, useWallet });
  const plan = bill.plan;
  const foodLines = cart.filter((line) => line.kind !== "kit");
  const kitLines = cart.filter((line) => line.kind === "kit");
  const cartCount = cart.reduce((total, line) => total + line.quantity, 0);
  const cartShopIds = plan.shops.map((shop) => shop.id);
  const closedInBag = plan.shops.filter((shop) => closed[shop.id]);
  const vaultReady = now ? vault.filter((token) => usable(token, now)).length : 0;

  const rebate = messMenu ? computeRebate(messMenu, skippedMeals, policy, new Date(now)) : null;
  const locks = lockedMeals(mess.requests);
  const newClaims = rebate ? rebate.claimable.filter((item) => !locks.has(mealKey(item))) : [];
  const walletPicks = cityDishes.filter((dish) => dish.category !== "Buffet/Dineout" && isOpen(dish.restaurantId) && dish.price <= wallet).sort((a, b) => b.price - a.price).slice(0, 4);

  /** One open dish from each shop in turn, so the home page isn't three biryanis in a row. */
  const popular = useMemo(() => {
    const byShop = new Map<string, Dish[]>();
    for (const dish of cityDishes) if (dish.category !== "Buffet/Dineout" && !closed[dish.restaurantId]) byShop.set(dish.restaurantId, [...(byShop.get(dish.restaurantId) ?? []), dish]);
    const lists = [...byShop.values()];
    const out: Dish[] = [];
    for (let i = 0; out.length < 8 && lists.some((list) => list[i]); i++) for (const list of lists) if (list[i] && out.length < 8) out.push(list[i]!);
    return out;
  }, [cityDishes, closed]);
  const heroDishes = useMemo(() => CATEGORIES.map((item) => cityDishes.find((dish) => dish.category === item)).filter((dish): dish is Dish => Boolean(dish)), [cityDishes]);
  const cityOffers = useMemo(() => OFFERS.filter((offer) => dishById(offer.dishId)?.city === locationId), [locationId]);

  /** Shops that can join the bag's lane: all within 500m of every shop already in it. */
  const laneFits = (laneX: number) => {
    const xs = plan.shops.filter((shop) => !plan.streetCart || shop.onLane).map((shop) => shop.laneX);
    if (xs.length === 0) return laneX <= LANE_SPAN;
    return Math.max(...xs, laneX) - Math.min(...xs, laneX) <= LANE_SPAN;
  };

  const browseDishes = useMemo(() => {
    const words = browseQuery.trim().toLowerCase();
    return cityDishes
      .filter(
        (dish) =>
          (category === "All" || dish.category === category) &&
          (vegFilter === "all" || (vegFilter === "veg" ? dish.veg : !dish.veg)) &&
          (priceCap === 0 || dish.price < priceCap) &&
          (!quickOnly || (dish.prep > 0 && dish.prep <= 12)) &&
          (!dealsOnly || Boolean(offerFor(dish.id))) &&
          (!words || `${dish.name} ${dish.restaurant} ${dish.category}`.toLowerCase().includes(words)),
      )
      .sort((a, b) => Number(Boolean(closed[a.restaurantId])) - Number(Boolean(closed[b.restaurantId])));
  }, [cityDishes, category, vegFilter, priceCap, quickOnly, dealsOnly, browseQuery, closed]);
  const filtersOn = category !== "All" || vegFilter !== "all" || priceCap > 0 || quickOnly || dealsOnly || browseQuery.length > 0;
  const clearFilters = () => {
    setCategory("All");
    setVegFilter("all");
    setPriceCap(0);
    setQuickOnly(false);
    setDealsOnly(false);
    setBrowseQuery("");
  };

  const placeMatches = useMemo(() => {
    const words = locationQuery.trim().toLowerCase();
    return locations.filter((place) => !words || `${place.label} ${place.detail} ${place.city} ${place.pin}`.toLowerCase().includes(words));
  }, [locationQuery]);

  useEffect(() => {
    messRef.current = mess;
  }, [mess]);

  // A new screen starts at the top, moved before the browser paints so it never flashes the old scroll position.
  // After a tab press, keyboards and screen readers land on the new screen rather than on the tab.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (focusMain.current) {
      focusMain.current = false;
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [screen]);

  useEffect(() => {
    fetch("/api/mcp")
      .then((response) => response.json() as Promise<{ live?: boolean }>)
      .then((status) => {
        liveRef.current = Boolean(status.live);
        setMcpLive(Boolean(status.live));
      })
      .catch(() => undefined);
    // Saved things are read after the first paint, so the server and browser render the same page.
    void Promise.resolve().then(() => {
      const started = Date.now();
      sessionStart.current = started;
      setStartedAt(started);
      setNow(started);
      let saved: VaultToken[] = [];
      try {
        if (window.localStorage.getItem("cravelink.view") === "phone") setPhoneView(true);
        const raw = JSON.parse(window.localStorage.getItem(VAULT_KEY) ?? "[]") as VaultToken[];
        saved = Array.isArray(raw) ? raw.filter((token) => token?.id && token.restaurantId).map((token) => (token.state === "in-bag" ? { ...token, state: "banked" } : token)) : [];
      } catch {
        /* first visit */
      }
      const gift = new URLSearchParams(window.location.search).get("gift");
      if (gift) {
        const received = receiveGift(saved, gift, started);
        window.history.replaceState(null, "", window.location.pathname);
        if (received.ok) {
          saved = received.tokens;
          setGiftFrom(received.tokens[0]!);
          setScreen("vault");
        } else showToast(received.error);
      }
      vaultLoaded.current = true;
      setVault(saved);
    });
    const minute = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(minute);
  }, []);

  useEffect(() => {
    if (!vaultLoaded.current) return;
    try {
      window.localStorage.setItem(VAULT_KEY, JSON.stringify(vault.slice(0, 60)));
    } catch {
      /* storage off */
    }
  }, [vault]);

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

  const go = (next: Screen) => {
    setBackTo(screen === "detail" ? backTo : screen);
    setScreen(next);
    setMenuOpen(false);
    setOpenShop(null);
    focusMain.current = true;
  };

  const setCartFor = (city: CityId, update: (lines: BagLine[]) => BagLine[]) => setCarts((all) => ({ ...all, [city]: update(all[city] ?? []) }));
  const setCart = (update: (lines: BagLine[]) => BagLine[]) => setCartFor(locationId, update);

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

  /* ───────── MCP log ───────── */

  /** Streams calls into the log one by one, the way a live MCP session would answer them. */
  const appendTraceBatch = (calls: TraceCall[]) => {
    const start = Math.max(Date.now(), traceClock.current);
    traceClock.current = start + calls.length * 220;
    calls.forEach((call, index) => {
      window.setTimeout(() => {
        rpcCounter.current += 1;
        const rpcId = rpcCounter.current;
        const goesLive = liveRef.current && call.endpoint !== "dineout" && call.endpoint !== "local" && LIVE_TOOLS.includes(call.tool);
        const entry: TraceLine = {
          id: `${Date.now()}-${rpcId}`,
          rpcId,
          tool: call.tool,
          server: call.endpoint,
          endpoint: endpointUrl[call.endpoint],
          latency: call.endpoint === "local" ? 1 : 64 + ((rpcId * 37) % 96),
          status: call.status ?? "ok",
          source: call.endpoint === "local" ? "prototype" : goesLive ? "live-pending" : "simulated",
          time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
          input: call.input,
          output: call.output,
        };
        traceStore.set((current) => [entry, ...current].slice(0, 40));
        if (goesLive) askLive(entry, call);
      }, start - Date.now() + index * 220);
    });
  };

  /** With a Swiggy proxy on the server, search calls also go to the real MCP; the log keeps the simulated answer if it fails. */
  const askLive = (entry: TraceLine, call: TraceCall) => {
    const began = Date.now();
    const settle = (patch: Partial<TraceLine>) => traceStore.set((current) => current.map((line) => (line.id === entry.id ? { ...line, ...patch } : line)));
    fetch("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ server: call.endpoint, request: { jsonrpc: "2.0", id: entry.rpcId, method: "tools/call", params: { name: call.tool, arguments: call.input } } }),
    })
      .then((response) => response.json() as Promise<{ result?: Record<string, unknown>; error?: { message?: string } }>)
      .then((answer) => {
        if (answer.error) settle({ source: "live-failed", liveError: answer.error.message ?? "Swiggy MCP refused the call" });
        else settle({ source: "live", latency: Date.now() - began, output: answer.result ?? {} });
      })
      .catch(() => settle({ source: "live-failed", liveError: "The app's server didn't answer" }));
  };

  /* ───────── Places and bags ───────── */

  const setPlace = (next: CityId, quiet = false) => {
    const had = cart.length;
    const waiting = carts[next]?.length ?? 0;
    setLocationId(next);
    setLocationOpen(false);
    setSwitchTo(null);
    setOpenShop(null);
    setLaneOnly(false);
    setBooking(null);
    if (quiet) return;
    appendTraceBatch(serviceCalls(placeOf(next)));
    showToast(`Delivering to ${placeOf(next).label}, ${placeOf(next).pin}.${had ? ` Your ${location.short} bag is saved.` : ""}${waiting ? ` Your ${placeOf(next).short} bag is back: ${plural(waiting, "item")}.` : ""}`);
  };

  /** Asks first when the bag has something in it; each place keeps its own bag. */
  const askPlace = (next: CityId) => {
    if (next === locationId) {
      setLocationOpen(false);
      return;
    }
    if (cart.length > 0) {
      setLocationOpen(false);
      setSwitchTo(next);
      return;
    }
    setPlace(next);
  };

  /** Moves to another city and keeps the same kind of dish on screen. */
  const switchKeepingDish = (next: CityId) => {
    const nextPlace = placeOf(next);
    const twin = dishesIn(next).find((dish) => dish.kit === selectedDish.kit) ?? (selectedDish.keys[0] ? bestDish(selectedDish.keys[0], next, nextPlace.pin) : null);
    setPlace(next, true);
    appendTraceBatch(serviceCalls(nextPlace));
    showToast(`Delivering to ${nextPlace.label}, ${nextPlace.pin}${cart.length ? `. Your ${location.short} bag is saved` : ""}`);
    if (twin) setSelectedId(twin.id);
  };

  const quantityOf = (id: string) => cart.find((line) => line.id === id)?.quantity ?? 0;

  /** Adds a dish, checking the shop is open and, for a deal, the per-order limit. */
  const addDish = (dish: Dish, quiet = false, city: CityId = locationId) => {
    if (closed[dish.restaurantId]) {
      showToast(`${dish.restaurant}: ${closed[dish.restaurantId]}`);
      return false;
    }
    const line = toLine(dish);
    const offer = line.offerId ? offerFor(dish.id) : undefined;
    const have = (carts[city] ?? []).find((item) => item.id === dish.id)?.quantity ?? 0;
    if (offer) {
      const check = checkOffer(offer, { now: Date.now(), startedAt: sessionStart.current, quantity: have + 1, pin: placeOf(city).pin });
      if (!check.ok) {
        showToast(`${offer.title} on ${dish.name}: ${check.reason}`);
        return false;
      }
    }
    setCartFor(city, (current) => (current.some((item) => item.id === line.id) ? current.map((item) => (item.id === line.id ? { ...item, quantity: item.quantity + 1 } : item)) : [...current, line]));
    appendTraceBatch([{ endpoint: "food", tool: "update_food_cart", input: { restaurantId: line.restaurantId, restaurantName: line.restaurant, cartItems: [{ menu_item_id: line.id, quantity: have + 1 }] }, output: { item: line.name, price_inr: line.price, pin_code: placeOf(city).pin, ...(offer ? { offer: offer.title, free_items: have + 1 } : {}) } }]);
    if (!quiet) showToast(offer && have === 0 ? `${dish.name}: Buy 1 Get 1. The free one goes to your Vault unless you change it in your bag.` : `${dish.name} added to your bag`);
    return true;
  };

  const addKit = () => {
    if (!instamartLive || !kit.available) return;
    const id = `kit-${selectedDish.id}-${hostelSetup}`;
    const line: BagLine = { id, name: kit.title, restaurantId: "instamart", restaurant: "Instamart", laneX: 0, price: kit.price, quantity: 1, temp: "snack", prep: 0, image: selectedDish.image, emoji: "🧺", kind: "kit" };
    setCart((current) => (current.some((item) => item.id === id) ? current.map((item) => (item.id === id ? { ...item, quantity: item.quantity + 1 } : item)) : [...current, line]));
    appendTraceBatch([{ endpoint: "im", tool: "update_cart", input: { items: [{ skuId: id, spinId: `${id}-1`, quantity: quantityOf(id) + 1 }] }, output: { item: kit.title, price_inr: kit.price, pin_code: location.pin } }]);
    showToast(`${kit.title} added to your bag`);
  };

  const removeLine = (id: string) => {
    const line = cart.find((item) => item.id === id);
    if (line?.kind === "vault" && line.tokenId) {
      setVault((tokens) => release(tokens, line.tokenId!));
      setCart((current) => current.filter((item) => item.id !== id && item.id !== `addon:${line.tokenId}`));
      showToast(`${line.name} is back in your Vault`);
      return;
    }
    setCart((current) => current.filter((item) => item.id !== id));
  };

  const changeQuantity = (id: string, delta: number) => {
    const line = cart.find((item) => item.id === id);
    if (!line) return;
    if (delta > 0 && line.offerId) {
      const offer = offerFor(line.dishId ?? "");
      if (offer && line.quantity + delta > offer.maxPerOrder) {
        showToast(`${offer.title}: up to ${offer.maxPerOrder} per order`);
        return;
      }
    }
    if (line.quantity + delta <= 0) {
      removeLine(id);
      return;
    }
    setCart((current) => current.map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item)));
  };

  const setBank = (id: string, bank: boolean) => setCart((current) => current.map((item) => (item.id === id ? { ...item, bank } : item)));

  /** Swaps a closed shop's dish for the nearest open match. */
  const swapLine = (line: BagLine) => {
    const dish = line.dishId ? dishById(line.dishId) : undefined;
    const alt = dish ? alternativeFor(dish, isOpen) : null;
    if (!alt) {
      showToast("No open shop nearby makes anything like it. Remove it to carry on.");
      return;
    }
    const next = toLine(alt);
    setCart((current) => {
      const rest = current.filter((item) => item.id !== line.id);
      return rest.some((item) => item.id === next.id) ? rest.map((item) => (item.id === next.id ? { ...item, quantity: item.quantity + line.quantity } : item)) : [...rest, { ...next, quantity: line.quantity }];
    });
    showToast(`Swapped for ${alt.name} from ${alt.restaurant}`);
  };

  /* ───────── Finding a craving ───────── */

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
    const offer = offerFor(dish.id);
    appendTraceBatch([
      { endpoint: "food", tool: "search_menu", input: { query: dish.name, restaurantIdOfAddedItem: dish.restaurantId, ...geo(location) }, output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: dish.veg, inStock: closed[dish.restaurantId] ? 0 : 1, ...(offer ? { offer: offer.title } : {}) }] } },
      ...(path === "dineout" && isDineoutLive(location.pin) ? dineoutCalls(location) : []),
    ]);
  };

  const reserveTable = () => {
    const id = `DO-${location.pin}-${slot.id}`;
    const at = Date.now();
    let fromWallet = walletForBooking;
    if (fromWallet > 0) {
      const spent = spend(mess.ledger, fromWallet, id, `Dineout table ${id}`, at);
      if (spent.ok) setMess((current) => ({ ...current, ledger: spent.ledger }));
      else fromWallet = 0;
    }
    appendTraceBatch([
      {
        endpoint: "dineout",
        tool: "book_table",
        input: { restaurantId: dineoutDeal.restaurantId, slotId: slot.id, itemId: dineoutDeal.itemId, guestCount: guests },
        output: { bookingId: id, status: "CONFIRMED", restaurant: dineoutDeal.restaurant, time: slot.time, guests, bill_inr: bookingCost, mess_wallet_inr: fromWallet, pay_at_venue_inr: bookingCost - fromWallet },
      },
    ]);
    setBooking({ id, time: slot.time, guests, fromWallet });
    showToast(fromWallet > 0 ? `Table booked for ${slot.time}, ${money(fromWallet)} paid from your Mess Wallet` : `Table for ${guests} booked at ${slot.time}, ${dineoutDeal.restaurant}`);
  };

  const canMatch = (signal: CraveSignal) => signal.city !== null || findDishes(signal.words, locationId, location.pin).picks.length > 0;

  /** Reads a craving and lays out what it found: the dish words, the city check, and the dishes that match. */
  const matchCraving = (signal: CraveSignal, placeId: CityId, how: string, input: string) => {
    const here = placeOf(placeId);
    const spotted = signal.city as CityId | null;
    const elsewhere = spotted !== null && spotted !== placeId ? { area: signal.area ?? placeOf(spotted).city, city: spotted } : null;
    lastSignalRef.current = { signal, input };
    const found = findDishes(signal.words, placeId, here.pin);
    const swapped: string[] = [];
    const open = found.picks
      .map((dish) => {
        if (!closed[dish.restaurantId]) return dish;
        const alt = alternativeFor(dish, isOpen);
        if (alt) swapped.push(`${dish.restaurant} is closed, so here’s ${alt.name} from ${alt.restaurant}`);
        return alt ?? dish;
      })
      .filter((dish, index, list) => list.indexOf(dish) === index);
    const picks = open.length ? open : dishesIn(placeId).filter((dish) => bookable(dish, here.pin) && !closed[dish.restaurantId]).slice(0, 3);
    setCraveResult({ signal, how, input, asked: found.asked, picks, guessed: found.picks.length === 0, exact: spotted === placeId, elsewhere, swapped });
    setScreen("crave");
    appendTraceBatch([
      { endpoint: "food", tool: "search_restaurants", input: { query: signal.words.slice(0, 60) || picks[0]!.name, ...geo(here) }, output: { best_match: picks[0]!.name, restaurant: picks[0]!.restaurant, spotted_in: signal.area ?? "not stated", exact_spot: spotted === placeId } },
      ...picks.map((dish): TraceCall => ({ endpoint: "food", tool: "search_menu", input: { query: dish.name, restaurantIdOfAddedItem: dish.restaurantId, ...geo(here) }, output: { items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, isVeg: dish.veg }] } })),
      ...(signal.buffet && isDineoutLive(here.pin) ? dineoutCalls(here) : []),
    ]);
    showToast(elsewhere ? `Spotted in ${elsewhere.area}. Closest match in ${here.city}` : spotted === placeId ? `Exact spot: ${picks[0]!.restaurant}, ${here.city}` : `Found ${listNames(picks.map((dish) => dish.name))}`);
  };

  /** Moves to the city a post came from and matches the same craving there. */
  const rematchIn = (target: CityId, how: string) => {
    setPlace(target, true);
    appendTraceBatch(serviceCalls(placeOf(target)));
    const last = lastSignalRef.current;
    if (last) matchCraving(last.signal, target, how, last.input);
  };

  /** Adds every matched dish at once; from two shops on one lane, that is a StreetCart. */
  const addAllPicks = (picks: Dish[]) => {
    const food = picks.filter((dish) => dish.category !== "Buffet/Dineout" && quantityOf(dish.id) === 0);
    const added = food.filter((dish) => addDish(dish, true));
    const shops = new Set([...cart.filter((line) => line.kind !== "kit").map((line) => line.restaurantId), ...added.map((dish) => dish.restaurantId)]).size;
    showToast(shops > 1 ? `${plural(added.length, "dish", "dishes")} added. ${shops} shops, one StreetCart rider` : `${plural(added.length, "dish", "dishes")} added to your bag`);
    if (shops > 1) go("streetcart");
  };

  const submitCraving = (value = draftStore.get()) => {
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
      draftStore.set(transcript);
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
    const lib = (loaded.default ?? loaded) as { createWorker: (lang: string) => Promise<{ recognize: (image: string) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> }> };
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
    draftStore.set(link);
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
      addKit();
      return;
    }
    addDish(selectedDish);
  };

  /* ───────── Checkout and the order ───────── */

  const placeOrder = () => {
    if (cart.length === 0) return;
    if (closedInBag.length) {
      showToast(`${listNames(closedInBag.map((shop) => shop.name))} closed. Swap or remove those dishes first.`);
      return;
    }
    const at = Date.now();
    const id = `SC-${location.pin}-${101 + orderCount}`;
    const banked = cart.filter((line) => line.offerId && line.bank && line.dishId);
    const minted = mintTokens(vault, banked.map((line) => ({ dishId: line.dishId!, name: line.name, image: line.image, emoji: line.emoji, restaurantId: line.restaurantId, restaurant: line.restaurant, city: locationId, value: line.price, channel: "food" as const, quantity: line.quantity })), id, at);
    let tokens = [...minted, ...vault];
    const used: string[] = [];
    for (const line of cart.filter((item) => item.kind === "vault" && item.tokenId)) {
      const redemptionId = newCode("RD", new Set(tokens.map((token) => token.redemption?.id ?? "")));
      const result = redeem(tokens, line.tokenId!, "bag", { now: at, redemptionId, addon: cart.some((item) => item.id === `addon:${line.tokenId}`), orderId: id });
      if (result.ok) {
        tokens = result.tokens;
        used.push(`${line.tokenId} (${redemptionId})`);
      }
    }
    setVault(tokens);
    setNow(at);
    let walletPaid = bill.walletUse;
    if (walletPaid > 0) {
      const spent = spend(mess.ledger, walletPaid, id, `Order ${id}`, at);
      if (spent.ok) setMess((current) => ({ ...current, ledger: spent.ledger }));
      else walletPaid = 0;
    }
    const tracked = startTracking(id, plan, { upi: bill.toPay + (bill.walletUse - walletPaid), wallet: walletPaid }, at);
    const pickup = plan.streetCart ? plan.pickup.map((shop) => shop.name) : plan.shops.map((shop) => shop.name);
    const calls: TraceCall[] = [];
    if (foodLines.length > 0) {
      calls.push({
        endpoint: "food",
        tool: "place_food_order",
        input: { addressId: `addr-${location.pin}`, paymentMethod: "UPI", mess_wallet_inr: walletPaid },
        output: { orderId: id, shops: plan.shops.map((shop) => shop.name), pickup_order: pickup.join(" → "), rider: plan.streetCart ? `1 shared rider · ${plan.laneSpan}m lane` : `${plan.shops.length} rider${plan.shops.length > 1 ? "s" : ""}`, item_total_inr: bill.itemTotal, offer_discount_inr: bill.offerDiscount, vault_discount_inr: bill.vaultDiscount, delivery_fees_inr: plan.fees, wallet_inr: walletPaid, to_pay_inr: bill.toPay },
      });
    }
    if (kitLines.length > 0) calls.push({ endpoint: "im", tool: "checkout", input: { addressId: `addr-${location.pin}`, paymentMethod: "UPI" }, output: { orderId: `IM-${location.pin}-${17 + orderCount}`, items: kitLines.map((line) => line.name), eta_minutes: 11 } });
    if (minted.length) calls.push({ endpoint: "local", tool: "vault.mint_tokens", input: { orderId: id, banked: banked.map((line) => `${line.name} ×${line.quantity}`) }, output: { tokens: minted.map((token) => token.id), valid_days: VAULT_DAYS } });
    if (used.length) calls.push({ endpoint: "local", tool: "vault.redeem_tokens", input: { orderId: id }, output: { redeemed: used } });
    appendTraceBatch(calls);
    setOrder({ tracked, banked: minted.length, kits: kitLines.map((line) => line.name), total: bill.toPay });
    setBagView("track");
    setOrderCount((count) => count + 1);
    setCart(() => []);
  };

  const delayOrder = (shopId: string) => {
    if (!order) return;
    const next = delayStop(order.tracked, shopId, 8);
    setOrder({ ...order, tracked: next });
    appendTraceBatch([{ endpoint: "food", tool: "get_food_delivery_status", input: { orderId: order.tracked.id }, output: { status: "PREPARING", delayed_restaurant: shopId, delay_minutes: 8, note: next.notes.at(-1) } }]);
    showToast(next.notes.at(-1) ?? "A kitchen is running late");
  };

  const cancelOrderStop = (shopId: string) => {
    if (!order) return;
    const { order: next, refund: back } = cancelStop(order.tracked, shopId);
    setOrder({ ...order, tracked: next });
    if (back.wallet > 0) setMess((current) => ({ ...current, ledger: refund(current.ledger, back.wallet, `${order.tracked.id}:${shopId}`, `Refund from ${order.tracked.id}`, Date.now()) }));
    setVault((tokens) => afterCancel(tokens, order.tracked.id, shopId));
    appendTraceBatch([{ endpoint: "food", tool: "get_food_delivery_status", input: { orderId: order.tracked.id }, output: { status: "PARTIALLY_CANCELLED", cancelled_restaurant: shopId, refund_upi_inr: back.upi, refund_wallet_inr: back.wallet } }]);
    showToast(next.notes.at(-1) ?? "A shop cancelled");
  };

  /* ───────── Vault ───────── */

  const vaultToBag = (token: VaultToken, addon: boolean) => {
    if (token.city !== locationId) {
      showToast(`Redeem it in ${placeOf(token.city).city}: switch place first`);
      return;
    }
    if (closed[token.restaurantId]) {
      showToast(`${token.restaurant}: ${closed[token.restaurantId]}. Your token keeps until it reopens.`);
      return;
    }
    const held = reserve(vault, token.id, Date.now());
    if (!held.ok) {
      showToast(held.error);
      return;
    }
    setVault(held.tokens);
    const dish = dishById(token.dishId);
    const shop = restaurantOf({ restaurantId: token.restaurantId });
    const base = { restaurantId: token.restaurantId, restaurant: token.restaurant, laneX: shop.laneX };
    const lines: BagLine[] = [{ ...base, id: `vault:${token.id}`, name: token.name, price: 0, value: token.value, quantity: 1, temp: dish?.temp ?? "hot", prep: dish?.prep ?? 10, kind: "vault", tokenId: token.id, dishId: token.dishId, image: token.image, emoji: token.emoji }];
    if (addon) lines.push({ ...base, id: `addon:${token.id}`, name: "Cold drink with your Vault dish", price: ADDON_PRICE, quantity: 1, temp: "cold", prep: 2, image: "/food/lemonade.webp", emoji: "🥤", kind: "addon", tokenId: token.id });
    setCart((current) => [...current, ...lines]);
    appendTraceBatch([
      { endpoint: "local", tool: "vault.hold_token", input: { token: token.id }, output: { state: "in-bag", restaurant: token.restaurant, value_inr: token.value } },
      { endpoint: "food", tool: "update_food_cart", input: { restaurantId: token.restaurantId, cartItems: [{ menu_item_id: token.dishId, quantity: 1 }, ...(addon ? [{ menu_item_id: `${token.restaurantId}-cold-drink`, quantity: 1 }] : [])] }, output: { item: token.name, price_inr: 0, prepaid_by: token.id, ...(addon ? { addon_inr: ADDON_PRICE } : {}) } },
    ]);
    setBagView("bag");
    setCartOpen(true);
  };

  const toggleAddon = (tokenId: string) => {
    const vaultLine = cart.find((item) => item.id === `vault:${tokenId}`);
    if (!vaultLine) return;
    if (cart.some((item) => item.id === `addon:${tokenId}`)) setCart((current) => current.filter((item) => item.id !== `addon:${tokenId}`));
    else setCart((current) => [...current, { ...vaultLine, id: `addon:${tokenId}`, name: "Cold drink with your Vault dish", price: ADDON_PRICE, value: undefined, quantity: 1, temp: "cold", prep: 2, image: "/food/lemonade.webp", emoji: "🥤", kind: "addon", tokenId, dishId: undefined }]);
  };

  const collectAtCounter = () => {
    const token = vault.find((item) => item.id === counterId);
    if (!token) return;
    const redemptionId = newCode("RD", new Set(vault.map((item) => item.redemption?.id ?? "")));
    const result = redeem(vault, token.id, "counter", { now: Date.now(), redemptionId });
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setVault(result.tokens);
    setCounterId(null);
    appendTraceBatch([{ endpoint: "local", tool: "vault.redeem_token", input: { token: token.id, how: "counter", restaurantId: token.restaurantId }, output: { redemptionId, state: "redeemed", second_visit: true } }]);
    showToast(`Collected at ${token.restaurant}. Redemption ${redemptionId}`);
  };

  const sendGift = () => {
    const token = vault.find((item) => item.id === sendId);
    if (!token) return;
    const to = sendName.trim() || "a friend";
    const result = send(vault, token.id, to, Date.now());
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    const link = `${window.location.origin}/?gift=${giftParam(token, "Your friend")}`;
    window.open(whatsapp(`I banked a ${token.name} from ${token.restaurant} for you on Swiggy Vault. It's paid for: open this before ${day(token.expiresAt)} and collect it. ${link}`), "_blank", "noopener");
    setVault(result.tokens);
    setSendId(null);
    setSendName("");
    appendTraceBatch([{ endpoint: "local", tool: "vault.send_token", input: { token: token.id, to }, output: { state: "sent", link_carries_token: true } }]);
    showToast(`Sent to ${to} on WhatsApp`);
  };

  /** A Dineout café deal: pay today, eat one at the café, bank the second for the next visit. */
  const buyDineoutDeal = () => {
    const offer = dealToBuy;
    const dish = offer ? dishById(offer.dishId) : undefined;
    if (!offer || !dish) return;
    const check = checkOffer(offer, { now: Date.now(), startedAt: sessionStart.current, quantity: 1, pin: location.pin, shopClosed: closed[dish.restaurantId] });
    if (!check.ok) {
      showToast(check.reason);
      return;
    }
    const id = `DO-${location.pin}-${(orderCount + 1) * 7 + 400}`;
    const minted = mintTokens(vault, [{ dishId: dish.id, name: dish.name, image: dish.image, emoji: dish.emoji, restaurantId: dish.restaurantId, restaurant: dish.restaurant, city: dish.city, value: dish.price, channel: "dineout", quantity: 1 }], id, Date.now());
    setVault((tokens) => [...minted, ...tokens]);
    setNow(Date.now());
    setOrderCount((count) => count + 1);
    setDealToBuy(null);
    appendTraceBatch([
      { endpoint: "dineout", tool: "book_table", input: { restaurantId: dish.restaurantId, itemId: `${dish.id}-bogo`, guestCount: 1, slot: "now" }, output: { bookingId: id, status: "CONFIRMED", deal: offer.title, paid_inr: dish.price } },
      { endpoint: "local", tool: "vault.mint_tokens", input: { orderId: id, banked: [`${dish.name} ×1`] }, output: { tokens: minted.map((token) => token.id), valid_days: VAULT_DAYS } },
    ]);
    showToast(`Paid ${money(dish.price)}. Enjoy one today; the second is in your Vault for ${VAULT_DAYS} days`);
  };

  /* ───────── MessSkip ───────── */

  /** Puts a read menu on screen with the meals you'd likely skip already ticked. */
  const loadMenu = (text: string, how: string): boolean => {
    const menu = parseMenu(text, nextMonday(new Date()));
    if (!menu) return false;
    const flagged = flagDisliked(menu);
    setMessMenu(menu);
    setSkippedMeals(flagged);
    setPolicy("per-meal");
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

  const toggleMeals = (slots: MealSlot[]) => {
    const open = slots.filter((item) => !locks.has(mealKey(item)));
    if (open.length === 0) {
      showToast("Already sent to the mess office, so it can’t be changed here");
      return;
    }
    const keys = open.map((item) => item.key);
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

  /** The hostel office decides. Simulated here: it approves after a few seconds. */
  const approveLater = (id: string, after: number, place: Place) => {
    window.setTimeout(() => {
      const current = messRef.current;
      const result = approve(current.requests, current.ledger, id, Date.now());
      if (!result.ok) return;
      messRef.current = { requests: result.requests, ledger: result.ledger };
      setMess({ requests: result.requests, ledger: result.ledger });
      const total = balance(result.ledger);
      appendTraceBatch([
        { endpoint: "local", tool: "hostel_office.approve_mess_skip", input: { requestId: id }, output: { status: "APPROVED", credited_inr: result.credited, wallet_inr: total } },
        { endpoint: "food", tool: "search_menu", input: { query: `meals under ₹${total}`, ...geo(place) }, output: { budget_inr: total, funded_by: "approved mess rebate", swiggy_discount_inr: 0, items: dishesIn(place.id).filter((dish) => dish.category !== "Buffet/Dineout" && dish.price <= total).slice(0, 4).map((dish) => ({ menu_item_id: dish.id, name: dish.name, price: dish.price })) } },
        ...(isDineoutLive(place.pin) && dineoutDeal.price <= total ? dineoutCalls(place) : []),
      ]);
      setUseWallet(true);
      setPayFromWallet(true);
      showToast(`Mess office approved ${id}: ${money(result.credited)} added. Wallet ${money(total)}`);
    }, after);
  };

  const sendSkips = (after = 3500, place: Place = location, menu = messMenu, claims = newClaims) => {
    if (!menu) return;
    const meals = claims.map((item) => ({ key: mealKey(item), label: `${shortDate(item.date)} ${item.meal.toLowerCase()}`, amount: menu.rate }));
    const id = shortCode("MR");
    const result = sendForApproval(messRef.current.requests, meals, Date.now(), id);
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    messRef.current = { ...messRef.current, requests: result.requests };
    setMess((current) => ({ ...current, requests: result.requests }));
    appendTraceBatch([{ endpoint: "local", tool: "hostel_office.submit_mess_skip", input: { requestId: id, meals: meals.map((meal) => meal.key) }, output: { status: "PENDING", amount_inr: result.request.amount } }]);
    showToast(`Sent ${plural(meals.length, "meal")} (${money(result.request.amount)}) to the mess office for approval`);
    approveLater(id, after, place);
  };

  /* ───────── Demo scenarios ───────── */

  const runScenario = (number: ScenarioNumber, fromPanel = true) => {
    if (fromPanel && !window.matchMedia("(min-width: 1100px)").matches) setInspectorOpen(false);
    setPhotoPreview("");
    setPhotoName("");
    setCartOpen(false);
    if (number === 1 || number === 4) {
      const placeId: CityId = number === 1 ? "diu" : "hyderabad";
      setPlace(placeId, true);
      draftStore.set(HYD_BUFFET_REEL);
      appendTraceBatch(serviceCalls(placeOf(placeId)));
      matchCraving(readCraving(HYD_BUFFET_REEL), placeId, "Reel", HYD_BUFFET_REEL);
      return;
    }
    if (number === 2) {
      const bengaluru = placeOf("bengaluru");
      setPlace("bengaluru", true);
      setPhotoPreview("/food/hakka-noodles.webp");
      setPhotoName("kettle-noodles-photo.jpg");
      draftStore.set("");
      setSelectedId("blr-hakka-noodles");
      setHostelSetup("kettle");
      setCravePath("make");
      setBackTo("home");
      setScreen("detail");
      const noodles = dishesIn("bengaluru").find((dish) => dish.id === "blr-hakka-noodles")!;
      const kettle = kitFor(noodles, "kettle");
      appendTraceBatch([...serviceCalls(bengaluru), { endpoint: "im", tool: "search_products", input: { query: "hakka noodles kettle kit", ...geo(bengaluru) }, output: kettle.available ? { kit: kettle.title, items: kettle.items, price_inr: kettle.price } : {} }]);
      showToast("Photo matched Hakka Noodles: kettle-only kit in Bengaluru 560034");
      return;
    }
    if (number === 3 || number === 7) {
      const diu = placeOf("diu");
      setPlace("diu", true);
      const sample = ["royal-chicken-biryani", "tibet-chilli-momos", "oreo-thick-shake"].map((id) => dishesIn("diu").find((dish) => dish.id === id)!);
      setCartFor("diu", () => sample.map((dish) => ({ ...toLine(dish), bank: false })));
      setBackTo("home");
      setScreen("streetcart");
      appendTraceBatch([...serviceCalls(diu).slice(0, 1), ...sample.map((dish): TraceCall => ({ endpoint: "food", tool: "update_food_cart", input: { restaurantId: dish.restaurantId, cartItems: [{ menu_item_id: dish.id, quantity: 1 }] }, output: { item: dish.name, price_inr: dish.price } }))]);
      if (number === 3) {
        setClosed(CLOSED);
        showToast(`Sample bag: 3 shops, 1 rider, ${money(planCart(sample.map(toLine)).savings)} saved on delivery`);
        return;
      }
      setClosed({ ...CLOSED, "tibet-momo-corner": "Closed just now: the kitchen ran out of gas" });
      appendTraceBatch([{ endpoint: "food", tool: "search_restaurants", input: { query: "Tibet Momo Corner", ...geo(diu) }, output: { name: "Tibet Momo Corner", availability: "CLOSED", message: "Not accepting orders" } }]);
      setBagView("bag");
      setCartOpen(true);
      showToast("Tibet Momo Corner just closed. Swap or remove its dish, then place the order to follow the rider");
      return;
    }
    if (number === 6) {
      setPlace("diu", true);
      const biryani = dishesIn("diu").find((dish) => dish.id === "royal-chicken-biryani")!;
      setCartFor("diu", (current) => (current.some((line) => line.id === biryani.id) ? current.map((line) => (line.id === biryani.id ? { ...line, bank: true } : line)) : [...current, toLine(biryani)]));
      appendTraceBatch([
        { endpoint: "food", tool: "search_menu", input: { query: "buy 1 get 1", ...geo(placeOf("diu")) }, output: { items: OFFERS.filter((offer) => dishById(offer.dishId)?.city === "diu").map((offer) => ({ menu_item_id: offer.dishId, offer: offer.title })) } },
        { endpoint: "food", tool: "update_food_cart", input: { restaurantId: biryani.restaurantId, cartItems: [{ menu_item_id: biryani.id, quantity: 1 }] }, output: { item: biryani.name, price_inr: biryani.price, offer: "Buy 1 Get 1", free_items: 1 } },
      ]);
      setBackTo("home");
      setScreen("vault");
      setBagView("bag");
      setCartOpen(true);
      showToast("Buy 1 Get 1 biryani: eat one tonight, bank the other. Place the order to mint its Vault token");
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
    setBooking(null);
    appendTraceBatch(serviceCalls(hyderabad).slice(0, 1));
    sendSkips(1800, hyderabad, menu, found.claimable.filter((item) => !lockedMeals(messRef.current.requests).has(mealKey(item))));
  };

  /* ───────── Pieces used on several screens ───────── */

  const here: Screen = screen === "detail" ? backTo : screen;
  const tabs: { id: Screen; label: string; icon: typeof Search; on: boolean; badge: number }[] = [
    { id: "home", label: "Find", icon: Search, on: here === "home" || here === "crave", badge: 0 },
    { id: "browse", label: "Browse", icon: LayoutGrid, on: here === "browse", badge: 0 },
    { id: "streetcart", label: "StreetCart", icon: Route, on: here === "streetcart", badge: 0 },
    { id: "vault", label: "Vault", icon: VaultIcon, on: here === "vault", badge: vaultReady },
    { id: "dine", label: "Dine & Mess", icon: UtensilsCrossed, on: here === "dine", badge: 0 },
  ];

  const addControl = (dish: Dish) => {
    if (dish.category === "Buffet/Dineout") return <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => openDish(dish, "dineout")}>Book</button>;
    if (closed[dish.restaurantId]) return <span className="ck-closed-tag">Closed</span>;
    const qty = quantityOf(dish.id);
    if (qty > 0)
      return (
        <span className="ck-stepper" role="group" aria-label={`${dish.name}, ${qty} in your bag`}>
          <button type="button" aria-label={`Remove one ${dish.name}`} onClick={() => changeQuantity(dish.id, -1)}><Minus size={16} aria-hidden /></button>
          <b className="tnum">{qty}</b>
          <button type="button" aria-label={`Add one more ${dish.name}`} onClick={() => changeQuantity(dish.id, 1)}><Plus size={16} aria-hidden /></button>
        </span>
      );
    return <button type="button" className="ck-add" aria-label={`Add ${dish.name} to your bag`} onClick={() => addDish(dish)}><Plus size={16} aria-hidden /> Add</button>;
  };

  const dishCard = (dish: Dish) => {
    const offer = offerFor(dish.id);
    const shut = closed[dish.restaurantId];
    return (
      <li className={`ck-card ${shut ? "is-closed" : ""}`} key={dish.id}>
        <button type="button" className="ck-card-media" tabIndex={-1} aria-hidden onClick={() => openDish(dish)}>
          <FoodImage dish={dish} />
          {offer ? <span className="ck-card-badge is-deal">{offer.channel === "dineout" ? "Dine-in 1+1" : "Buy 1 Get 1"}</span> : dish.category === "Buffet/Dineout" ? <span className="ck-card-badge">Dine-in</span> : <span className="ck-card-badge"><Clock3 size={13} aria-hidden /> {dish.prep} min</span>}
          {shut && <span className="ck-card-shut">{shut}</span>}
        </button>
        <div className="ck-card-body">
          <button type="button" className="ck-card-name" onClick={() => openDish(dish)}><VegMark veg={dish.veg} /><span>{dish.name}</span></button>
          <p className="ck-card-meta">{dish.restaurant} · {restaurantOf(dish).distance} m</p>
          <div className="ck-card-foot"><strong className="tnum">{money(dish.price)}{offer?.channel === "food" && <small> for 2</small>}</strong>{addControl(dish)}</div>
        </div>
      </li>
    );
  };

  const dishRow = (dish: Dish, withMake = true) => (
    <li className={`ck-row ${closed[dish.restaurantId] ? "is-closed" : ""}`} key={dish.id}>
      <button type="button" className="ck-row-media" tabIndex={-1} aria-hidden onClick={() => openDish(dish)}><FoodImage dish={dish} /></button>
      <div className="ck-row-copy">
        <button type="button" className="ck-row-name" onClick={() => openDish(dish)}><VegMark veg={dish.veg} /><span>{dish.name}</span></button>
        <p className="ck-row-meta">{dish.restaurant} · {restaurantOf(dish).distance} m · {closed[dish.restaurantId] ?? (dish.category === "Buffet/Dineout" ? "dine-in" : `about ${dish.prep} min`)}</p>
        {offerFor(dish.id)?.channel === "food" && <p className="ck-row-deal">Buy 1 Get 1 · bank the 2nd in your Vault</p>}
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
      onSubmit={(event) => {
        event.preventDefault();
        submitCraving();
      }}
      onDragOver={(event: DragEvent) => event.preventDefault()}
      onDrop={(event: DragEvent) => {
        event.preventDefault();
        const dropped = event.dataTransfer.files[0];
        const text = event.dataTransfer.getData("text/uri-list") || event.dataTransfer.getData("text/plain");
        if (dropped) handlePhoto(dropped);
        else if (text) {
          draftStore.set(text);
          submitCraving(text);
        }
      }}
      onPaste={(event: ClipboardEvent) => {
        const pasted = [...event.clipboardData.files].find((file) => file.type.startsWith("image/"));
        if (pasted) {
          event.preventDefault();
          handlePhoto(pasted);
        }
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
        <DraftInput id={`crave-${where}`} ref={searchInputRef} listening={listening} />
      </div>
      <div className="ck-composer-tools">
        <button type="button" className="ck-tool" aria-label="Paste link" onClick={() => void pasteLink()}><Link2 size={19} aria-hidden /><span>Paste link</span></button>
        <button type="button" className="ck-tool" aria-label="Photo" onClick={() => photoInputRef.current?.click()}><Camera size={19} aria-hidden /><span>{readingPhoto ? "Reading…" : "Photo"}</span></button>
        <button type="button" className={`ck-tool ${listening ? "is-live" : ""}`} aria-label={listening ? "Stop" : "Speak"} aria-pressed={listening} onClick={listening ? () => recognitionRef.current?.stop() : startVoiceCapture}>{listening ? <Square size={16} fill="currentColor" aria-hidden /> : <Mic size={19} aria-hidden />}<span>{listening ? "Stop" : "Speak"}</span></button>
        <button type="submit" className="ck-btn ck-btn-ink ck-find">Find it <ArrowRight size={18} aria-hidden /></button>
      </div>
    </form>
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

  /* ───────── Screens: only the one on screen is built ───────── */

  const renderHome = () => (
    <>
      <section className="ck-hero ck-tone-flame">
        <div className="ck-wrap ck-hero-grid">
          <div className="ck-hero-copy">
            <h1 className="ck-hero-title">Saw it on a Reel? Eat it.</h1>
            <p className="ck-hero-lede">Paste the link, drop a photo, or type it the way you’d say it. We find it on your lane in {location.city}, or a kit to make it in your room.</p>
            {composer("hero")}
            <div className="ck-samples">
              <span>Try</span>
              <button type="button" onClick={() => { const text = "bhai spicy momos aur thanda chocolate shake chahiye"; draftStore.set(text); submitCraving(text); }}>“Bhai, spicy momos aur shake”</button>
              <button type="button" onClick={() => { const text = "chicken biryani, hakka noodles and a cold coffee"; draftStore.set(text); submitCraving(text); }}>Biryani, noodles, cold coffee</button>
              <button type="button" onClick={() => { draftStore.set(HYD_BUFFET_REEL); submitCraving(HYD_BUFFET_REEL); }}>Hyderabad ₹299 buffet Reel</button>
            </div>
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
                  {heroDishes.filter((_, index) => index % 2 === column).map((dish) => <FoodImage key={dish.id} dish={dish} eager={column === 0} />)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ck-wrap ck-section">
        <div className="ck-section-head">
          <div><h2 className="ck-h2">Popular on your lane</h2><p className="ck-muted">Open now, closest to {location.landmark}, {location.city}</p></div>
          <button type="button" className="ck-link" onClick={() => go("browse")}>See all {cityDishes.length} <ArrowRight size={16} aria-hidden /></button>
        </div>
        <ul className="ck-grid">{popular.map(dishCard)}</ul>
      </section>

      <section className="ck-band">
        <div className="ck-wrap ck-band-grid">
          <div>
            <h2 className="ck-band-title">Deals for two, made for one</h2>
            <p className="ck-band-copy">Buy 1 Get 1 is no use when you eat alone. With Swiggy Vault you eat one hot today and bank the second for {VAULT_DAYS} days: redeem it next week, add a drink, or send it to a friend.</p>
            <div className="ck-actions">
              <button type="button" className="ck-btn ck-btn-flame" onClick={() => go("vault")}>Open the Vault <ArrowRight size={18} aria-hidden /></button>
              <button type="button" className="ck-btn ck-btn-outline-light" onClick={() => runScenario(6, false)}>Try a Buy 1 Get 1</button>
            </div>
          </div>
          <div className="ck-band-photos" aria-hidden>
            {cityOffers.slice(0, 3).map((offer) => dishById(offer.dishId)).filter((dish): dish is Dish => Boolean(dish)).map((dish) => <FoodImage key={dish.id} dish={dish} />)}
          </div>
        </div>
      </section>

      <section className="ck-wrap ck-section">
        <h2 className="ck-h2">One rider, or eat in for less</h2>
        <div className="ck-tiles">
          <button type="button" className="ck-tile" onClick={() => { setBrowseMode("restaurant"); go("browse"); }}>
            <span className="ck-tile-copy"><strong>Three cravings, three shops, one rider</strong><small>StreetCart mixes shops within {LANE_SPAN} m: one ₹{LANE_FEE} fee instead of ₹{SHOP_FEE} a shop, hot food first, drinks last.</small><span className="ck-link">Start a StreetCart <ArrowRight size={16} aria-hidden /></span></span>
            <FoodImage dish={{ image: "/food/hakka-noodles.webp", emoji: "🍜" }} className="ck-tile-img" />
          </button>
          <button type="button" className="ck-tile" onClick={() => openDine("dineout")}>
            <span className="ck-tile-copy"><strong>Saw a buffet on a Reel? Book the table.</strong><small>Dineout slots and deals, paid at the venue. Live in Hyderabad 500007 in this demo.</small><span className="ck-link">Dineout tables <ArrowRight size={16} aria-hidden /></span></span>
            <FoodImage dish={{ image: "/food/thali.webp", emoji: "🍽️" }} className="ck-tile-img" />
          </button>
          <button type="button" className="ck-tile" onClick={() => openDine("mess")}>
            <span className="ck-tile-copy"><strong>Skipping mess? Get the money back.</strong><small>Tick the meals you’ll skip. Once the hostel approves, the rebate is money you can spend here.</small><span className="ck-link">MessSkip wallet <ArrowRight size={16} aria-hidden /></span></span>
            <FoodImage dish={{ image: "/food/rajma-chawal.webp", emoji: "🍛" }} className="ck-tile-img" />
          </button>
        </div>
      </section>
    </>
  );

  const renderCrave = () => {
    if (!craveResult) return renderHome();
    const shops = new Set(craveResult.picks.filter((dish) => dish.category !== "Buffet/Dineout" && !closed[dish.restaurantId]).map((dish) => dish.restaurantId)).size;
    return (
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
          <button type="button" className="ck-link" onClick={() => { draftStore.set(""); setPhotoPreview(""); setPhotoName(""); document.getElementById("crave-again")?.scrollIntoView({ block: "center", behavior: "smooth" }); window.setTimeout(() => searchInputRef.current?.focus(), 300); }}>Try something else</button>
        </aside>

        <div className="ck-results-main">
          <h1 className="ck-title">{craveResult.picks.length <= 3 ? listNames(craveResult.picks.map((dish) => dish.name)) : `${craveResult.picks.length} matches near you`}</h1>
          {craveResult.exact ? (
            <div className="ck-note is-leaf"><CheckCircle2 size={20} aria-hidden /><p><strong>{craveResult.signal.buffet && dineoutLive ? "Exact spot, and Dineout can book it" : "Exact spot"}</strong> The place in the post is right here in {location.city}.</p></div>
          ) : craveResult.elsewhere ? (
            <div className="ck-note is-flame">
              <MapPin size={20} aria-hidden />
              <p><strong>Closest match nearby</strong> The post is from {craveResult.elsewhere.area}. These are the closest things in {location.city}.</p>
              <button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => rematchIn(craveResult.elsewhere!.city, craveResult.how)}>Switch to {placeOf(craveResult.elsewhere.city).city}</button>
            </div>
          ) : craveResult.guessed ? (
            <div className="ck-note"><Navigation size={20} aria-hidden /><p><strong>We couldn’t tell the dish</strong> Here’s what’s closest to you. Add a word like momos or pizza to narrow it down.</p></div>
          ) : (
            <div className="ck-note"><Navigation size={20} aria-hidden /><p><strong>Near you in {location.city}</strong> {craveResult.how === "Craving" ? "Closest open shops on your lane that make each one." : "The post didn’t name a city, so these are on your lane."}</p></div>
          )}
          {craveResult.swapped.map((note) => <div className="ck-note is-flame" key={note}><Clock3 size={20} aria-hidden /><p>{note}.</p></div>)}
          {shops > 1 && (
            <div className="ck-callout">
              <p><strong>Want them all on one trip?</strong> They come from {shops} shops on one lane. One rider, one ₹{LANE_FEE} fee.</p>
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
  };

  const renderBrowse = () => (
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
            <button type="button" className={`ck-chip is-deal ${dealsOnly ? "is-on" : ""}`} aria-pressed={dealsOnly} onClick={() => setDealsOnly((value) => !value)}>Buy 1 Get 1{dealsOnly && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${vegFilter === "veg" ? "is-on" : ""}`} aria-pressed={vegFilter === "veg"} onClick={() => setVegFilter((value) => (value === "veg" ? "all" : "veg"))}><VegMark veg /> Veg{vegFilter === "veg" && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${vegFilter === "nonveg" ? "is-on" : ""}`} aria-pressed={vegFilter === "nonveg"} onClick={() => setVegFilter((value) => (value === "nonveg" ? "all" : "nonveg"))}><VegMark veg={false} /> Non-veg{vegFilter === "nonveg" && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${priceCap === 150 ? "is-on" : ""}`} aria-pressed={priceCap === 150} onClick={() => setPriceCap((value) => (value === 150 ? 0 : 150))}>Under ₹150{priceCap === 150 && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${priceCap === 250 ? "is-on" : ""}`} aria-pressed={priceCap === 250} onClick={() => setPriceCap((value) => (value === 250 ? 0 : 250))}>Under ₹250{priceCap === 250 && <X size={14} aria-hidden />}</button>
            <button type="button" className={`ck-chip ${quickOnly ? "is-on" : ""}`} aria-pressed={quickOnly} onClick={() => setQuickOnly((value) => !value)}><Clock3 size={15} aria-hidden /> Ready in 12 min{quickOnly && <X size={14} aria-hidden />}</button>
          </div>
          <div className="ck-count" aria-live="polite">
            <span>{plural(browseDishes.length, "dish", "dishes")}</span>
            {filtersOn && <button type="button" className="ck-link ck-link-sm" onClick={clearFilters}>Clear all filters</button>}
          </div>
          {browseDishes.length > 0 ? <ul className="ck-grid">{browseDishes.map(dishCard)}</ul> : (
            <div className="ck-empty"><h2 className="ck-h3">Nothing matches all of that</h2><p className="ck-muted">Remove a filter, or search for something else.</p><button type="button" className="ck-btn ck-btn-ink" onClick={clearFilters}>Clear all filters</button></div>
          )}
        </>
      ) : (
        <>
          {laneOnly && <div className="ck-note is-flame"><Navigation size={20} aria-hidden /><p><strong>Shops on your lane</strong> Within {LANE_SPAN} m of your bag, so one rider can pick up from all of them.</p><button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => setLaneOnly(false)}>Show all</button></div>}
          <ul className="ck-shops">
            {cityShops.filter((shop) => !laneOnly || (laneFits(shop.laneX) && !cartShopIds.includes(shop.id) && !closed[shop.id])).map((shop) => {
              const menu = menuOf(shop.id);
              const deals = menu.filter((dish) => offerFor(dish.id)).length;
              return (
                <li key={shop.id}>
                  <button type="button" className={`ck-shop ${closed[shop.id] ? "is-closed" : ""}`} onClick={() => setOpenShop(shop.id)}>
                    <FoodImage dish={{ image: shop.image, emoji: "🏪" }} className="ck-shop-img" />
                    <span className="ck-shop-copy">
                      <strong>{shop.name}</strong>
                      <small>{shop.cuisine}</small>
                      <span className="ck-shop-meta tnum"><span><Star size={13} fill="currentColor" aria-hidden /> {shop.rating}</span><span>{shop.distance} m</span><span>{shop.eta} min</span><span>{plural(menu.length, "item")}</span></span>
                      {(closed[shop.id] || deals > 0 || cartShopIds.includes(shop.id) || (cartShopIds.length > 0 && laneFits(shop.laneX)) || shop.dineout) && (
                        <span className="ck-tags">
                          {closed[shop.id] && <em className="ck-tag is-chilli">{closed[shop.id]}</em>}
                          {deals > 0 && <em className="ck-tag is-flame">Buy 1 Get 1</em>}
                          {cartShopIds.includes(shop.id) && <em className="ck-tag is-ink">In your bag</em>}
                          {!closed[shop.id] && cartShopIds.length > 0 && !cartShopIds.includes(shop.id) && laneFits(shop.laneX) && <em className="ck-tag is-leaf">Same lane, no extra fee</em>}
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

  const renderDetail = () => {
    const offer = offerFor(selectedDish.id);
    const shut = closed[selectedDish.restaurantId];
    const actionLabel = cravePath === "make" && !isBuffet ? "Meal kit" : isBuffet ? "Pay at the venue" : offer?.channel === "food" ? "Price for 2" : "Price";
    const actionAmount = isBuffet ? bookingCost - (booking ? booking.fromWallet : walletForBooking) : cravePath === "make" ? (kit.available ? kit.price : selectedDish.price) : selectedDish.price;
    const inBagId = cravePath === "make" ? `kit-${selectedDish.id}-${hostelSetup}` : selectedDish.id;
    return (
      <section className="ck-wrap ck-detail">
        <button type="button" className="ck-back" onClick={() => setScreen(backTo)}><ArrowLeft size={18} aria-hidden /> Back</button>
        <div className="ck-detail-grid">
          <div className="ck-detail-media"><FoodImage dish={selectedDish} eager /></div>
          <div className="ck-detail-main">
            <p className="ck-muted">{selectedShop.name} · <Star size={14} fill="currentColor" aria-hidden className="ck-star" /> {selectedShop.rating} · {selectedShop.distance} m from {location.landmark}</p>
            <h1 className="ck-title">{selectedDish.name}</h1>
            <p className="ck-detail-sub"><strong className="tnum">{money(selectedDish.price)}</strong><span><VegMark veg={selectedDish.veg} /> {selectedDish.veg ? "Veg" : "Non-veg"} · {CATEGORY_LABEL[selectedDish.category]}</span></p>
            {shut && <div className="ck-note is-chilli"><Clock3 size={20} aria-hidden /><p><strong>{selectedShop.name} isn’t taking orders</strong> {shut}. You can still make it yourself, or pick something else nearby.</p></div>}
            {offer && (
              <div className="ck-offer">
                <span className="ck-tag is-flame">{offer.title}</span>
                <p><strong>{offer.channel === "dineout" ? "Pay once, eat at the café twice" : "Pay for 1, get 2"}</strong> {offer.channel === "dineout" ? `Eat one today; the second waits in your Vault for ${VAULT_DAYS} days.` : `Eat one hot today and bank the second in your Vault for ${VAULT_DAYS} days, or have both now.`} {offerWindow(offer)}, up to {offer.maxPerOrder} per order.</p>
              </div>
            )}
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
                  <div className="ck-note is-flame"><MapPin size={20} aria-hidden /><p><strong>Dineout booking isn’t live in {location.pin} yet</strong> {selectedShop.name} takes walk-ins. In this demo, tables can be booked in Hyderabad 500007.</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => { setPlace("hyderabad", true); appendTraceBatch(serviceCalls(placeOf("hyderabad"))); setSelectedId(dineoutDeal.dishId); }}>Try Hyderabad</button></div>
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
                    {wallet > 0 && !booking && <label className="ck-check"><input type="checkbox" checked={payFromWallet} onChange={(event) => setPayFromWallet(event.target.checked)} /><span>Pay {money(Math.min(wallet, bookingCost))} from Mess Wallet <small>Balance {money(wallet)}</small></span></label>}
                    {pending > 0 && <p className="ck-muted ck-small"><Hourglass size={14} aria-hidden className="ck-inline-icon" /> {money(pending)} is waiting for hostel approval and can’t be spent yet.</p>}
                  </>
                )}
              </div>
            )}
            <div className="ck-actionbar">
              <div className="ck-action-price"><span>{actionLabel}</span><strong className="tnum">{money(actionAmount)}</strong></div>
              {isBuffet ? (
                <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" disabled={!dineoutLive} onClick={addSelectedPath}>{!dineoutLive ? `Not bookable in ${location.pin}` : booking ? <>Booked for {booking.time} <Check size={18} aria-hidden /></> : <>Reserve {slot.time} <ArrowRight size={18} aria-hidden /></>}</button>
              ) : cravePath === "make" && (!kit.available || !instamartLive) ? (
                <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" disabled={Boolean(shut)} onClick={() => choosePath("order")}>{shut ? "Shop closed" : <>Order it instead <ArrowRight size={18} aria-hidden /></>}</button>
              ) : cravePath !== "make" && shut ? (
                <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" disabled>Closed now</button>
              ) : (
                <button className="ck-btn ck-btn-flame ck-btn-lg" type="button" onClick={addSelectedPath}>{cravePath === "make" ? "Add kit to bag" : offer?.channel === "food" ? "Add the deal" : "Add to bag"} {quantityOf(inBagId) > 0 ? <b className="ck-inbag tnum">{quantityOf(inBagId)} in bag</b> : <Plus size={18} aria-hidden />}</button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderStreet = () => {
    const laneStops = plan.pickup.map((shop, index) => ({ shop, n: index + 1 })).sort((a, b) => a.shop.laneX - b.shop.laneX);
    const laneStart = laneStops.length ? laneStops[0]!.shop.laneX : 0;
    return (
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
              <li><b>2</b><span><strong>We plan one route</strong>Hot mains are collected first, drinks and desserts last. If a kitchen runs late, the rider goes to the others first.</span></li>
              <li><b>3</b><span><strong>One rider, one fee</strong>₹{LANE_FEE} for the whole lane instead of ₹{SHOP_FEE} for every shop. If a shop cancels, its dishes are refunded and the fee never goes up.</span></li>
            </ol>
          </div>
        ) : (
          <div className="ck-street">
            <div className="ck-street-main">
              <p className="ck-muted">StreetCart · one rider</p>
              <h1 className="ck-title">{plan.laneShops} shops, {plan.laneSpan} m apart</h1>
              {closedInBag.length > 0 && <div className="ck-note is-chilli"><Clock3 size={20} aria-hidden /><p><strong>{listNames(closedInBag.map((shop) => shop.name))} just closed</strong> Swap or remove its dishes in your bag before you order.</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => { setBagView("bag"); setCartOpen(true); }}>Fix in bag</button></div>}
              <ol className="ck-route">
                {plan.pickup.map((shop, index) => (
                  <li key={shop.id} className={closed[shop.id] ? "is-closed" : ""}>
                    <b className="ck-route-n">{index + 1}</b>
                    <div className="ck-route-copy">
                      <div className="ck-route-top"><strong>{shop.name}</strong><span className="tnum">{closed[shop.id] ? "Closed" : `${shop.prep} min prep`}</span></div>
                      <p className={`ck-temp is-${shop.temp}`}><i /> {TEMP_LABEL[shop.temp]}</p>
                      <p className="ck-muted">{shop.lines.map((line) => `${line.name}${line.quantity > 1 ? ` ×${line.quantity}` : ""}`).join(", ")}</p>
                    </div>
                  </li>
                ))}
              </ol>
              {plan.shops.some((shop) => !shop.onLane) && <div className="ck-note is-flame"><Navigation size={20} aria-hidden /><p><strong>{listNames(plan.shops.filter((shop) => !shop.onLane).map((shop) => shop.name))} is off this lane</strong> It’s more than {LANE_SPAN} m away, so it comes with its own rider and its own ₹{SHOP_FEE} fee.</p></div>}
              <div className="ck-actions">
                <button className="ck-btn ck-btn-flame" type="button" onClick={() => { setBagView("bag"); setCartOpen(true); }}><Receipt size={18} aria-hidden /> See the bill, {money(bill.toPay)}</button>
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
  };

  const tokenCard = (token: VaultToken) => {
    const at = now || 0;
    const status = statusOf(token, at);
    const left = daysLeft(token, at);
    const inPlace = token.city === locationId;
    const label = status === "ready" ? `${plural(left, "day")} left` : status === "in-bag" ? "In your bag" : status === "redeemed" ? "Redeemed" : status === "sent" ? `Sent to ${token.sentTo ?? "a friend"}` : status === "void" ? "Cancelled" : "Expired";
    return (
      <li className={`ck-token ${status === "ready" || status === "in-bag" ? "" : "is-dim"}`} key={token.id}>
        <div className="ck-token-top">
          <FoodImage dish={token} className="ck-token-img" />
          <div className="ck-token-copy">
            <strong>{token.name}</strong>
            <small>{token.restaurant} · {placeOf(token.city).city}{token.channel === "dineout" ? " · dine-in" : ""}</small>
            <span className="ck-token-tags">
              <em className={`ck-tag ${status === "ready" ? (left <= 3 ? "is-chilli" : "is-leaf") : status === "in-bag" ? "is-ink" : ""}`}>{label}</em>
              {token.from && <em className="ck-tag is-flame"><Gift size={12} aria-hidden /> From {token.from}</em>}
            </span>
            <code className="tnum">{token.id}</code>
          </div>
          {(status === "ready" || status === "in-bag") && <Qr text={token.id} className="ck-token-qr" />}
        </div>
        <p className="ck-token-fine">
          {status === "redeemed" && token.redemption ? `Redeemed ${day(token.redemption.at)} ${token.redemption.how === "counter" ? "at the counter" : `in order ${token.redemption.orderId}`}${token.redemption.addon ? " with a drink" : ""} · ${token.redemption.id}` : status === "void" ? token.voidReason : `Worth ${money(token.value)}, paid in ${token.orderId === "gift" ? "a gift" : token.orderId}. Use by ${day(token.expiresAt)}.`}
        </p>
        {status === "ready" &&
          (inPlace ? (
            <div className="ck-actions">
              {token.channel === "food" && <button type="button" className="ck-btn ck-btn-flame ck-btn-sm" onClick={() => vaultToBag(token, false)}><ShoppingBag size={16} aria-hidden /> Add to bag · ₹0</button>}
              {token.channel === "food" && <button type="button" className="ck-btn ck-btn-soft ck-btn-sm" onClick={() => vaultToBag(token, true)}><CupSoda size={16} aria-hidden /> With a drink · +{money(ADDON_PRICE)}</button>}
              <button type="button" className={`ck-btn ${token.channel === "food" ? "ck-btn-ghost" : "ck-btn-flame"} ck-btn-sm`} onClick={() => setCounterId(token.id)}><QrCode size={16} aria-hidden /> {token.channel === "food" ? "Collect at counter" : "Use at the café"}</button>
              {!token.from && <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => { setSendName(""); setSendId(token.id); }}><Send size={16} aria-hidden /> Send to a friend</button>}
            </div>
          ) : (
            <div className="ck-actions"><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => askPlace(token.city)}><ArrowRightLeft size={16} aria-hidden /> Switch to {placeOf(token.city).city} to redeem</button></div>
          ))}
        {status === "in-bag" && <div className="ck-actions"><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => { setBagView("bag"); setCartOpen(true); }}>View bag</button><button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => removeLine(`vault:${token.id}`)}>Take it out of the bag</button></div>}
      </li>
    );
  };

  const dealCard = (offer: Offer) => {
    const dish = dishById(offer.dishId)!;
    const inBag = quantityOf(dish.id);
    const check = checkOffer(offer, { now, startedAt: startedAt || now, quantity: inBag + 1, pin: location.pin, shopClosed: closed[dish.restaurantId] });
    return (
      <li className="ck-deal" key={offer.id}>
        <FoodImage dish={dish} className="ck-deal-img" />
        <div className="ck-deal-copy">
          <span className="ck-tag is-flame">{offer.title}</span>
          <strong>{dish.name}</strong>
          <small>{dish.restaurant} · {restaurantOf(dish).distance} m · {offerWindow(offer)} · up to {offer.maxPerOrder} per order</small>
          <p className="ck-deal-price tnum"><b>{money(dish.price)}</b> <s>{money(dish.price * 2)}</s> for 2</p>
          {!check.ok && inBag === 0 && <p className="ck-deal-why">{check.reason}</p>}
          {offer.channel === "food" ? (
            inBag > 0 ? (
              <button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => { setBagView("bag"); setCartOpen(true); }}>In your bag · {inBag} <ArrowRight size={16} aria-hidden /></button>
            ) : (
              <button type="button" className="ck-btn ck-btn-flame ck-btn-sm" disabled={!check.ok} onClick={() => { if (addDish(dish, true)) { setBagView("bag"); setCartOpen(true); } }}>Eat 1, bank 1</button>
            )
          ) : (
            <button type="button" className="ck-btn ck-btn-flame ck-btn-sm" disabled={!check.ok} onClick={() => setDealToBuy(offer)}>Buy for the café · {money(dish.price)}</button>
          )}
        </div>
      </li>
    );
  };

  const renderVault = () => {
    const at = now || 0;
    const worth = economics(vault, at);
    const sample = cityOffers[0] ? dishById(cityOffers[0].dishId) : undefined;
    const projected = worth.fullTicket === 0 && sample ? { ticket: sample.price, upsell: ADDON_PRICE } : null;
    const ticket = projected ? projected.ticket : worth.fullTicket;
    const upsell = projected ? projected.upsell : worth.upsell;
    const withVault = ticket + upsell;
    const ready = vault.filter((token) => usable(token, at));
    const rest = vault.filter((token) => !usable(token, at));
    const tokensBlock = (
      <section aria-labelledby="vault-mine">
        <h2 className="ck-h2" id="vault-mine">Your Vault</h2>
        {vault.length === 0 ? (
          <ol className="ck-steps ck-steps-tight">
            <li><b>1</b><span><strong>Pick a Buy 1 Get 1</strong>From the deals above, or any dish marked Buy 1 Get 1.</span></li>
            <li><b>2</b><span><strong>Keep “Bank the free one” on</strong>Eat one hot today. The second isn’t cooked yet: it becomes a {VAULT_DAYS}-day token with a QR code.</span></li>
            <li><b>3</b><span><strong>Use it later, once</strong>Add it to any bag for ₹0 food, collect it at the counter, or send it to a friend on WhatsApp.</span></li>
          </ol>
        ) : <ul className="ck-tokens">{[...ready, ...rest].map(tokenCard)}</ul>}
      </section>
    );
    return (
      <section className="ck-wrap ck-page">
        <div className="ck-page-head">
          <div>
            <h1 className="ck-title">Swiggy Vault</h1>
            <p className="ck-muted">Deals for two, made for one. Eat one hot today, bank the second for {VAULT_DAYS} days.</p>
          </div>
          <p className="ck-vault-stats tnum"><span><b>{ready.length}</b> ready</span><span><b>{worth.secondVisits}</b> redeemed</span><span><b>{worth.gifted}</b> sent</span></p>
        </div>
        {giftFrom && (
          <div className="ck-note is-leaf ck-gift">
            <Gift size={22} aria-hidden />
            <p><strong>{giftFrom.from} sent you {giftFrom.name}</strong> From {giftFrom.restaurant}, already paid for. It’s in your Vault until {day(giftFrom.expiresAt)}.</p>
            <button type="button" className="ck-icon-btn" aria-label="Close" onClick={() => setGiftFrom(null)}><X size={18} aria-hidden /></button>
          </div>
        )}
        <div className="ck-vault">
          <div className="ck-vault-main">
            {vault.length > 0 && tokensBlock}
            <section aria-labelledby="vault-deals">
              <h2 className="ck-h2" id="vault-deals">Deals for two near {location.short}</h2>
              <p className="ck-muted">Offers the restaurants already run. No new Swiggy discount.</p>
              {cityOffers.length ? <ul className="ck-deals">{cityOffers.map(dealCard)}</ul> : <p className="ck-empty">No deals for two here right now.</p>}
              <p className="ck-fine">More deals in {listNames(locations.filter((place) => place.id !== locationId).map((place) => place.city))}. Change place at the top.</p>
            </section>
            {vault.length === 0 && tokensBlock}
          </div>
          <aside className="ck-revenue" aria-labelledby="vault-money">
            <h2 id="vault-money">What it’s worth to Swiggy</h2>
            <p className="ck-revenue-sub">{projected ? `For one ${sample!.name} deal, before anything is banked:` : "From the tokens in your Vault so far:"}</p>
            <div className="ck-bars">
              <div className="ck-bar">
                <div className="ck-bar-top"><span>With the Vault</span><b className="tnum">{money(withVault)}</b></div>
                <div className="ck-bar-track"><i style={{ width: `${withVault ? (ticket / withVault) * 100 : 0}%` }} /><i className="is-upsell" style={{ width: `${withVault ? (upsell / withVault) * 100 : 0}%` }} /></div>
                <small>Full ticket today {money(ticket)} + second-visit add-on {money(upsell)}, and a second session within {VAULT_DAYS} days</small>
              </div>
              <div className="ck-bar is-lost">
                <div className="ck-bar-top"><span>Without it</span><b className="tnum">{money(0)}</b></div>
                <div className="ck-bar-track" />
                <small>Lost solo cart: {money(ticket)}. A student eating alone skips the deal or closes the app.</small>
              </div>
            </div>
            <dl className="ck-revenue-facts">
              <div><dt>Cash collected upfront</dt><dd className="tnum">{money(ticket)}</dd></div>
              <div><dt>Held until redeemed</dt><dd className="tnum">{money(worth.float)}</dd></div>
              <div><dt>Expired unused</dt><dd className="tnum">{money(worth.breakage)}</dd></div>
              <div><dt>New Swiggy discount</dt><dd className="tnum">{money(0)}</dd></div>
            </dl>
            <p className="ck-revenue-fine">Estimates for the pitch. The restaurant funds the deal; the second dish stays uncooked until it’s redeemed.</p>
          </aside>
        </div>
      </section>
    );
  };

  const renderDine = () => (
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
          {!dineoutLive && <div className="ck-note is-flame"><MapPin size={20} aria-hidden /><p><strong>Dineout booking isn’t live in {location.pin} yet</strong> These places take walk-ins. In this demo, tables can be booked in Hyderabad 500007.</p><button type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => askPlace("hyderabad")}>Switch to Hyderabad</button></div>}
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
          {cityOffers.some((offer) => offer.channel === "dineout") && (
            <>
              <h2 className="ck-h3">Café deals for two</h2>
              <ul className="ck-deals">{cityOffers.filter((offer) => offer.channel === "dineout").map(dealCard)}</ul>
            </>
          )}
          <button type="button" className="ck-banner" onClick={() => { draftStore.set(HYD_BUFFET_REEL); go("home"); window.setTimeout(() => searchInputRef.current?.focus(), 120); }}>
            <span><strong>Saw a buffet on a Reel?</strong><small>Paste it in Find. If it’s near you, the table is one tap away.</small></span><ArrowRight size={20} aria-hidden />
          </button>
        </div>
      ) : (
        <div className="ck-mess">
          <div className="ck-mess-side">
            <div className="ck-wallet">
              <span>Mess Wallet</span>
              <strong className="tnum">{money(wallet)}</strong>
              <small>{pending > 0 ? `${money(pending)} waiting for hostel approval. Only approved money can be spent.` : "Approved rebates only. Spend at checkout or on a Dineout table."}</small>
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
                <div className="ck-block-head"><h3 className="ck-label">Hostel rebate rule</h3><span className="ck-muted tnum">Next cutoff in <Countdown to={rebate.nextCutoff} /></span></div>
                <Segmented label="Hostel rebate rule" fill value={policy} onChange={setPolicy} options={rebatePolicies} />
                <p className="ck-muted ck-small">Cutoff is {messMenu.cutoffHour % 12 || 12} {messMenu.cutoffHour >= 12 ? "PM" : "AM"} the day before. {rebate.note}</p>
                <div className="ck-sum"><span>{plural(newClaims.length, "new meal")} × {money(messMenu.rate)}</span><strong className="tnum">{money(newClaims.length * messMenu.rate)}</strong></div>
                <button className="ck-btn ck-btn-flame ck-btn-block" type="button" disabled={newClaims.length === 0} onClick={() => sendSkips()}>{newClaims.length ? <>Send for hostel approval <ArrowRight size={18} aria-hidden /></> : mess.requests.length ? <>All ticked meals sent <Check size={18} aria-hidden /></> : "Tick meals to skip first"}</button>
                {rebate.claimable.length > 0 && <button type="button" className="ck-link ck-link-sm" onClick={copyRequest}><Copy size={15} aria-hidden /> Copy the request for the mess office</button>}
              </div>
            )}
            {mess.requests.length > 0 && (
              <div className="ck-panel-card">
                <h3 className="ck-label">Requests and wallet</h3>
                <ul className="ck-requests">
                  {[...mess.requests].reverse().map((request) => (
                    <li key={request.id}>
                      {request.status === "pending" ? <Hourglass size={16} aria-hidden /> : <CheckCircle2 size={16} aria-hidden />}
                      <span><strong>{request.id} · {plural(request.meals.length, "meal")}</strong><small>{request.status === "pending" ? "Waiting for the mess office" : `Approved, ${money(request.amount)} added`}</small></span>
                      <b className="tnum">{money(request.amount)}</b>
                    </li>
                  ))}
                  {mess.ledger.filter((entry) => entry.kind !== "credit").slice(-4).reverse().map((entry) => (
                    <li key={entry.id} className={entry.kind === "debit" ? "is-out" : ""}>
                      {entry.kind === "debit" ? <ShoppingBag size={16} aria-hidden /> : <Receipt size={16} aria-hidden />}
                      <span><strong>{entry.label}</strong><small>{entry.kind === "debit" ? "Spent from wallet" : "Refunded to wallet"}</small></span>
                      <b className="tnum">{entry.kind === "debit" ? "−" : "+"}{money(entry.amount)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="ck-mess-main">
            {messMenu ? (
              <>
                <div className="ck-section-head"><div><h2 className="ck-h2">Your mess week</h2><p className="ck-muted">Week of {shortDate(messMenu.days[0]!.date)}. Tap a meal to skip it, or a day to skip both. Sent meals are locked.</p></div></div>
                <div className="ck-week" role="group" aria-label="Mess meals this week">
                  {messMenu.days.map((menuDay, index) => {
                    const slots = mealSlots(messMenu).filter((item) => item.dayIndex === index);
                    const whole = slots.every((item) => skippedMeals.includes(item.key) || locks.has(mealKey(item)));
                    return (
                      <div className="ck-day" key={menuDay.day}>
                        <button type="button" className={`ck-day-head ${whole ? "is-on" : ""}`} aria-pressed={whole} aria-label={`${whole ? "Eat" : "Skip"} both meals on ${shortDate(menuDay.date)}`} onClick={() => toggleMeals(slots)}><b>{menuDay.day.slice(0, 3)}</b><small className="tnum">{menuDay.date.getDate()}</small></button>
                        {slots.map((item) => {
                          const lock = locks.get(mealKey(item));
                          const skipped = skippedMeals.includes(item.key) || Boolean(lock);
                          const paid = lock === "approved" || (!lock && (rebate?.claimable.some((claim) => claim.key === item.key) ?? false));
                          const missed = item.cutoff.getTime() <= now;
                          return (
                            <button key={item.key} type="button" aria-pressed={skipped} aria-disabled={Boolean(lock)} className={`ck-meal ${skipped ? (paid || lock ? "is-paid" : "is-unpaid") : ""} ${lock ? `is-locked is-${lock}` : ""} ${missed && !lock ? "is-missed" : ""}`} aria-label={`${item.meal} on ${shortDate(item.date)}: ${item.dish}. ${lock === "approved" ? "Approved and paid back" : lock === "pending" ? "Sent, waiting for approval" : skipped ? "Skipped. Tap to eat it" : "Tap to skip"}`} onClick={() => toggleMeals([item])}>
                              <small>{item.meal}{lock === "pending" ? " · sent" : lock === "approved" ? " · paid" : ""}</small>
                              <span>{item.dish}</span>
                              {skipped && <i aria-hidden>{lock === "pending" ? <Hourglass size={12} /> : lock === "approved" ? <Lock size={12} /> : paid ? <Check size={14} /> : <Minus size={14} />}</i>}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
                <ul className="ck-legend"><li><i className="is-paid" /> Skipped, will be paid back</li><li><i className="is-unpaid" /> Skipped, rule won’t pay</li><li><i className="is-missed" /> Past the cutoff</li><li><Lock size={13} aria-hidden /> Sent or approved</li></ul>
              </>
            ) : (
              <div className="ck-empty"><h2 className="ck-h3">Read this week’s menu first</h2><p className="ck-muted">Upload a photo of the mess board, or read the sample, and we’ll tick the meals you’d likely skip.</p></div>
            )}
            {wallet > 0 && (
              <div className="ck-spend">
                <h2 className="ck-h3">Spend {money(wallet)}</h2>
                <p className="ck-muted">Approved rebate money. No Swiggy discount needed.</p>
                {dineoutLive && (
                  <button type="button" className="ck-shop" onClick={() => openDish(dishesIn("hyderabad").find((dish) => dish.id === dineoutDeal.dishId)!, "dineout")}>
                    <FoodImage dish={{ image: "/food/thali.webp", emoji: "🍽️" }} className="ck-shop-img" />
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

  /* ───────── The bag ───────── */

  const bagLineRow = (line: BagLine) => {
    const offer = line.offerId ? offerFor(line.dishId ?? "") : undefined;
    const hasAddon = line.kind === "vault" && cart.some((item) => item.id === `addon:${line.tokenId}`);
    return (
      <div className={`ck-line ${line.kind === "vault" ? "is-vault" : ""}`} key={line.id}>
        <span className="ck-line-name">
          {line.name}
          {line.kind === "vault" ? <small>From your Vault · {line.tokenId} · worth {money(line.value ?? 0)}</small> : line.kind === "addon" ? <small>Add-on for your Vault visit</small> : offer ? <small className="is-deal">{offer.title}: {line.quantity * 2} for {money(line.price * line.quantity)}</small> : <small className="tnum">{money(line.price)} each</small>}
        </span>
        {line.kind === "vault" || line.kind === "addon" ? <span /> : (
          <span className="ck-stepper is-small" role="group" aria-label={`${line.name}, ${line.quantity}`}>
            <button type="button" aria-label={`Remove one ${line.name}`} onClick={() => changeQuantity(line.id, -1)}><Minus size={14} aria-hidden /></button>
            <b className="tnum">{line.quantity}</b>
            <button type="button" aria-label={`Add one more ${line.name}`} disabled={Boolean(offer && line.quantity >= offer.maxPerOrder)} onClick={() => changeQuantity(line.id, 1)}><Plus size={14} aria-hidden /></button>
          </span>
        )}
        <span className="ck-line-amount tnum">{line.kind === "vault" ? "₹0" : money(line.price * line.quantity)}</span>
        <button type="button" className="ck-line-remove" aria-label={`Remove ${line.name} from your bag`} onClick={() => removeLine(line.id)}><Trash2 size={16} aria-hidden /></button>
        {offer && (
          <label className="ck-bank">
            <input type="checkbox" className="sr-only" checked={Boolean(line.bank)} onChange={(event) => setBank(line.id, event.target.checked)} />
            <span className={`ck-switch ${line.bank ? "is-on" : ""}`} aria-hidden />
            <span><strong>Bank the free {line.quantity > 1 ? `${line.quantity}` : "one"} in your Vault</strong><small>{line.bank ? `Eat ${line.quantity} today. ${plural(line.quantity, "token")} for ${VAULT_DAYS} days, worth ${money(line.price * line.quantity)}.` : `All ${line.quantity * 2} come now.`}</small></span>
          </label>
        )}
        {offer && line.quantity >= offer.maxPerOrder && <small className="ck-line-limit">Deal limit: {offer.maxPerOrder} per order</small>}
        {line.kind === "vault" && <button type="button" className="ck-link ck-link-sm ck-line-addon" onClick={() => toggleAddon(line.tokenId!)}><CupSoda size={15} aria-hidden /> {hasAddon ? "Remove the drink" : `Add a cold drink · +${money(ADDON_PRICE)}`}</button>}
      </div>
    );
  };

  const shopBlock = (shopId: string, name: string, sub: string, lines: BagLine[]) => (
    <section className={`ck-receipt-shop ${closed[shopId] ? "is-closed" : ""}`} key={shopId}>
      <div className="ck-receipt-head"><strong>{name}</strong><small>{sub}</small></div>
      {closed[shopId] && (
        <div className="ck-note is-chilli ck-note-tight">
          <Clock3 size={18} aria-hidden />
          <p><strong>{closed[shopId]}</strong> This shop can’t take the order. Swap its dishes or remove them.</p>
          <div className="ck-actions">
            {lines.filter((line) => line.kind === "food").map((line) => {
              const source = line.dishId ? dishById(line.dishId) : undefined;
              const alt = source ? alternativeFor(source, isOpen) : null;
              return alt ? <button key={line.id} type="button" className="ck-btn ck-btn-ink ck-btn-sm" onClick={() => swapLine(line)}><ArrowRightLeft size={15} aria-hidden /> Swap for {alt.name}</button> : null;
            })}
            <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => setCart((current) => current.filter((line) => line.restaurantId !== shopId))}>Remove</button>
          </div>
        </div>
      )}
      {lines.map(bagLineRow)}
    </section>
  );

  const bagBody = () => {
    if (cart.length === 0)
      return (
        <div className="ck-empty">
          <span className="ck-empty-icon"><ShoppingBag size={28} aria-hidden /></span>
          <p className="ck-muted">Add dishes from one shop, or mix two or three shops on the same lane for one delivery fee.</p>
          <button className="ck-btn ck-btn-flame" type="button" onClick={() => { setCartOpen(false); setBrowseMode("dish"); go("browse"); }}>Browse dishes <ArrowRight size={18} aria-hidden /></button>
          {locations.filter((place) => place.id !== locationId && (carts[place.id]?.length ?? 0) > 0).map((place) => <button key={place.id} type="button" className="ck-link ck-link-sm" onClick={() => askPlace(place.id)}>Your {place.short} bag has {plural(carts[place.id]!.length, "item")}</button>)}
        </div>
      );
    const shops = plan.streetCart ? [...plan.pickup, ...plan.shops.filter((shop) => !shop.onLane)] : plan.shops;
    return (
      <div className="ck-receipt">
        {shops.map((shop) => shopBlock(shop.id, shop.name, plan.streetCart ? (shop.onLane ? `Stop ${plan.pickup.findIndex((item) => item.id === shop.id) + 1} of ${plan.laneShops}` : "Own rider, off the lane") : `${cityShops.find((item) => item.id === shop.id)?.distance ?? 0} m away`, cart.filter((line) => line.restaurantId === shop.id && line.kind !== "kit")))}
        {kitLines.length > 0 && shopBlock("instamart", "Instamart kits", "Delivered separately, no fee", kitLines)}
        {plan.shops.length > 0 && (
          <div className="ck-receipt-links">
            <button type="button" className="ck-link ck-link-sm" onClick={() => { setCartOpen(false); setLaneOnly(true); setBrowseMode("restaurant"); go("browse"); }}><Plus size={15} aria-hidden /> Add from another shop on this lane</button>
            {plan.streetCart && <button type="button" className="ck-link ck-link-sm" onClick={() => { setCartOpen(false); go("streetcart"); }}><Route size={15} aria-hidden /> See the route</button>}
          </div>
        )}
        <dl className="ck-totals" aria-label="Bill">
          <div><dt>Item total</dt><dd className="tnum">{money(bill.itemTotal)}</dd></div>
          {bill.offerDiscount > 0 && <div className="is-save"><dt>Buy 1 Get 1 (free items)</dt><dd className="tnum">−{money(bill.offerDiscount)}</dd></div>}
          {bill.vaultDiscount > 0 && <div className="is-save"><dt>Paid earlier, from your Vault</dt><dd className="tnum">−{money(bill.vaultDiscount)}</dd></div>}
          {plan.shops.length > 1 ? (
            <>
              <div className="is-strike"><dt>{plan.shops.length} separate delivery fees</dt><dd className="tnum"><s>{money(plan.separateFees)}</s></dd></div>
              <div><dt>{plan.streetCart ? `One StreetCart rider${plan.shops.length > plan.laneShops ? ` + ${plan.shops.length - plan.laneShops} off-lane` : ""}` : "Delivery fees"}</dt><dd className="tnum">{money(plan.fees)}</dd></div>
            </>
          ) : plan.shops.length === 1 ? <div><dt>Delivery fee</dt><dd className="tnum">{money(plan.fees)}</dd></div> : null}
          {bill.walletUse > 0 && <div className="is-save"><dt>Mess Wallet</dt><dd className="tnum">−{money(bill.walletUse)}</dd></div>}
          <div className="is-total"><dt>To pay by UPI</dt><dd className="tnum">{money(bill.toPay)}</dd></div>
        </dl>
        {bill.savings > 0 && <p className="ck-saved tnum">You save {money(bill.savings)} on this order{bill.banked ? `, and ${plural(bill.banked, "dish", "dishes")} go${bill.banked === 1 ? "es" : ""} to your Vault` : ""}.</p>}
        {wallet > 0 && <label className="ck-check"><input type="checkbox" checked={useWallet} onChange={(event) => setUseWallet(event.target.checked)} /><span>Use my Mess Wallet <small>Approved balance {money(wallet)}</small></span></label>}
        {pending > 0 && <p className="ck-muted ck-small"><Hourglass size={14} aria-hidden className="ck-inline-icon" /> {money(pending)} is waiting for hostel approval and can’t be spent yet.</p>}
      </div>
    );
  };

  const trackBody = () => {
    if (!order) return null;
    if (order.tracked.stops.length === 0)
      return (
        <div className="ck-track">
          <div className="ck-track-head"><span className="ck-track-icon"><CheckCircle2 size={28} aria-hidden /></span><div><h3 className="ck-h3">Instamart is on the way</h3><p className="ck-muted">{order.tracked.id} · about 11 min · {listNames(order.kits)}</p></div></div>
        </div>
      );
    return <OrderTracker order={order.tracked} banked={order.banked} onDelay={delayOrder} onCancel={cancelOrderStop} onVault={() => { setCartOpen(false); go("vault"); }} />;
  };

  const showTrack = bagView === "track" && order !== null;
  const shopMenu = openShop ? cityShops.find((shop) => shop.id === openShop) ?? null : null;
  const showBagBar = cartCount > 0 || order !== null;
  const counterToken = counterId ? vault.find((token) => token.id === counterId) : undefined;
  const sendToken = sendId ? vault.find((token) => token.id === sendId) : undefined;
  const dealDish = dealToBuy ? dishById(dealToBuy.dishId) : undefined;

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
            <a className="ck-skip" href="#main">Skip to content</a>
            <header className={`ck-header ${screen === "home" ? "ck-tone-flame" : ""}`}>
              <div className="ck-wrap ck-header-row">
                <button type="button" className="ck-brand" onClick={() => go("home")} aria-label="CraveLink home">CraveLink</button>
                <nav className="ck-tabs" aria-label="Main">
                  {tabs.map((tab) => <button key={tab.id} type="button" className={`ck-tab ${tab.on ? "is-on" : ""}`} aria-current={tab.on ? "page" : undefined} onClick={() => go(tab.id)}>{tab.label}{tab.badge > 0 && <span className="ck-badge tnum"><span className="sr-only">, </span>{tab.badge}<span className="sr-only"> ready</span></span>}</button>)}
                </nav>
                <div className="ck-header-end">
                  {placeButton}
                  <button type="button" className="ck-icon-btn ck-wide" onClick={flipTheme} aria-label={dark ? "Switch to the light look" : "Switch to the dark look"} title={dark ? "Light look" : "Dark look"}>{dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}</button>
                  <button type="button" className="ck-icon-btn ck-phone-toggle" onClick={togglePhoneView} aria-pressed={phoneView} aria-label="Phone view" title="Phone view"><Smartphone size={20} aria-hidden /></button>
                  <button type="button" className={`ck-how ck-wide ${inspectorOpen ? "is-on" : ""}`} aria-expanded={inspectorOpen} onClick={() => setInspectorOpen((open) => !open)}><Activity size={18} aria-hidden /><span>How it works</span></button>
                  <button type="button" className={`ck-bag ck-wide ${cartCount ? "is-full" : ""}`} onClick={() => { setBagView(cartCount || !order ? "bag" : "track"); setCartOpen(true); }} aria-label={cartCount ? `Open your bag: ${plural(cartCount, "item")}, ${money(bill.toPay)}` : order ? "Track your order" : "Open your bag, empty"}>
                    <ShoppingBag size={20} aria-hidden />{cartCount > 0 && <span className="tnum">{cartCount} · {money(bill.toPay)}</span>}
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

            <main className="ck-main" id="main" ref={mainRef} tabIndex={-1} key={screen}>
              {screen === "home" && renderHome()}
              {screen === "crave" && renderCrave()}
              {screen === "browse" && renderBrowse()}
              {screen === "detail" && renderDetail()}
              {screen === "streetcart" && renderStreet()}
              {screen === "vault" && renderVault()}
              {screen === "dine" && renderDine()}
            </main>

            <footer className="ck-footer">
              <div className="ck-wrap ck-footer-row">
                <p>A student prototype for Swiggy’s Food for Thought Challenge 2.0. Not a Swiggy product. Shops, prices, offers and timings are samples; MCP answers are simulated unless the How it works log says “Live”.</p>
                <p className="ck-footer-links"><button type="button" onClick={() => setInspectorOpen(true)}>How it works</button><a href="/credits">Photo credits</a></p>
              </div>
            </footer>

            <div className="ck-dock">
              {showBagBar && screen !== "detail" && (
                <button type="button" className="ck-bagbar" onClick={() => { setBagView(cartCount ? "bag" : "track"); setCartOpen(true); }}>
                  {cartCount === 0 && order ? (
                    <><span className="ck-bagbar-copy"><b>Order {order.tracked.id} placed</b><small>{order.tracked.streetCart ? `One rider, ${plural(order.tracked.stops.length, "shop")}` : "On the way"}</small></span><span className="ck-bagbar-cta">Track <ArrowRight size={18} aria-hidden /></span></>
                  ) : (
                    <><span className="ck-bagbar-copy"><b className="tnum">{plural(cartCount, "item")} · {money(bill.toPay)}</b><small>{closedInBag.length ? `${closedInBag[0]!.name} closed: fix your bag` : bill.banked ? `${plural(bill.banked, "dish", "dishes")} to your Vault` : plan.streetCart ? `StreetCart: ${plan.laneShops} shops, one rider` : plan.shops.length > 1 ? `${plan.shops.length} shops` : kitLines.length && !foodLines.length ? "Instamart kit" : `From ${plan.shops[0]?.name ?? "Instamart"}`}</small></span><span className="ck-bagbar-cta">View bag <ArrowRight size={18} aria-hidden /></span></>
                  )}
                </button>
              )}
              {screen !== "detail" && (
                <nav className="ck-bottomnav" aria-label="Main">
                  {tabs.map((tab) => <button key={tab.id} type="button" className={tab.on ? "is-on" : ""} aria-current={tab.on ? "page" : undefined} onClick={() => go(tab.id)}><span className="ck-bottomnav-icon"><tab.icon size={22} aria-hidden />{tab.badge > 0 && <i className="tnum" aria-hidden>{tab.badge}</i>}</span><span>{tab.label}{tab.badge > 0 && <span className="sr-only">, {tab.badge} ready</span>}</span></button>)}
                </nav>
              )}
            </div>
          </div>
        </div>

        <input ref={photoInputRef} className="sr-only" type="file" accept="image/*" tabIndex={-1} aria-label="Choose a food photo" onChange={(event) => { handlePhoto(event.target.files?.[0]); event.target.value = ""; }} />
        <Toast className={`${showBagBar && screen !== "detail" ? "is-raised" : ""} ${screen === "detail" ? "is-detail" : ""}`} />
      </div>

      <button type="button" className="ck-panel-backdrop" tabIndex={-1} aria-hidden onClick={() => setInspectorOpen(false)} />
      <McpPanel open={inspectorOpen} onClose={() => setInspectorOpen(false)} onScenario={runScenario} live={mcpLive} place={location} />

      <Drawer
        open={cartOpen}
        onOpenChange={setCartOpen}
        container={frameEl}
        title={showTrack ? "Your order" : cart.length === 0 ? "Your bag is empty" : `Your ${location.short} bag`}
        description={showTrack ? `${order!.tracked.id} · paid ${money(order!.total)}` : plan.streetCart ? `StreetCart: ${plan.laneShops} shops, one rider, to ${location.label} ${location.pin}` : `Delivering to ${location.label}, ${location.pin}`}
        footer={!showTrack && cart.length > 0 ? (
          <div className="ck-pay">
            {closedInBag.length > 0 && <p className="ck-pay-why">Swap or remove dishes from {listNames(closedInBag.map((shop) => shop.name))} to order.</p>}
            <button className="ck-btn ck-btn-flame ck-btn-block ck-btn-lg" type="button" disabled={closedInBag.length > 0} onClick={placeOrder}>Place order · <span className="tnum">{money(bill.toPay)}</span></button>
          </div>
        ) : undefined}
      >
        {order && cart.length > 0 && <Segmented label="Bag or order" fill value={bagView} onChange={setBagView} options={[{ id: "bag", label: `Bag · ${cartCount}` }, { id: "track", label: "Track order" }]} />}
        {showTrack ? trackBody() : bagBody()}
      </Drawer>

      <Drawer
        open={shopMenu !== null}
        onOpenChange={(open) => { if (!open) setOpenShop(null); }}
        container={frameEl}
        title={shopMenu?.name ?? ""}
        description={shopMenu ? `${shopMenu.cuisine} · ${shopMenu.distance} m · ${shopMenu.eta} min · ★ ${shopMenu.rating}${closed[shopMenu.id] ? ` · ${closed[shopMenu.id]}` : ""}` : undefined}
        footer={shopMenu ? (
          <div className="ck-actions">
            <button type="button" className="ck-btn ck-btn-ghost" onClick={() => { setOpenShop(null); setLaneOnly(true); setBrowseMode("restaurant"); }}><Navigation size={17} aria-hidden /> Shops on this lane</button>
            {cartCount > 0 && <button type="button" className="ck-btn ck-btn-flame" onClick={() => { setOpenShop(null); setBagView("bag"); setCartOpen(true); }}>View bag · {cartCount}</button>}
          </div>
        ) : undefined}
      >
        {shopMenu && <ul className="ck-rows">{menuOf(shopMenu.id).map((dish) => dishRow(dish, false))}</ul>}
      </Drawer>

      <Drawer open={locationOpen} onOpenChange={setLocationOpen} container={frameEl} kind="dialog" title="Where are you?" description="Pick your campus or area. This demo covers three places, and each keeps its own bag.">
        <label className="ck-search">
          <Search size={19} aria-hidden />
          <span className="sr-only">Pincode, campus or area</span>
          <input value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="Pincode, campus or area" inputMode="search" />
        </label>
        <ul className="ck-places">
          {placeMatches.map((place) => (
            <li key={place.id}>
              <button type="button" className={place.id === locationId ? "is-on" : ""} aria-current={place.id === locationId ? "true" : undefined} onClick={() => askPlace(place.id)}>
                <MapPin size={18} aria-hidden />
                <span><strong>{place.label}</strong><small>{place.detail}{(carts[place.id]?.length ?? 0) > 0 ? ` · bag: ${plural(carts[place.id]!.length, "item")}` : ""}</small></span>
                <span className="tnum">{place.pin}</span>
                {place.id === locationId && <Check size={18} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        {placeMatches.length === 0 && <p className="ck-muted">Not in this demo yet. Try 362520, 560034 or 500007.</p>}
        <p className="ck-fine">Food delivery works in all three. Instamart kits deliver in 560034 and 500007. Dineout tables book in 500007.</p>
      </Drawer>

      <Drawer
        open={switchTo !== null}
        onOpenChange={(open) => { if (!open) setSwitchTo(null); }}
        container={frameEl}
        kind="dialog"
        title={switchTo ? `Switch to ${placeOf(switchTo).label}?` : ""}
        description={switchTo ? `Your ${location.short} bag (${plural(cartCount, "item")}, ${money(bill.toPay)}) stays saved for ${location.short}. Shops in ${placeOf(switchTo).city} deliver from a different lane, so they have their own bag.` : undefined}
        footer={switchTo ? (
          <div className="ck-actions">
            <button type="button" className="ck-btn ck-btn-flame" onClick={() => setPlace(switchTo)}>Switch, keep my {location.short} bag</button>
            <button type="button" className="ck-btn ck-btn-ghost" onClick={() => setSwitchTo(null)}>Stay in {location.short}</button>
          </div>
        ) : undefined}
      >
        {switchTo && (carts[switchTo]?.length ?? 0) > 0 ? <p className="ck-muted">Your {placeOf(switchTo).short} bag is waiting: {plural(carts[switchTo]!.length, "item")}.</p> : <p className="ck-muted">You can come back to it any time from the place picker.</p>}
      </Drawer>

      <Drawer open={Boolean(counterToken)} onOpenChange={(open) => { if (!open) setCounterId(null); }} container={frameEl} kind="dialog" title={counterToken ? `Collect at ${counterToken.restaurant}` : ""} description="Show this at the counter. The shop scans it and hands over your dish. A token works once.">
        {counterToken && (
          <div className="ck-counter">
            <Qr text={counterToken.id} className="ck-counter-qr" />
            <p className="ck-counter-code tnum">{counterToken.id}</p>
            <p className="ck-muted">{counterToken.name} · worth {money(counterToken.value)} · use by {day(counterToken.expiresAt)}</p>
            <button type="button" className="ck-btn ck-btn-flame ck-btn-block" onClick={collectAtCounter}><CheckCircle2 size={18} aria-hidden /> The shop scanned it: mark collected</button>
            <p className="ck-fine">In this demo you press the button for the shop. A real build would mark it used when the shop’s app scans the code.</p>
          </div>
        )}
      </Drawer>

      <Drawer open={Boolean(sendToken)} onOpenChange={(open) => { if (!open) setSendId(null); }} container={frameEl} kind="dialog" title={sendToken ? `Send ${sendToken.name}` : ""} description="Your friend gets it on WhatsApp, already paid for. Once sent, it leaves your Vault.">
        {sendToken && (
          <form className="ck-send" onSubmit={(event) => { event.preventDefault(); sendGift(); }}>
            <label className="ck-field"><span>Friend’s name</span><input value={sendName} onChange={(event) => setSendName(event.target.value)} maxLength={24} placeholder="Riya" autoComplete="off" /></label>
            <button type="submit" className="ck-btn ck-btn-whatsapp ck-btn-block"><MessageCircle size={18} aria-hidden /> Open WhatsApp and send</button>
          </form>
        )}
      </Drawer>

      <Drawer
        open={Boolean(dealDish)}
        onOpenChange={(open) => { if (!open) setDealToBuy(null); }}
        container={frameEl}
        kind="dialog"
        title={dealDish ? `${dealToBuy!.title} at ${dealDish.restaurant}` : ""}
        description={dealDish ? `Pay ${money(dealDish.price)} now (a test payment). Eat one ${dealDish.name} at the café today; the second waits in your Vault for ${VAULT_DAYS} days.` : undefined}
        footer={dealDish ? <button type="button" className="ck-btn ck-btn-flame ck-btn-block" onClick={buyDineoutDeal}>Pay {money(dealDish.price)} and bank one</button> : undefined}
      >
        {dealDish && <div className="ck-deal-confirm"><FoodImage dish={dealDish} className="ck-deal-img" /><p><strong>{dealDish.name} ×2</strong><span className="tnum"><s>{money(dealDish.price * 2)}</s> {money(dealDish.price)}</span></p></div>}
      </Drawer>
    </div>
  );
}
