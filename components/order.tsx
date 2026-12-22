"use client";
import { ArrowRight, Check, Vault } from "lucide-react";
import { useEffect, useState } from "react";
import { metres } from "@/lib/geo";
import { along } from "@/lib/plan";
import { finishOrder, setView, useApp, type Order } from "@/lib/store";
import type { LatLng } from "@/lib/types";
import { StreetMap, type Pin } from "./map";
import { useRoute } from "./street";
import { Button, Row, rs } from "./ui";

const nearestShare = (path: LatLng[], p: LatLng) => {
  const legs = path.slice(1).map((x, i) => metres(path[i], x)), all = legs.reduce((a, b) => a + b, 0) || 1;
  let best = 0, gap = Infinity, run = 0;
  path.forEach((x, i) => { if (i) run += legs[i - 1]; const m = metres(x, p); if (m < gap) { gap = m; best = run / all; } });
  return best;
};

/** Moves the rider smoothly to where the order has got to. */
function useRider(path: LatLng[], goal: number) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let frame = 0;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = () => { setT((now) => { const d = goal - now; return calm || Math.abs(d) < 0.002 ? goal : now + d * 0.035; }); frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    // Browsers pause animation in hidden tabs, so the last step always lands on the goal.
    const stop = setTimeout(() => { cancelAnimationFrame(frame); setT(goal); }, 3100);
    return () => { cancelAnimationFrame(frame); clearTimeout(stop); };
  }, [goal]);
  return path.length > 1 ? along(path, t) : path[0];
}

export function OrderView() {
  const { order } = useApp();
  return order ? <Track key={order.id} order={order} /> : null;
}

function Track({ order }: { order: Order }) {
  const { stops, stage, place, groceries } = order;
  const names = [...stops.map((s) => s.name), ...(groceries ? ["the grocery store"] : [])];
  const done = stage > names.length;
  const oneRider = order.riders - (groceries ? 1 : 0) === 1;
  const points = stops.length ? [...stops.map((s) => s.at ?? place.at), place.at] : [];
  const path = useRoute(points);
  const goal = !points.length ? 0 : done ? 1 : stage === 0 ? 0 : nearestShare(path, points[Math.min(stage, stops.length) - 1]) + (stage >= names.length ? 0.5 * (1 - nearestShare(path, points[stops.length - 1])) : 0);
  const rider = useRider(path, goal);
  const pins: Pin[] = [...stops.flatMap((s, i): Pin[] => (s.at ? [{ at: s.at, n: i + 1, label: s.name }] : [])), { at: place.at, kind: "home", label: "You" }];
  const title = done ? "It’s at your door" : stage === 0 ? "Order confirmed" : stage < names.length ? `Picked up from ${names[stage - 1]}` : "On the way to you";
  const steps = [...names.map((n) => `Collected from ${n}`), `Delivered to ${place.name}`];
  return (
    <main className="page grid items-start gap-x-10 gap-y-6 pt-6 pb-16 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:pt-10">
      <div className="card p-5 sm:p-7">
        <div aria-live="polite"><h1 className="text-[clamp(34px,4.6vw,54px)] leading-[0.96]">{title}</h1><p className="mt-3 text-[18px] font-medium text-soot">{done ? "Test delivery finished." : order.riders === 1 ? "One rider has the whole order." : `${order.riders} riders are on it, each coming straight to you.`}</p></div>
        <ol className="mt-7">
          {steps.map((s, i) => { const ok = stage > i; return (
            <li key={s} className="relative flex items-center gap-3 pb-6 last:pb-0">
              {i < steps.length - 1 && <span className={`absolute top-7 left-[13px] h-[calc(100%-28px)] w-0.5 ${stage > i + 1 ? "bg-flame" : "bg-line"}`} aria-hidden />}
              <span className={`grid size-7 flex-none place-items-center rounded-full ${ok ? "fire" : "border-2 border-line"}`}>{ok && <Check size={17} strokeWidth={3} aria-label="Done" />}</span>
              <span className={ok ? "font-extrabold" : "font-semibold text-soot"}>{s}</span>
            </li>
          ); })}
        </ol>
        <dl className="mt-8 grid gap-1.5 border-t border-line pt-4"><Row label="Test order">{order.id}</Row><Row label={order.lines.map((l) => (l.qty > 1 ? `${l.qty} ${l.name}` : l.name)).join(", ")}>~{rs(order.total)}</Row></dl>
        {order.banked > 0 && <button type="button" onClick={() => setView("vault")} className="press mt-5 flex w-full items-center gap-3 rounded-[22px] bg-lime p-4 text-left"><Vault size={22} className="flex-none" aria-hidden /><span className="min-w-0 flex-1"><span className="block font-extrabold">{order.banked} banked in your Vault</span><span className="text-[14px] font-semibold text-soot">Redeem it in the next 14 days, or send it to a friend</span></span><ArrowRight size={18} aria-hidden /></button>}
        <p className="mt-3 text-[14px] font-medium text-soot">Sped up for the prototype. No shop was contacted and nothing was charged.</p>
        <Button kind={done ? "primary" : "quiet"} className="mt-5" onClick={finishOrder}>Start another order</Button>
      </div>
      {points.length > 0 && <StreetMap pins={pins} path={oneRider ? path : undefined} rider={oneRider ? rider : undefined} label={oneRider ? "Where the rider is" : "Where your order comes from"} className="h-[380px] overflow-hidden rounded-[28px] shadow-card lg:sticky lg:top-24 lg:h-[600px]" />}
    </main>
  );
}
