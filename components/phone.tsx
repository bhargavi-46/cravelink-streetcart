"use client";
import { ShoppingBag, Store, Utensils } from "lucide-react";
import { useEffect, useRef } from "react";
import { billFor } from "@/lib/plan";
import { campusOf, openCart, setView, useApp } from "@/lib/store";
import { CartSheet } from "./cart-sheet";
import { Crave } from "./crave";
import { OrderView } from "./order-view";
import { Street } from "./street";
import { Rs } from "./ui";

export function Phone() {
  const s = useApp();
  const campus = campusOf(s);
  const bill = billFor(campus, s.cart);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [s.view, s.share, s.campus]);

  const tabs = [
    { id: "crave" as const, label: "CraveLink", Icon: Utensils },
    { id: "street" as const, label: "StreetCart", Icon: Store },
  ];

  return (
    <div className="relative mx-auto h-[min(844px,calc(100dvh-96px))] w-full max-w-[410px] flex-none lg:h-full lg:max-h-[864px] lg:w-[410px] lg:rounded-[54px] lg:bg-ink lg:p-2.5 lg:shadow-[0_24px_48px_-16px_rgba(26,24,22,.28)]">
      <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface lg:rounded-[44px] lg:border-0">
        <div className="hidden h-10 flex-none items-end justify-center lg:flex" aria-hidden="true"><span className="h-7 w-28 rounded-full bg-ink" /></div>
        <div className="flex h-10 flex-none items-center justify-between px-5">
          <p className="font-head text-[14px] font-semibold">Swiggy Campus</p>
          <p className="text-[13px] text-slate">{campus.city} <span className="num text-[12px]">{campus.pin}</span></p>
        </div>
        <div ref={scroller} inert={s.cartOpen} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]" tabIndex={-1}>
          {s.view === "crave" && <Crave />}
          {s.view === "street" && <Street />}
          {s.view === "order" && <OrderView />}
        </div>
        {s.view !== "order" && (
          <div inert={s.cartOpen} className="flex-none border-t border-line bg-surface">
            {bill.count > 0 && (
              <div className="px-3 pt-3">
                <button id="view-cart" type="button" onClick={openCart} className="press rise flex h-12 w-full items-center gap-2 rounded-xl bg-ink px-4 text-surface hover:bg-[#332F2B]">
                  <ShoppingBag size={18} strokeWidth={1.75} /><span className="font-semibold">View cart</span><span className="text-[13px] font-normal">{bill.count} item{bill.count > 1 ? "s" : ""}</span><Rs n={bill.total} className="ml-auto" />
                </button>
              </div>
            )}
            <nav aria-label="App sections" className="grid grid-cols-2 px-3 pt-1 pb-3">
              {tabs.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-current={s.view === id ? "page" : undefined} onClick={() => setView(id)} className={`press flex h-11 items-center justify-center gap-2 rounded-xl text-[14px] hover:bg-well ${s.view === id ? "font-semibold text-ink" : "font-medium text-slate"}`}>
                  <Icon size={18} strokeWidth={s.view === id ? 2 : 1.75} className={s.view === id ? "text-flame" : ""} />{label}
                </button>
              ))}
            </nav>
          </div>
        )}
        {s.cartOpen && s.cart.length > 0 && <CartSheet />}
      </div>
    </div>
  );
}
