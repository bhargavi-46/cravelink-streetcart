"use client";
import { Gift, Info, Moon, Search, ShoppingBag, Sun, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { billFor } from "@/lib/plan";
import { goHome, openCart, setTrace, setView, start, useApp } from "@/lib/store";
import { live } from "@/lib/vault";
import { Cart } from "./cart";
import { DropAnywhere } from "./composer";
import { Found } from "./found";
import { Home } from "./home";
import { OrderView } from "./order";
import { PlaceButton } from "./place-picker";
import { Street } from "./street";
import { Trace } from "./trace";
import { rs } from "./ui";
import { Vault } from "./vault";

/** The look is kept on the page itself, so this reads it from there and follows any change. */
const watchTheme = (cb: () => void) => { const o = new MutationObserver(cb); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => o.disconnect(); };
function useTheme() {
  const dark = useSyncExternalStore(watchTheme, () => document.documentElement.dataset.theme === "dark", () => false);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("cravelink.theme", next); } catch { /* storage off */ }
  };
  return [dark, flip] as const;
}

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="10" fill="url(#mk)" />
      <path d="M10.5 18.5a5.5 5.5 0 0 1 0-7.8l1.6-1.6a5.5 5.5 0 0 1 7.8 7.8l-.9.9M21.5 13.5a5.5 5.5 0 0 1 0 7.8l-1.6 1.6a5.5 5.5 0 0 1-7.8-7.8l.9-.9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <defs><linearGradient id="mk" x1="0" y1="0" x2="0" y2="32"><stop stopColor="#FFA24D" /><stop offset="1" stopColor="#FF5E0E" /></linearGradient></defs>
    </svg>
  );
}

export function App() {
  const s = useApp();
  const [dark, flip] = useTheme();
  useEffect(() => start(), []);
  const home = s.view === "crave" && s.phase === "idle";
  const bill = billFor(s.cart);
  const tokens = s.vault.filter((t) => live(t)).length;
  const tabs = [
    { id: "crave", label: "Find", icon: Search, go: () => (s.view === "crave" ? goHome() : setView("crave")) },
    { id: "street", label: "StreetCart", icon: Users, go: () => setView("street") },
    { id: "vault", label: "Vault", icon: Gift, go: () => setView("vault"), count: tokens },
  ] as const;
  const round = "press grid size-11 flex-none place-items-center rounded-full bg-paper shadow-card hover:bg-tray";
  return (
    <div className="flex min-h-dvh flex-col">
      <DropAnywhere />
      <header className="sticky top-0 z-40 backdrop-blur-xl [background:color-mix(in_srgb,var(--bg)_78%,transparent)]">
        <div className="page flex h-[72px] items-center gap-3">
          <button type="button" onClick={goHome} className="flex flex-none items-center gap-2 rounded-xl" aria-label="CraveLink home"><Mark className="size-9" /><span className="hidden text-[22px] leading-none font-extrabold tracking-[-0.03em] lg:block">CraveLink</span></button>
          <nav aria-label="Main" className="ml-4 hidden gap-1 rounded-full bg-paper p-1 shadow-card md:flex">
            {tabs.map((t) => { const on = s.view === t.id; return (
              <button key={t.id} type="button" onClick={t.go} aria-current={on ? "page" : undefined} className={`press inline-flex min-h-10 items-center gap-2 rounded-full px-4 leading-none font-bold ${on ? "fire" : "text-soot hover:text-ink"}`}>
                <t.icon size={17} aria-hidden />{t.label}{"count" in t && t.count > 0 && <span className={`tnum grid min-w-5 place-items-center rounded-full px-1 text-[12px] ${on ? "bg-white/30" : "bg-flame text-white"}`}>{t.count}</span>}
              </button>
            ); })}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <div className="min-w-0"><PlaceButton /></div>
            <button type="button" onClick={flip} className={round} aria-label={dark ? "Switch to the light look" : "Switch to the dark look"}>{dark ? <Sun size={19} aria-hidden /> : <Moon size={19} aria-hidden />}</button>
            <button type="button" onClick={openCart} className={`press relative hidden min-h-11 flex-none items-center gap-2 rounded-full px-4 leading-none font-bold md:inline-flex ${bill.count ? "fire" : "bg-paper shadow-card hover:bg-tray"}`} aria-label={bill.count ? `Open cart, ${bill.count} ${bill.count === 1 ? "item" : "items"}` : "Open cart, empty"}><ShoppingBag size={19} aria-hidden />{bill.count > 0 && <span className="tnum">{bill.count} · ~{rs(bill.total)}</span>}</button>
          </div>
        </div>
      </header>
      <div className="flex-1">{s.view === "order" && s.order ? <OrderView /> : s.view === "street" ? <Street /> : s.view === "vault" ? <Vault /> : home ? <Home /> : <Found />}</div>
      <footer className="pb-28 md:pb-0">
        <div className="page flex flex-wrap items-start justify-between gap-x-12 gap-y-4 py-10 text-[15px] text-soot">
          <p className="max-w-[68ch]">A student prototype for Swiggy’s Food for Thought Challenge 2.0. Not a Swiggy product. Places are real and come from <a className="underline underline-offset-4" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors. Prices, offers, timings and menus are estimates.</p>
          <p className="flex gap-6"><button type="button" onClick={() => setTrace(true)} className="font-bold text-ink underline underline-offset-4">How it works</button><Link href="/credits" className="font-bold text-ink underline underline-offset-4">Photo credits</Link></p>
        </div>
      </footer>

      {/* Phone tab bar, with the cart raised in the middle as in the reference. */}
      <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 md:hidden">
        <div className="relative grid grid-cols-5 items-end rounded-[28px] bg-paper px-1 pt-2 pb-2.5 shadow-[0_-6px_30px_-8px_rgb(90_40_10/0.25)]">
          {[tabs[0], tabs[1], null, tabs[2]].map((t) => t ? (
            <button key={t.id} type="button" onClick={t.go} aria-current={s.view === t.id ? "page" : undefined} className={`press relative flex min-h-12 flex-col items-center justify-end gap-1 text-[12px] font-bold ${s.view === t.id ? "text-flame-deep" : "text-soot"}`}>
              <t.icon size={21} aria-hidden />{t.label}
              {"count" in t && t.count > 0 && <span className="tnum absolute top-0 right-[calc(50%-20px)] grid min-w-4.5 place-items-center rounded-full bg-flame px-1 text-[11px] text-white">{t.count}</span>}
            </button>
          ) : (
            <div key="cart" className="flex justify-center">
              <button type="button" onClick={openCart} className="fire press relative -mt-9 grid size-16 place-items-center rounded-full ring-6 ring-bg" aria-label={bill.count ? `Open cart, ${bill.count} ${bill.count === 1 ? "item" : "items"}` : "Open cart, empty"}>
                <ShoppingBag size={24} aria-hidden />{bill.count > 0 && <span className="tnum absolute -top-1 -right-1 grid size-6 place-items-center rounded-full bg-ink text-[12px] font-extrabold text-on-ink">{bill.count}</span>}
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setTrace(true)} className="press flex min-h-12 flex-col items-center justify-end gap-1 text-[12px] font-bold text-soot"><Info size={21} aria-hidden />How</button>
        </div>
      </nav>
      <Cart />
      <Trace />
    </div>
  );
}
