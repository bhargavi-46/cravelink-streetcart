"use client";
import { ChevronDown, Store, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getDish } from "@/data/dishes";
import { far, toDoor } from "@/lib/geo";
import { SINGLE_FEE, billFor, groupLines, laneFee, planRoute } from "@/lib/plan";
import { addLane, addWish, laneLines, pickShop, removeWish, renameWish, retryPlace, useApp } from "@/lib/store";
import type { LatLng } from "@/lib/types";
import { DishSearch } from "./dish-search";
import { StreetMap, streetRoute, type Pin } from "./map";
import { Badge, Button, Plate, Row, Stat, rs } from "./ui";

/** Loads the street path for a set of points. Shows straight lines until it arrives. */
export function useRoute(points: LatLng[]) {
  const key = JSON.stringify(points);
  const [got, setGot] = useState<{ key: string; path: LatLng[] } | null>(null);
  useEffect(() => {
    let dead = false;
    const p = JSON.parse(key) as LatLng[];
    if (p.length > 1) void streetRoute(p).then((path) => { if (!dead) setGot({ key, path }); });
    return () => { dead = true; };
  }, [key]);
  return got?.key === key ? got.path : points;
}

export function Street() {
  const { wishes, lane, streetBusy, place, placeError } = useApp();
  const lines = useMemo(() => (lane ? laneLines(lane) : []), [lane]);
  const plan = useMemo(() => (place && lines.length ? planRoute(place, groupLines(lines)) : null), [place, lines]);
  const bill = billFor(lines);
  const stops = plan?.stops ?? [];
  const points = place && stops.length ? [...stops.map((s) => s.shop.at!), place.at] : [];
  const path = useRoute(points);
  const pins: Pin[] = place ? [...stops.map((s, i): Pin => ({ at: s.shop.at!, n: i + 1, label: s.shop.name })), { at: place.at, kind: "home", label: "You" }] : [];
  const nShops = stops.length;
  return (
    <main className="page pt-6 pb-16 lg:pt-10">
      <h1 className="max-w-[18ch] text-[clamp(38px,5.6vw,68px)] leading-[0.95] tracking-[-0.035em]">Everyone’s order, <span className="text-flame">one rider</span></h1>
      <p className="mt-4 max-w-[58ch] text-[18px] text-soot">Add what each person wants. We pick the shop best known for each dish, as long as they’re close enough for one rider to cover them all. Tap a shop to swap it.</p>
      <div className="mt-8 grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        <section aria-label="Who wants what" className="grid gap-3">
          {wishes.map((w) => { const m = lane?.picks.find((p) => p.wish.id === w.id)?.match; const opts = lane?.options[w.dish] ?? []; return (
            <div key={w.id} className="card p-4">
              <div className="flex items-center gap-3">
                <Plate id={w.dish} className="size-16 flex-none" sizes="64px" />
                <div className="min-w-0 flex-1">
                  <input value={w.who} maxLength={18} onChange={(e) => renameWish(w.id, e.target.value)} aria-label={`Who wants ${getDish(w.dish).name}`} className="w-full rounded-md bg-transparent text-[15px] font-bold text-soot hover:bg-tray focus:bg-tray focus:outline-none" />
                  <p className="truncate text-[19px] leading-tight font-extrabold">{getDish(w.dish).name}</p>
                </div>
                <button type="button" onClick={() => removeWish(w.id)} aria-label={`Remove ${getDish(w.dish).name}`} className="press grid size-10 flex-none place-items-center rounded-full bg-tray hover:bg-line"><X size={18} /></button>
              </div>
              {streetBusy ? <div className="mt-3 h-12 animate-pulse rounded-2xl bg-tray" /> : m && (
                <label className="mt-3 flex items-center gap-2 rounded-2xl bg-tray px-3 py-1.5">
                  <Store size={17} className="flex-none text-soot" aria-hidden />
                  <span className="sr-only">Shop for {getDish(w.dish).name}</span>
                  <select value={m.shop.id} onChange={(e) => { const o = opts.find((x) => x.shop.id === e.target.value); if (o) pickShop(w.dish, o); }} className="min-h-10 w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent font-bold focus:outline-none">
                    {opts.map((o) => <option key={o.shop.id} value={o.shop.id}>{o.shop.name} · {far(toDoor(place!, o.shop))} · {o.fit === "sure" ? "known for it" : o.guess ? "may have it" : "likely"}</option>)}
                  </select>
                  <span className="tnum flex-none font-extrabold">~{rs(m.item.price)}</span>
                  <ChevronDown size={16} className="flex-none text-soot" aria-hidden />
                </label>
              )}
              {m && !streetBusy && <p className="mt-1.5 px-1 text-[13px] font-bold">{m.fit === "sure" ? <span className="text-leaf">Known for {getDish(w.dish).name.toLowerCase()}</span> : <span className="text-soot">{opts.length} {opts.length === 1 ? "shop" : "shops"} nearby may have it. Tap to choose</span>}</p>}
            </div>
          ); })}
          {wishes.length < 5 ? <DishSearch label="Add a dish" placeholder={wishes.length ? "Add another person’s dish" : "What does the first person want?"} onPick={addWish} /> : <p className="text-soot">Five dishes is the most one rider can carry.</p>}
        </section>

        <section aria-label="The trip" aria-live="polite" className="card min-w-0 p-4 sm:p-6">
          {placeError ? <div className="rounded-[22px] bg-chilli-wash p-5"><p className="font-bold text-chilli">{placeError}</p><Button kind="dark" className="mt-3" onClick={retryPlace}>Try again</Button></div>
            : streetBusy || (!lane && wishes.length > 0 && !place?.shops.length) ? <div className="h-[420px] animate-pulse rounded-[22px] bg-tray" />
            : !wishes.length ? <p className="rounded-[22px] bg-tray p-6 text-[19px]">Add a dish and the trip appears here.</p>
            : !lane || !plan || !place ? <p className="rounded-[22px] bg-tray p-6 text-[19px]">The open map lists too few places near {place?.name} to plan a trip. Try a busier area.</p>
            : (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="max-w-[26ch] text-[clamp(24px,3vw,32px)]">{nShops === 1 ? `All from ${stops[0].shop.name}` : lane.fits ? `${nShops} shops, ${far(lane.spanM)} apart` : `These shops are ${far(lane.spanM)} apart, too far for one rider`}</h2>
                  {bill.saved > 0 && <Badge tint="mint">Saves {rs(bill.saved)}</Badge>}
                </div>
                {nShops === 1 && wishes.length > 1 && <p className="mt-2 font-semibold text-soot">One shop has everything, so no extra stops. Swap a shop on the left to see a multi-shop trip.</p>}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Stat tint="peach" label="Stops" value={nShops} />
                  <Stat tint="butter" label="At your door" value={Math.round(plan.dropAt)} unit="min" />
                  <Stat tint="rose" label="Estimated total" value={`~${rs(bill.total)}`} />
                </div>
                <StreetMap pins={pins} path={path} label="Route between the shops and you" className="mt-4 h-[300px] overflow-hidden rounded-[22px] sm:h-[360px]" />
                <ol className="mt-5 grid gap-4">
                  {stops.map((s, i) => { const all = plan.dropAt; return (
                    <li key={s.shop.id} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-3">
                      <span className="fire grid size-8 place-items-center rounded-full text-[15px] leading-none font-extrabold">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="flex items-baseline justify-between gap-3"><span className="truncate text-[18px] font-extrabold">{s.shop.name}</span><span className="tnum flex-none font-semibold text-soot">{i ? `${far(s.fromPrevM)} on` : `${far(toDoor(place, s.shop))} from you`}</span></p>
                        <p className="font-medium text-soot">{s.names.join(", ")}: {s.startAt < 0.5 ? "starts cooking now" : `starts in ${Math.round(s.startAt)} min`}, {s.temp === "cold" ? "stays cold" : "in the bag"} for {Math.max(1, Math.round(s.bagMin))} min</p>
                        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-tray" aria-hidden><span style={{ width: `${(s.startAt / all) * 100}%` }} /><span className="bg-ink" style={{ width: `${(s.prep / all) * 100}%` }} /><span className={s.temp === "cold" ? "bg-[#4aa8d8]" : "bg-flame"} style={{ width: `${(s.bagMin / all) * 100}%` }} /></div>
                      </div>
                    </li>
                  ); })}
                </ol>
                <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[14px] font-semibold text-soot"><Key c="bg-ink">Cooking</Key><Key c="bg-flame">Hot, in the bag</Key>{stops.some((s) => s.temp === "cold") && <Key c="bg-[#4aa8d8]">Cold, in the bag</Key>}</p>
                <dl className="mt-6 grid gap-2 border-t border-line pt-5">
                  <Row label="Food">~{rs(bill.foodItems)}</Row>
                  {nShops > 1 && <Row label={`${nShops} separate deliveries`}><span className={bill.isLane ? "text-soot line-through" : ""}>{rs(SINGLE_FEE * nShops)}</span></Row>}
                  {bill.isLane && <Row label="One StreetCart trip">{rs(laneFee(nShops))}</Row>}
                  {nShops === 1 && <Row label="Delivery and platform fee">{rs(SINGLE_FEE)}</Row>}
                  <Row strong label="Estimated total">~{rs(bill.total)}</Row>
                </dl>
                <Button className="mt-5 min-h-13! w-full text-[18px] sm:w-auto sm:px-8" onClick={addLane}>Put it all in one cart</Button>
              </>
            )}
        </section>
      </div>
    </main>
  );
}
const Key = ({ c, children }: { c: string; children: string }) => <span className="inline-flex items-center gap-2"><span className={`size-3 rounded-sm ${c}`} aria-hidden />{children}</span>;
