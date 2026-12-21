"use client";
import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { billFor } from "@/lib/plan";
import { goHome, openCart, setTrace, setView, start, useApp } from "@/lib/store";
import { Cart } from "./cart";
import { DropAnywhere } from "./composer";
import { Found } from "./found";
import { Home } from "./home";
import { OrderView } from "./order";
import { PlaceButton } from "./place-picker";
import { Street } from "./street";
import { Trace } from "./trace";
import { rs } from "./ui";

export function App() {
  const s = useApp();
  useEffect(() => start(), []);
  const home = s.view === "crave" && s.phase === "idle";
  const bill = billFor(s.cart);
  const tab = (on: boolean) => `press min-h-11 rounded-full px-2.5 leading-none font-semibold sm:px-4 ${on ? "underline decoration-[3px] underline-offset-[7px]" : home ? "hover:bg-ink/10" : "hover:bg-tray"}`;
  return (
    <div className="flex min-h-dvh flex-col">
      <DropAnywhere />
      <header className={`sticky top-0 z-40 ${home ? "bg-flame" : "border-b border-line bg-paper"}`}>
        <div className="page flex h-16 items-center gap-2 sm:gap-4">
          <button type="button" onClick={goHome} className="hidden text-[27px] leading-none font-extrabold tracking-[-0.03em] sm:block" style={{ fontStretch: "80%" }} aria-label="CraveLink home">CraveLink</button>
          <nav aria-label="Main" className="-ml-2.5 flex sm:ml-0"><button type="button" className={tab(s.view === "crave")} aria-current={s.view === "crave" ? "page" : undefined} onClick={() => (s.view === "crave" ? goHome() : setView("crave"))}>Find</button><button type="button" className={tab(s.view === "street")} aria-current={s.view === "street" ? "page" : undefined} onClick={() => setView("street")}>StreetCart</button></nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <div className="min-w-0"><PlaceButton onOrange={home} /></div>
            <button type="button" onClick={openCart} className={`press inline-flex min-h-11 flex-none items-center gap-2 rounded-full px-3.5 leading-none font-semibold ${bill.count ? "bg-ink text-white hover:bg-[#3a2f2a]" : home ? "hover:bg-ink/10" : "hover:bg-tray"}`} aria-label={bill.count ? `Open cart, ${bill.count} ${bill.count === 1 ? "item" : "items"}` : "Open cart, empty"}><ShoppingBag size={20} aria-hidden />{bill.count > 0 && <span className="tnum">{bill.count}<span className="hidden sm:inline">, ~{rs(bill.total)}</span></span>}</button>
          </div>
        </div>
      </header>
      <div className="flex-1">{s.view === "order" && s.order ? <OrderView /> : s.view === "street" ? <Street /> : home ? <Home /> : <Found />}</div>
      <footer className="border-t border-line bg-tray">
        <div className="page flex flex-wrap items-start justify-between gap-x-12 gap-y-4 py-8 text-[15px] text-soot">
          <p className="max-w-[68ch]">A student prototype for Swiggy’s Food for Thought Challenge 2.0. Not a Swiggy product. Places are real and come from <a className="underline underline-offset-4" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors. Prices, timings and menus are estimates.</p>
          <p className="flex gap-6"><button type="button" onClick={() => setTrace(true)} className="font-semibold text-ink underline underline-offset-4">How it works</button><Link href="/credits" className="font-semibold text-ink underline underline-offset-4">Photo credits</Link></p>
        </div>
      </footer>
      <Cart />
      <Trace />
    </div>
  );
}
