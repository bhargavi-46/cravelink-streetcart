"use client";
import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getDish } from "@/data/dishes";
import { far, toDoor } from "@/lib/geo";
import { SINGLE_FEE, billFor, groupLines, laneFee, planRoute } from "@/lib/plan";
import { addLane, addWish, laneLines, removeWish, renameWish, retryPlace, useApp } from "@/lib/store";
import type { LatLng } from "@/lib/types";
import { DishSearch } from "./dish-search";
import { StreetMap, streetRoute, type Pin } from "./map";
import { Button, DishPhoto, Row, rs } from "./ui";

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
    <main className="page pt-8 pb-20 lg:pt-12">
      <h1 className="max-w-[16ch] text-[clamp(38px,6vw,72px)] leading-[0.92]">Everyone’s order, one rider</h1>
      <p className="mt-4 max-w-[56ch] text-[19px] text-soot">Add what each person wants. We look for shops close enough for one rider to cover them all.</p>
      <div className="mt-9 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
        <section aria-label="Who wants what">
          <ul className="divide-y divide-line border-y border-line empty:hidden">
            {wishes.map((w) => { const m = lane?.picks.find((p) => p.wish.id === w.id)?.match; return (
              <li key={w.id} className="flex items-center gap-4 py-4">
                <DishPhoto id={w.dish} className="size-20 flex-none rounded-xl" sizes="80px" />
                <div className="min-w-0 flex-1">
                  <input value={w.who} maxLength={18} onChange={(e) => renameWish(w.id, e.target.value)} aria-label={`Who wants ${getDish(w.dish).name}`} className="w-full rounded border-b border-transparent bg-transparent text-soot hover:border-line focus:border-ink focus:outline-none" />
                  <p className="truncate text-[20px] leading-tight font-semibold">{getDish(w.dish).name}</p>
                  <p className="tnum truncate text-[15px] text-soot">{streetBusy ? "Looking…" : m ? `${m.shop.name}, ~${rs(m.item.price)}` : ""}</p>
                </div>
                <button type="button" onClick={() => removeWish(w.id)} aria-label={`Remove ${getDish(w.dish).name}`} className="press grid size-11 flex-none place-items-center rounded-full hover:bg-tray"><X size={20} /></button>
              </li>
            ); })}
          </ul>
          {wishes.length < 5 ? <div className="mt-4"><DishSearch label="Add a dish" placeholder={wishes.length ? "Add another person’s dish" : "What does the first person want?"} onPick={addWish} /></div> : <p className="mt-4 text-soot">Five dishes is the most one rider can carry.</p>}
        </section>

        <section aria-label="The trip" aria-live="polite" className="min-w-0">
          {placeError ? <div className="rounded-2xl bg-chilli-wash p-5"><p className="font-semibold text-chilli">{placeError}</p><Button kind="dark" className="mt-3" onClick={retryPlace}>Try again</Button></div>
            : streetBusy || (!lane && wishes.length > 0 && !place?.shops.length) ? <div className="h-[420px] animate-pulse rounded-2xl bg-tray" />
            : !wishes.length ? <p className="rounded-2xl bg-tray p-6 text-[19px]">Add a dish and the trip appears here.</p>
            : !lane || !plan || !place ? <p className="rounded-2xl bg-tray p-6 text-[19px]">The open map lists too few places near {place?.name} to plan a trip. Try a busier area.</p>
            : (
              <>
                <h2 className="max-w-[26ch] text-[clamp(26px,3.4vw,36px)]">{nShops === 1 ? `All from ${stops[0].shop.name}` : lane.fits ? `${nShops} shops, ${far(lane.spanM)} apart` : `The closest set is ${far(lane.spanM)} apart, too far for one rider`}</h2>
                <StreetMap pins={pins} path={path} label="Route between the shops and you" className="mt-5 h-[340px] sm:h-[400px]" />
                <ol className="mt-6 grid gap-5">
                  {stops.map((s, i) => { const all = plan.dropAt; return (
                    <li key={s.shop.id} className="grid grid-cols-[30px_minmax(0,1fr)] gap-x-3">
                      <span className="grid size-[30px] place-items-center rounded-full bg-ink text-[15px] leading-none font-bold text-white">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="flex items-baseline justify-between gap-3"><span className="truncate text-[19px] font-semibold">{s.shop.name}</span><span className="tnum flex-none text-soot">{i ? `${far(s.fromPrevM)} on` : `${far(toDoor(place, s.shop))} from you`}</span></p>
                        <p className="text-soot">{s.names.join(", ")}: {s.startAt < 0.5 ? "starts cooking now" : `starts in ${Math.round(s.startAt)} min`}, {s.temp === "cold" ? "stays cold" : "in the bag"} for {Math.max(1, Math.round(s.bagMin))} min</p>
                        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-tray" aria-hidden><span style={{ width: `${(s.startAt / all) * 100}%` }} /><span className="bg-ink" style={{ width: `${(s.prep / all) * 100}%` }} /><span className={s.temp === "cold" ? "bg-[#4aa8d8]" : "bg-flame"} style={{ width: `${(s.bagMin / all) * 100}%` }} /></div>
                      </div>
                    </li>
                  ); })}
                </ol>
                <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-soot"><Key c="bg-ink">Cooking</Key><Key c="bg-flame">Hot, in the bag</Key>{stops.some((s) => s.temp === "cold") && <Key c="bg-[#4aa8d8]">Cold, in the bag</Key>}<span className="tnum">At your door in about {Math.round(plan.dropAt)} min</span></p>
                <dl className="mt-7 grid gap-2 border-t border-line pt-5">
                  <Row label="Food">~{rs(bill.foodItems)}</Row>
                  {nShops > 1 && <Row label={`${nShops} separate deliveries`}><span className={bill.isLane ? "text-soot line-through" : ""}>{rs(SINGLE_FEE * nShops)}</span></Row>}
                  {bill.isLane && <Row label="One StreetCart trip">{rs(laneFee(nShops))}</Row>}
                  {nShops === 1 && <Row label="Delivery and platform fee">{rs(SINGLE_FEE)}</Row>}
                  <Row strong label="Estimated total">~{rs(bill.total)}</Row>
                </dl>
                {bill.saved > 0 && <p className="mt-2 font-semibold text-leaf">Saves {rs(bill.saved)} in fees</p>}
                <Button className="mt-5 min-h-13! px-7 text-[19px]" onClick={addLane}>Put it all in one cart</Button>
              </>
            )}
        </section>
      </div>
    </main>
  );
}
const Key = ({ c, children }: { c: string; children: string }) => <span className="inline-flex items-center gap-2"><span className={`size-3 rounded-sm ${c}`} aria-hidden />{children}</span>;
