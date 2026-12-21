"use client";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { SETUPS } from "@/data/recipes";
import { MAX_SHOPS, billFor, groupLines, planRoute } from "@/lib/plan";
import { campusOf, closeCart, placeOrder, setQty, useApp } from "@/lib/store";
import type { CartLine } from "@/lib/types";
import { Button, PoweredBy, Row, Rs, Stepper, VegMark } from "./ui";

const Line = ({ l }: { l: CartLine }) => (
  <li className="flex items-center gap-3 py-1.5">
    <div className="min-w-0 flex-1">
      <p className="flex items-start gap-1.5"><span className="pt-[3px]"><VegMark veg={l.veg} /></span><span>{l.name}</span></p>
      <p className="pl-5 text-[13px] text-slate"><Rs n={l.price * l.qty} className="text-[12px]" />{l.detail ? `, ${l.detail}` : ""}{l.who && l.who !== "You" ? `, for ${l.who}` : ""}</p>
    </div>
    <Stepper qty={l.qty} name={l.name} onChange={(n) => setQty(l.key, n)} />
  </li>
);

export function CartSheet() {
  const s = useApp();
  const campus = campusOf(s);
  const bill = billFor(campus, s.cart);
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    dialog.current?.focus({ preventScroll: true });
    // The screen behind is inert while this is open, so the browser has already dropped the button that opened it.
    return () => document.getElementById("view-cart")?.focus({ preventScroll: true });
  }, []);

  const food = s.cart.filter((l) => l.kind === "food");
  const im = s.cart.filter((l) => l.kind === "im");
  const plan = bill.isLane ? planRoute(campus, groupLines(food)) : null;
  const shops = plan ? plan.best.stops.map((x) => x.shop) : groupLines(food).map((g) => g.shop);

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end" onKeyDown={(e) => { if (e.key === "Escape" && !s.placing) closeCart(); }}>
      <div aria-hidden="true" className="absolute inset-0 bg-ink/40" onClick={() => !s.placing && closeCart()} />
      <section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="cart-title" className="sheet relative flex max-h-[90%] flex-col rounded-t-3xl bg-surface outline-none">
        <header className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 id="cart-title" className="text-[20px] leading-[26px] font-semibold">Your cart</h2>
          <button type="button" aria-label="Close cart" disabled={s.placing} onClick={closeCart} className="press -mr-2 grid size-10 place-items-center rounded-full hover:bg-well"><X size={20} strokeWidth={1.75} /></button>
        </header>
        <div inert={s.placing} className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {food.length > 0 && (
            <>
              <ol>
                {shops.map((shop, i) => (
                  <li key={shop.id} className="relative flex gap-3 pb-2">
                    {bill.isLane && i < shops.length - 1 && <span className="absolute top-6 bottom-[-2px] left-[11px] w-[3px] rounded bg-flame" aria-hidden="true" />}
                    {bill.isLane && <span className="num relative grid size-6 flex-none place-items-center rounded-full bg-flame text-[12px] font-semibold">{i + 1}</span>}
                    <div className="min-w-0 flex-1">
                      <h3 className="leading-6 font-semibold">{shop.name}</h3>
                      <ul>{food.filter((l) => l.shop?.id === shop.id).map((l) => <Line key={l.key} l={l} />)}</ul>
                    </div>
                  </li>
                ))}
              </ol>
              <PoweredBy service="Swiggy" />
            </>
          )}
          {im.length > 0 && (
            <div className={food.length ? "mt-4 border-t border-line pt-3" : ""}>
              <h3 className="leading-6 font-semibold">Ingredients, {SETUPS.find((x) => x.id === s.setup)!.label.toLowerCase()}</h3>
              <ul>{im.map((l) => <Line key={l.key} l={l} />)}</ul>
              <PoweredBy service="Instamart" />
            </div>
          )}
          <dl className="mt-4 space-y-1.5 border-t border-line pt-3">
            <Row label="Items"><Rs n={bill.foodItems + bill.imItems} /></Row>
            {bill.isLane && <Row label={`Fees on ${bill.shops} separate carts`}><s className="text-slate"><Rs n={bill.separateFee} /></s></Row>}
            {bill.shops > 0 && <Row label={bill.isLane ? "One StreetCart fee" : bill.shops > 1 ? `Delivery and platform fees, ${bill.shops} shops` : "Delivery and platform fee"}><Rs n={bill.foodFee} /></Row>}
            {bill.imFee > 0 && <Row label="Instamart delivery and handling"><Rs n={bill.imFee} /></Row>}
            {bill.saved > 0 && <Row label={<span className="font-medium text-herb-ink">You save</span>}><Rs n={bill.saved} className="font-medium text-herb-ink" /></Row>}
          </dl>
          {bill.shops > MAX_SHOPS && <p className="mt-2 text-[13px] text-slate">One StreetCart covers up to {MAX_SHOPS} shops. Remove one to pay a single fee.</p>}
        </div>
        <footer className="border-t border-line px-5 pt-3 pb-4">
          {s.orderError && <p role="alert" className="mb-2 text-brick">{s.orderError}</p>}
          <Button className="h-12! w-full justify-between!" disabled={s.placing} aria-busy={s.placing} onClick={() => void placeOrder()}>
            <span>{s.placing ? "Placing your order" : "Place order"}</span><Rs n={bill.total} />
          </Button>
          <p className="mt-2 text-center text-[13px] text-slate">Demo order. Nothing is charged or delivered.</p>
        </footer>
      </section>
    </div>
  );
}
