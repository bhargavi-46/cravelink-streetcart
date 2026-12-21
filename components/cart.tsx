"use client";
import { ArrowUpRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { billFor, groupLines } from "@/lib/plan";
import { far } from "@/lib/geo";
import { instamartSearch, swiggySearch } from "@/lib/shops";
import { closeCart, placeOrder, setQty, setView, useApp } from "@/lib/store";
import type { CartLine } from "@/lib/types";
import { Button, Row, Stepper, VegMark, rs } from "./ui";

/** A side panel on the native dialog, which handles focus, Escape and the page behind it. */
export function Drawer({ open, close, title, children }: { open: boolean; close: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === e.currentTarget) close(); }} aria-label={title} className="slide m-0 ml-auto h-dvh max-h-none w-[min(480px,100vw)] max-w-none bg-paper p-0 text-ink backdrop:bg-ink/55">
      {open && <div className="flex h-full flex-col"><header className="flex flex-none items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-6"><h2 className="text-[26px]">{title}</h2><button type="button" onClick={close} aria-label="Close" className="press grid size-11 place-items-center rounded-full hover:bg-tray"><X size={22} /></button></header>{children}</div>}
    </dialog>
  );
}

function Line({ l }: { l: CartLine }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <VegMark veg={l.veg} />
      <div className="min-w-0 flex-1"><p className="leading-tight font-medium">{l.name}</p><p className="tnum text-[15px] text-soot">~{rs(l.price * l.qty)}{l.detail ? `, ${l.detail}` : ""}{l.who ? `, for ${l.who}` : ""}</p></div>
      <Stepper qty={l.qty} name={l.name} onChange={(n) => setQty(l.key, n)} />
    </li>
  );
}

export function Cart() {
  const { cart, cartOpen, placing, orderError } = useApp();
  const bill = billFor(cart);
  const shops = groupLines(cart).map((g) => g.shop);
  const groceries = cart.filter((l) => l.kind === "im");
  return (
    <Drawer open={cartOpen} close={closeCart} title="Your cart">
      {!cart.length ? <div className="p-6"><p className="text-[19px]">Nothing here yet.</p><Button className="mt-4" onClick={() => { closeCart(); setView("crave"); }}>Find something to eat</Button></div> : (
        <>
          <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
            {bill.shops > 1 && <p className={`mb-5 rounded-2xl p-4 font-medium ${bill.isLane ? "bg-leaf-wash text-leaf" : "bg-tray"}`}>{bill.isLane ? `One rider can collect from all ${bill.shops} shops. They’re ${far(bill.spanM)} apart, so you save ${rs(bill.saved)} in fees.` : bill.shops > 3 ? "One rider can cover three shops at most, so these come separately." : `These shops are ${far(bill.spanM)} apart, so each one needs its own rider.`}</p>}
            <div className="grid gap-6">
              {shops.map((s) => (
                <section key={s.id} aria-label={s.name}>
                  <div className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5"><h3 className="truncate text-[20px]">{s.name}</h3><a href={swiggySearch(s.name)} target="_blank" rel="noreferrer" className="inline-flex flex-none items-center gap-0.5 text-[15px] font-semibold underline underline-offset-4">On Swiggy <ArrowUpRight size={15} aria-hidden /></a></div>
                  <ul>{cart.filter((l) => l.shop?.id === s.id).map((l) => <Line key={l.key} l={l} />)}</ul>
                </section>
              ))}
              {groceries.length > 0 && <section aria-label="Ingredients"><div className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5"><h3 className="text-[20px]">Ingredients</h3><a href={instamartSearch(groceries[0].name)} target="_blank" rel="noreferrer" className="inline-flex flex-none items-center gap-0.5 text-[15px] font-semibold underline underline-offset-4">On Instamart <ArrowUpRight size={15} aria-hidden /></a></div><ul>{groceries.map((l) => <Line key={l.key} l={l} />)}</ul></section>}
            </div>
            <dl className="mt-6 grid gap-1.5 border-t border-line pt-4">
              <Row label="Items">~{rs(bill.foodItems + bill.imItems)}</Row>
              {bill.shops > 0 && <Row label={bill.isLane ? "One StreetCart trip" : bill.shops > 1 ? `${bill.shops} deliveries` : "Delivery and platform fee"}>{rs(bill.foodFee)}</Row>}
              {bill.imFee > 0 && <Row label="Grocery delivery">{rs(bill.imFee)}</Row>}
            </dl>
          </div>
          <footer className="flex-none border-t border-line px-6 pt-4 pb-6">
            <dl><Row strong label="Estimated total">~{rs(bill.total)}</Row></dl>
            <Button className="mt-3 w-full min-h-13! text-[19px]" disabled={placing} onClick={() => void placeOrder()}>{placing ? "Placing…" : "Place a test order"}</Button>
            <p role="status" className={orderError ? "mt-3 font-medium text-chilli" : "mt-3 text-[15px] text-soot"}>{orderError ?? "This is a prototype. Nothing is charged and no shop is contacted. To really order, open each shop on Swiggy."}</p>
          </footer>
        </>
      )}
    </Drawer>
  );
}
