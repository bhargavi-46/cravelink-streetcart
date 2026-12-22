"use client";
import { ArrowUpRight, Vault, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { billFor, groupLines } from "@/lib/plan";
import { far } from "@/lib/geo";
import { instamartSearch, swiggySearch } from "@/lib/shops";
import { closeCart, placeOrder, setBank, setQty, setView, useApp } from "@/lib/store";
import type { CartLine } from "@/lib/types";
import { Badge, Button, Plate, Row, Stepper, Switch, VegMark, rs } from "./ui";

/** A side panel on the native dialog, which handles focus, Escape and the page behind it. */
export function Drawer({ open, close, title, children }: { open: boolean; close: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === e.currentTarget) close(); }} aria-label={title} className="slide m-0 ml-auto h-dvh max-h-none w-[min(480px,100vw)] max-w-none bg-bg p-0 text-ink backdrop:bg-black/50 backdrop:backdrop-blur-sm sm:rounded-l-[32px]">
      {open && <div className="flex h-full flex-col"><header className="flex flex-none items-center justify-between gap-4 py-4 pr-4 pl-6"><h2 className="text-[28px]">{title}</h2><button type="button" onClick={close} aria-label="Close" className="press grid size-11 place-items-center rounded-full bg-paper shadow-card hover:bg-tray"><X size={22} /></button></header>{children}</div>}
    </dialog>
  );
}

function Line({ l }: { l: CartLine }) {
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        {l.dish && l.kind === "food" ? <Plate id={l.dish} className="size-12 flex-none" sizes="48px" /> : <VegMark veg={l.veg} />}
        <div className="min-w-0 flex-1">
          <p className="leading-tight font-extrabold">{l.name}{l.bogo && <Badge tint="rose" className="ml-2 align-middle">Buy 1 get 1</Badge>}</p>
          <p className="tnum text-[14px] font-semibold text-soot">{l.token ? "Paid earlier" : `~${rs(l.price * l.qty)}`}{l.detail ? `, ${l.detail}` : ""}{l.who ? `, for ${l.who}` : ""}</p>
        </div>
        {l.token ? <button type="button" onClick={() => setQty(l.key, 0)} className="press rounded-full px-3 py-2 text-[14px] font-bold text-soot hover:bg-tray">Remove</button> : <Stepper qty={l.qty} name={l.name} onChange={(n) => setQty(l.key, n)} />}
      </div>
      {l.bogo && (
        <div className={`mt-2.5 flex items-center gap-3 rounded-2xl p-3 ${l.bank ? "bg-lime" : "bg-tray"}`}>
          <Vault size={20} className="flex-none" aria-hidden />
          <p className="min-w-0 flex-1 text-[14px] leading-snug"><span className="block font-extrabold">Bank the extra in your Vault</span><span className="font-semibold text-soot">{l.bank ? `Eat ${l.qty} now. ${l.qty} more stay uncooked for 14 days, free to redeem or gift.` : `Both come now. Eating alone? Save the second for later.`}</span></p>
          <Switch on={!!l.bank} onChange={(v) => setBank(l.key, v)} label={`Bank the free ${l.name.toLowerCase()} in your Vault`} />
        </div>
      )}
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
      {!cart.length ? <div className="px-6"><p className="text-[19px] font-semibold">Nothing here yet.</p><Button className="mt-4" onClick={() => { closeCart(); setView("crave"); }}>Find something to eat</Button></div> : (
        <>
          <div className="min-h-0 flex-1 overflow-auto px-4 pb-5 sm:px-5">
            {bill.shops > 1 && <p className={`mb-4 rounded-[22px] p-4 font-semibold ${bill.isLane ? "bg-mint" : "bg-butter"}`}>{bill.isLane ? `One rider can collect from all ${bill.shops} shops. They’re ${far(bill.spanM)} apart, so you save ${rs(bill.saved)} in fees.` : bill.shops > 3 ? "One rider can cover three shops at most, so these come separately." : `These shops are ${far(bill.spanM)} apart, so each one needs its own rider.`}</p>}
            <div className="grid gap-3">
              {shops.map((s) => (
                <section key={s.id} aria-label={s.name} className="card px-4 pt-3 pb-1">
                  <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2"><h3 className="truncate text-[19px]">{s.name}</h3><a href={swiggySearch(s.name)} target="_blank" rel="noreferrer" className="inline-flex flex-none items-center gap-0.5 text-[14px] font-bold text-flame-deep">On Swiggy <ArrowUpRight size={15} aria-hidden /></a></div>
                  <ul className="divide-y divide-line">{cart.filter((l) => l.shop?.id === s.id).map((l) => <Line key={l.key} l={l} />)}</ul>
                </section>
              ))}
              {groceries.length > 0 && <section aria-label="Ingredients" className="card px-4 pt-3 pb-1"><div className="flex items-baseline justify-between gap-3 border-b border-line pb-2"><h3 className="text-[19px]">Ingredients</h3><a href={instamartSearch(groceries[0].name)} target="_blank" rel="noreferrer" className="inline-flex flex-none items-center gap-0.5 text-[14px] font-bold text-flame-deep">On Instamart <ArrowUpRight size={15} aria-hidden /></a></div><ul className="divide-y divide-line">{groceries.map((l) => <Line key={l.key} l={l} />)}</ul></section>}
            </div>
            <dl className="card mt-3 grid gap-1.5 p-4">
              <Row label="Items">~{rs(bill.foodItems + bill.imItems)}</Row>
              {bill.shops > 0 && <Row label={bill.isLane ? "One StreetCart trip" : bill.shops > 1 ? `${bill.shops} deliveries` : "Delivery and platform fee"}>{rs(bill.foodFee)}</Row>}
              {bill.imFee > 0 && <Row label="Grocery delivery">{rs(bill.imFee)}</Row>}
            </dl>
          </div>
          <footer className="flex-none rounded-t-[28px] bg-paper px-6 pt-4 pb-6 shadow-[0_-10px_30px_-14px_rgb(90_40_10/0.3)]">
            <dl><Row strong label="Estimated total">~{rs(bill.total)}</Row></dl>
            <Button className="mt-3 w-full min-h-13! text-[19px]" disabled={placing} onClick={() => void placeOrder()}>{placing ? "Placing…" : "Place a test order"}</Button>
            <p role="status" className={orderError ? "mt-3 font-bold text-chilli" : "mt-3 text-[14px] font-medium text-soot"}>{orderError ?? "This is a prototype. Nothing is charged and no shop is contacted. To really order, open each shop on Swiggy."}</p>
          </footer>
        </>
      )}
    </Drawer>
  );
}
