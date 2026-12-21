"use client";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HANDOVER_MIN, LANE_LIMIT_M, LANE_M_PER_MIN, ROAD_M_PER_MIN, SINGLE_FEE, laneFee, type RoutePlan } from "@/lib/plan";
import { campusOf, clearTrace, setColdFirst, setTab, useApp } from "@/lib/store";
import type { TraceEntry } from "@/lib/types";
import { LaneMap } from "./lane-map";
import { streetPlan } from "./street";
import { Row, Rs, rs } from "./ui";

export function Inspector() {
  const s = useApp();
  if (!s.inspector) return null;
  const tabs = [{ id: "trace" as const, label: "MCP calls" }, { id: "lane" as const, label: "Lane and prep" }];
  return (
    <aside className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface max-lg:h-[640px] lg:h-full lg:w-[440px] lg:flex-none" aria-label="Inspector">
      <div role="tablist" aria-label="Inspector" className="flex flex-none gap-5 border-b border-line px-5">
        {tabs.map((t) => (
          <button key={t.id} id={`insp-${t.id}`} type="button" role="tab" aria-selected={s.tab === t.id} aria-controls="insp-panel" tabIndex={s.tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}
            onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const o = t.id === "trace" ? "lane" : "trace"; setTab(o); document.getElementById(`insp-${o}`)?.focus(); } }}
            className={`press -mb-px h-12 border-b-2 text-[14px] ${s.tab === t.id ? "border-ink font-semibold" : "border-transparent font-medium text-slate hover:text-ink"}`}>{t.label}</button>
        ))}
      </div>
      <div id="insp-panel" role="tabpanel" aria-labelledby={`insp-${s.tab}`} className="flex min-h-0 flex-1 flex-col">{s.tab === "trace" ? <Trace /> : <Lane />}</div>
    </aside>
  );
}

/* ---------- MCP calls ---------- */

const STATUS = {
  pending: { label: "Waiting", cls: "text-slate" },
  ok: { label: "200 OK", cls: "text-herb-ink" },
  gated: { label: "Not served", cls: "text-ink" },
  error: { label: "Failed", cls: "text-brick" },
};

function Trace() {
  const { trace, mode } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const n = trace.length;
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [n]);
  const calls = trace.filter((t) => t.server !== "layer");
  const start = trace[0]?.at ?? 0;
  return (
    <>
      <div className="flex flex-none items-center justify-between gap-3 px-5 py-3 text-[13px] text-slate">
        <p>{n ? <><span className="num text-[12px]">{calls.length}</span> MCP call{calls.length === 1 ? "" : "s"}, <span className="num text-[12px]">{n - calls.length}</span> of our own</> : mode === "live" ? "Live search, with sandbox carts" : "Sandbox data in Swiggy’s formats"}</p>
        {n > 0 && <button type="button" onClick={clearTrace} className="press -mr-2 h-8 rounded-lg px-2 font-medium hover:bg-well hover:text-ink">Clear</button>}
      </div>
      <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto border-t border-line">
        {!n && <p className="max-w-[36ch] p-5 text-slate">Share a craving in the phone. Every call to Swiggy’s Food and Instamart servers shows up here, with what was sent and what came back.</p>}
        <ol>{trace.map((t) => <Entry key={t.id} t={t} offset={t.at - start} />)}</ol>
      </div>
      <p className="flex-none border-t border-line px-5 py-3 text-[13px] leading-[18px] text-slate">{mode === "live" ? "Only searches go live. Carts and orders stay in the sandbox." : "Shops, prices and timings are made up. Tool names and fields follow Swiggy’s docs."}</p>
    </>
  );
}

function Entry({ t, offset }: { t: TraceEntry; offset: number }) {
  const [open, setOpen] = useState(false);
  const own = t.server === "layer";
  const st = STATUS[t.status];
  return (
    <li className="border-b border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`press grid w-full grid-cols-[16px_1fr_auto] items-start gap-x-2 px-4 py-2.5 text-left hover:bg-well ${own ? "bg-canvas" : ""}`}>
        <ChevronRight size={14} strokeWidth={2} className={`mt-[3px] text-slate transition-transform ${open ? "rotate-90" : ""}`} />
        <span className="min-w-0">
          <span className="num block truncate text-[12.5px] leading-5 font-medium">{own ? <span className="font-normal text-slate">our layer / </span> : <span className="font-normal text-slate">/{t.server} </span>}{t.tool}</span>
          <span className="block font-sans text-[13px] leading-[18px] font-normal text-slate">{t.purpose}{t.source === "live" ? ", live" : ""}</span>
        </span>
        <span className="num text-right text-[12px] leading-5 font-normal"><span className={`block ${own ? "text-slate" : st.cls}`}>{own ? "On device" : st.label}</span><span className="block text-slate">{t.ms !== undefined ? `${t.ms} ms` : own ? `+${(offset / 1000).toFixed(1)} s` : "…"}</span></span>
      </button>
      {open && (
        <div className="space-y-3 bg-canvas px-5 pt-1 pb-4">
          {!own && <p className="num text-[12px] break-all text-slate">POST https://mcp.swiggy.com/{t.server}</p>}
          <Json title={own ? "Input" : "Sent"} value={t.request} />
          {t.response !== undefined && <Json title={own ? "Result" : "Received"} value={t.response} />}
        </div>
      )}
    </li>
  );
}

function Json({ title, value }: { title: string; value: unknown }) {
  const text = JSON.stringify(value, null, 2);
  const parts = text.split(/("(?:\\.|[^"\\])*"(?:\s*:)?)/g);
  return (
    <div>
      <h3 className="mb-1 text-[13px] font-medium">{title}</h3>
      <pre tabIndex={0} aria-label={`${title} JSON`} className="num max-h-64 overflow-auto rounded-lg border border-line bg-surface p-3 text-[11.5px] leading-[17px]">
        {parts.map((p, i) => (p.startsWith('"') ? <span key={i} className={p.endsWith(":") ? "font-medium text-ink" : "text-[#8A4B12]"}>{p}</span> : <span key={i} className="text-slate">{p}</span>))}
      </pre>
    </div>
  );
}

/* ---------- Lane and prep ---------- */

function Lane() {
  const s = useApp();
  const campus = campusOf(s);
  const plan = streetPlan(s);
  if (!plan) return <p className="max-w-[36ch] p-5 text-slate">{s.streetBusy ? "Finding shops on the lane." : "Open StreetCart in the phone to see how the lane is picked and timed."}</p>;
  const { shown, best, coldFirst } = plan;
  return (
    <div className="relative min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
      <section>
        <h2 className="text-[16px] font-semibold">Farthest shops: <span className="num">{Math.round(shown.spanM)} m</span> apart, limit <span className="num">{LANE_LIMIT_M} m</span></h2>
        <div className="mt-3"><LaneMap campus={campus} plan={shown} label={`Route along ${campus.lane}`} /></div>
        <p className="mt-2 text-[13px] text-slate">Extra riding between shops: <span className="num text-[12px] text-ink">+{shown.detourMin.toFixed(1)} min</span>. Swiggy’s MCP doesn’t share shop locations, so this step would run inside Swiggy.</p>
      </section>

      {shown.stops.length > 1 && (
        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold">When each kitchen starts</h2>
            {coldFirst && (
              <div role="group" aria-label="Pickup order" className="flex rounded-[10px] bg-well p-0.5 text-[13px]">
                {[false, true].map((c) => <button key={String(c)} type="button" aria-pressed={s.coldFirst === c} onClick={() => setColdFirst(c)} className={`press h-8 rounded-lg px-2.5 font-medium ${s.coldFirst === c ? "bg-surface shadow-[0_1px_2px_rgba(26,24,22,.12)]" : "text-slate hover:text-ink"}`}>{c ? "Cold first" : "Cold last"}</button>)}
              </div>
            )}
          </div>
          <PrepBars plan={shown} />
          {coldFirst && <ColdNote best={best} other={coldFirst} showing={s.coldFirst} />}
        </section>
      )}

      {shown.stops.length > 1 && <Money items={s.picks!.map((p) => ({ shop: p.match.shop.id, price: p.match.item.price }))} plan={best} />}
      <p className="border-t border-line pt-4 text-[13px] leading-[18px] text-slate">Timing assumes <span className="num text-[12px]">{LANE_M_PER_MIN} m/min</span> in the lane, <span className="num text-[12px]">{HANDOVER_MIN} min</span> per counter and <span className="num text-[12px]">{ROAD_M_PER_MIN} m/min</span> to the hostel. Replace these with times you measure.</p>
    </div>
  );
}

function PrepBars({ plan }: { plan: RoutePlan }) {
  const end = Math.ceil(plan.dropAt / 5) * 5;
  const pc = (m: number) => `${(m / end) * 100}%`;
  const ticks = Array.from({ length: end / 5 + 1 }, (_, i) => i * 5);
  return (
    <div className="mt-3">
      <ul className="space-y-3">
        {plan.stops.map((x) => (
          <li key={x.shop.id}>
            <p className="flex justify-between text-[13px]"><span className="font-medium">{x.shop.name}</span><span className="num text-[12px] text-slate">{x.bagMin.toFixed(1)} min in bag</span></p>
            <div className="relative mt-1 h-4 rounded bg-well">
              <span className="absolute inset-y-0 rounded-l bg-ink transition-[left,width] duration-300" style={{ left: pc(x.startAt), width: pc(x.prep) }} />
              <span className={`absolute inset-y-0 rounded-r transition-[left,width] duration-300 ${x.temp === "cold" ? "bg-flame" : "bg-[#C9BFB1]"}`} style={{ left: pc(x.pickupAt), width: pc(x.bagMin) }} />
            </div>
          </li>
        ))}
      </ul>
      <div className="num relative mt-1 h-4 text-[11px] text-slate" aria-hidden="true">{ticks.map((t, i) => <span key={t} className={`absolute ${i === 0 ? "" : i === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: pc(t) }}>{t}</span>)}</div>
      <ul className="mt-2 flex gap-4 text-[13px] text-slate">
        {[["bg-ink", "Cooking"], ["bg-[#C9BFB1]", "Hot, in the bag"], ["bg-flame", "Cold, in the bag"]].map(([c, l]) => <li key={l} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-[3px] ${c}`} />{l}</li>)}
      </ul>
    </div>
  );
}

function ColdNote({ best, other, showing }: { best: RoutePlan; other: RoutePlan; showing: boolean }) {
  const cold = (p: RoutePlan) => Math.max(...p.stops.filter((x) => x.temp === "cold").map((x) => x.bagMin));
  const later = best.dropAt - other.dropAt;
  return (
    <p className="mt-3">
      {showing ? <>Cold first leaves the cold item in the bag for <span className="num">{cold(other).toFixed(1)} min</span>.</> : <>Cold last keeps the cold item in the bag for <span className="num">{cold(best).toFixed(1)} min</span>, not <span className="num">{cold(other).toFixed(1)}</span>.</>}
      {later > 0.5 && <> The trade-off: the food reaches you <span className="num">{later.toFixed(1)} min</span> {showing ? "sooner" : "later"}.</>}
    </p>
  );
}

function Dial({ label, value, step, min, max, unit, onChange }: { label: string; value: number; step: number; min: number; max: number; unit: "₹" | "%"; onChange: (n: number) => void }) {
  return (
    <label className="block text-[13px]"><span className="flex justify-between"><span className="text-slate">{label}</span><span className="num text-[12px]">{unit === "₹" ? rs(value) : `${value}%`}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="mt-1 block w-full accent-ink" />
    </label>
  );
}

/** Fees plus commission minus rider cost. The two inputs are guesses, so they are sliders. */
function Money({ items, plan }: { items: { shop: string; price: number }[]; plan: RoutePlan }) {
  const [trip, setTrip] = useState(45);
  const [cut, setCut] = useState(18);
  const n = plan.stops.length;
  const food = items.reduce((a, b) => a + b.price, 0);
  const byShop = Object.values(items.reduce<Record<string, number>>((a, b) => ({ ...a, [b.shop]: (a[b.shop] ?? 0) + b.price }), {}));
  const extraMin = plan.stops.reduce((a, x) => a + x.rideMin, 0);
  const extra = extraMin * 2;
  const keep = (f: number, fees: number, riders: number, more = 0) => Math.round(fees + (f * cut) / 100 - riders * trip - more);
  const rows = [
    { label: "Room settles for one shop", v: keep(Math.max(...byShop), SINGLE_FEE, 1) },
    { label: "One StreetCart", v: keep(food, laneFee(n), 1, extra), on: true },
    { label: `${n} separate carts`, v: keep(food, SINGLE_FEE * n, n) },
  ];
  const signed = (v: number) => (v < 0 ? `−₹${-v}` : `₹${v}`);
  const gain = rows[1].v - rows[0].v;
  return (
    <section>
      <h2 className="text-[16px] font-semibold">What the student pays</h2>
      <table className="mt-2 w-full text-left">
        <thead className="text-[13px] text-slate"><tr><th className="py-1 font-normal"><span className="sr-only">Option</span></th><th className="text-right font-normal">Food</th><th className="text-right font-normal">Fees</th><th className="text-right font-normal">Total</th></tr></thead>
        <tbody className="num text-[13px] [&_td]:text-right">
          <tr className="border-t border-line"><th className="py-2 font-sans text-[14px] font-normal">{n} separate carts</th><td>{rs(food)}</td><td>{rs(SINGLE_FEE * n)}</td><td>{rs(food + SINGLE_FEE * n)}</td></tr>
          <tr className="border-t border-line"><th className="py-2 font-sans text-[14px] font-semibold">One StreetCart</th><td>{rs(food)}</td><td>{rs(laneFee(n))}</td><td className="font-semibold">{rs(food + laneFee(n))}</td></tr>
        </tbody>
      </table>
      <p className="text-right font-medium text-herb-ink">Saves <Rs n={SINGLE_FEE * n - laneFee(n)} /></p>

      <h2 className="mt-6 text-[16px] font-semibold">What Swiggy keeps per room</h2>
      <p className="mt-1 text-[13px] text-slate">Fees plus commission, minus the rider. These two inputs are guesses, not Swiggy data.</p>
      <div className="mt-3 grid grid-cols-2 gap-5">
        <Dial label="Rider cost per trip" unit="₹" value={trip} step={5} min={20} max={80} onChange={setTrip} />
        <Dial label="Commission" unit="%" value={cut} step={1} min={10} max={30} onChange={setCut} />
      </div>
      <dl className="mt-3 space-y-1.5">{rows.map((r) => <Row key={r.label} label={<span className={r.on ? "font-semibold text-ink" : ""}>{r.label}</span>}><span className={`num ${r.on ? "font-semibold" : ""}`}>{signed(r.v)}</span></Row>)}</dl>
      <p className="mt-2">{gain >= 0 ? "StreetCart keeps " : "At these inputs StreetCart keeps "}<Rs n={Math.abs(gain)} /> {gain >= 0 ? "more" : "less"} than a one-shop order.{rows[2].v > rows[1].v ? " Separate carts would keep more, but only if the room places all of them." : ""}</p>
      <p className="mt-1 text-[13px] text-slate">Includes <Rs n={Math.round(extra)} className="text-[12px]" /> for <span className="num text-[12px]">{extraMin.toFixed(1)}</span> extra rider minutes at <Rs n={2} className="text-[12px]" /> each.</p>
    </section>
  );
}
