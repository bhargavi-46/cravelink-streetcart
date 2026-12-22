"use client";
import { Ban, Check, CheckCircle2, ChefHat, Clock3, Navigation, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { route, type TrackedOrder } from "@/lib/lovable/streetcart";
import { money, plural } from "./bits";

/** Demo time: one second on screen is one minute of the order. */
const MINUTE_MS = 1000;

/**
 * Follows one rider across the lane. It ticks by itself, so the rest of the page doesn't re-render.
 * The two demo buttons show what the app does when a kitchen runs late or a shop cancels.
 */
export function OrderTracker({ order, banked, onDelay, onCancel, onVault }: { order: TrackedOrder; banked: number; onDelay: (shopId: string) => void; onCancel: (shopId: string) => void; onVault: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const tick = () => setElapsed(Math.floor((Date.now() - order.placedAt) / MINUTE_MS));
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, MINUTE_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [order.placedAt]);

  const plan = route(order);
  const done = plan.stops.length > 0 && elapsed >= plan.eta;
  const nothingLeft = plan.stops.length === 0;
  const waiting = plan.stops.filter((stop) => elapsed < plan.pickAt[stop.id]!);
  const refunded = order.refunded.upi + order.refunded.wallet;

  return (
    <div className="ck-track">
      <div className="ck-track-head">
        <span className={`ck-track-icon ${nothingLeft ? "is-off" : ""}`}>{nothingLeft ? <Ban size={26} aria-hidden /> : done ? <CheckCircle2 size={28} aria-hidden /> : <Navigation size={24} aria-hidden />}</span>
        <div>
          <h3 className="ck-h3">{nothingLeft ? "Order cancelled" : done ? "Delivered" : `Arriving in about ${Math.max(1, plan.eta - elapsed)} min`}</h3>
          <p className="ck-muted">{order.id} · {order.streetCart ? `one rider, ${plural(plan.stops.length, "shop")}` : "direct delivery"}</p>
        </div>
      </div>

      <ol className="ck-track-stops">
        {plan.stops.map((stop, index) => {
          const ready = stop.prep + stop.delay;
          const picked = elapsed >= plan.pickAt[stop.id]!;
          const status = picked ? "Picked up" : elapsed >= ready ? "Ready, rider on the way" : `Preparing, ready in ${ready - elapsed} min`;
          return (
            <li key={stop.id} className={picked ? "is-done" : ""}>
              <b className="tnum">{picked ? <Check size={16} aria-hidden /> : index + 1}</b>
              <span><strong>{stop.name}</strong><small>{status}{stop.delay ? ` · running ${stop.delay} min late` : ""}</small></span>
            </li>
          );
        })}
        {order.stops.filter((stop) => stop.cancelled).map((stop) => (
          <li key={stop.id} className="is-cancelled"><b><Ban size={16} aria-hidden /></b><span><strong>{stop.name}</strong><small>Cancelled · refunded {money(stop.subtotal)}</small></span></li>
        ))}
        {!nothingLeft && <li className={done ? "is-done" : ""}><b>{done ? <Check size={16} aria-hidden /> : <Clock3 size={16} aria-hidden />}</b><span><strong>Your door</strong><small>{done ? "Delivered" : `About ${plan.eta} min after you ordered`}</small></span></li>}
      </ol>

      {order.notes.length > 0 && <ul className="ck-track-notes">{order.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
      {refunded > 0 && <p className="ck-track-refund tnum">Refunded so far: {money(refunded)}{order.refunded.wallet ? ` (${money(order.refunded.wallet)} to your Mess Wallet)` : ""}</p>}
      {banked > 0 && <button type="button" className="ck-link ck-link-sm" onClick={onVault}>{plural(banked, "dish", "dishes")} banked in your Vault for 14 days</button>}

      {!done && waiting.length > 0 && (
        <div className="ck-track-demo">
          <p className="ck-label">Try what happens when…</p>
          <div className="ck-actions">
            <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => onDelay(waiting[0]!.id)}><Timer size={16} aria-hidden /> {waiting[0]!.name} runs late</button>
            <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={() => onCancel(waiting[waiting.length - 1]!.id)}><ChefHat size={16} aria-hidden /> {waiting[waiting.length - 1]!.name} cancels</button>
          </div>
        </div>
      )}
    </div>
  );
}
