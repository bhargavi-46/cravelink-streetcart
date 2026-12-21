"use client";
import { ChevronDown, Plus, X } from "lucide-react";
import { DISHES, DISH_IDS } from "@/data/dishes";
import { LANE_LIMIT_M, SINGLE_FEE, groupLines, laneFee, planRoute, type RoutePlan } from "@/lib/plan";
import { addStreet, addWish, buildStreet, campusOf, removeWish, setWish, useApp, type State } from "@/lib/store";
import type { DishId } from "@/lib/types";
import { DishArt } from "./dish-art";
import { LaneMap } from "./lane-map";
import { Button, PoweredBy, Row, Rs } from "./ui";

/** Route for the current picks, in whichever order the presenter is looking at. */
export function streetPlan(s: State): { shown: RoutePlan; best: RoutePlan; coldFirst: RoutePlan | null } | null {
  if (!s.picks) return null;
  const r = planRoute(campusOf(s), groupLines(s.picks.map(({ match: m }) => ({ shop: m.shop, name: m.item.name, prepMin: m.item.prepMin, temp: m.item.temp }))));
  return r && { ...r, shown: s.coldFirst && r.coldFirst ? r.coldFirst : r.best };
}

const COUNT = ["", "One", "Two", "Three"];

export function Street() {
  const s = useApp();
  const campus = campusOf(s);
  const plan = streetPlan(s);
  const items = s.picks?.reduce((n, p) => n + p.match.item.price, 0) ?? 0;
  const shops = plan?.best.stops.length ?? 0;
  const separate = shops * SINGLE_FEE;
  const people = new Set(s.wishes.map((w) => w.who)).size;

  return (
    <div className="px-5 pt-4 pb-8">
      <h1 className="text-[24px] leading-[30px] font-semibold tracking-[-0.01em]">{COUNT[s.wishes.length]} craving{s.wishes.length > 1 ? "s" : ""}, one rider</h1>
      <p className="mt-1 text-slate">{people > 1 ? "Everyone picks." : "Pick what you want."} We find open shops within {LANE_LIMIT_M} m of each other.</p>

      <ul className="mt-4">
        {s.wishes.map((w) => {
          const m = s.picks?.find((p) => p.wish.id === w.id)?.match;
          return (
            <li key={w.id} className="flex items-center gap-3 border-t border-line py-2 first:border-t-0">
              <DishArt dish={w.dish} className="size-11 flex-none" />
              <div className="min-w-0 flex-1">
                <label htmlFor={`wish-${w.id}`} className="block text-[13px] leading-4 text-slate">{w.who}</label>
                <span className="relative inline-flex max-w-full items-center">
                  <select id={`wish-${w.id}`} value={w.dish} onChange={(e) => setWish(w.id, e.target.value as DishId)} className="h-7 max-w-full appearance-none truncate rounded bg-transparent pr-5 text-[15px] font-medium">
                    {DISH_IDS.map((d) => <option key={d} value={d}>{DISHES[d].name}</option>)}
                  </select>
                  <ChevronDown size={16} strokeWidth={1.75} className="pointer-events-none absolute right-0 text-slate" />
                </span>
              </div>
              {m && !s.streetBusy ? <Rs n={m.item.price} className="text-[13px]" /> : <span className="h-3 w-9 rounded bg-well" />}
              {s.wishes.length > 1 && (
                <button type="button" onClick={() => removeWish(w.id)} aria-label={`Remove ${DISHES[w.dish].name}`} className="press -mr-2 grid size-9 place-items-center rounded-lg text-slate hover:bg-well hover:text-ink"><X size={16} strokeWidth={1.75} /></button>
              )}
            </li>
          );
        })}
      </ul>
      {s.wishes.length < 3 && (
        <button type="button" onClick={addWish} className="press mt-1 -ml-2 inline-flex h-10 items-center gap-1.5 rounded-xl px-2 font-medium hover:bg-well"><Plus size={16} strokeWidth={2} /> Add a craving</button>
      )}

      <div id="lane" className="scroll-mt-3 pt-4" aria-live="polite">
        {s.streetBusy && !plan && <div className="h-[163px] rounded-xl bg-well" role="status" aria-label="Finding shops on the lane" />}
        {!s.streetBusy && !plan && (
          <div className="rounded-xl bg-well p-4">
            <p>No single lane has all of these open right now. Change one craving, or try again.</p>
            <Button kind="quiet" className="mt-3" onClick={() => void buildStreet()}>Try again</Button>
          </div>
        )}
        {plan && (
          <div className={`transition-opacity ${s.streetBusy ? "opacity-50" : ""}`}>
            <LaneMap campus={campus} plan={plan.shown} label={`Map of ${campus.lane}. The rider visits ${plan.shown.stops.map((x) => x.shop.name).join(", then ")}.`} />
            <StopList plan={plan.shown} coldLast={plan.shown === plan.best} />
            <p className="mt-3">At the {campus.hostel.toLowerCase()} in about <span className="num">{Math.round(plan.shown.dropAt)} min</span>.</p>
            {s.tooFar.length > 0 && (
              <p className="mt-1 text-[13px] text-slate">{s.tooFar[0].shop.name} is open too, but it’s <span className="num text-[12px]">{(s.tooFar[0].metres / 1000).toFixed(1)} km</span> away, so we left it out.</p>
            )}

            <dl className="mt-5 space-y-1.5 border-t border-line pt-4">
              <Row label="Food"><Rs n={items} /></Row>
              {shops > 1 && <Row label={`Fees on ${shops} separate carts`}><s className="text-slate"><Rs n={separate} /></s></Row>}
              <Row label={shops > 1 ? "One StreetCart fee" : "Delivery and platform fee"}><Rs n={laneFee(shops)} /></Row>
              <Row strong label="You pay"><Rs n={items + laneFee(shops)} /></Row>
            </dl>
            {shops > 1 && <p className="mt-1 text-right font-medium text-herb-ink">You save <Rs n={separate - laneFee(shops)} /></p>}
            <Button className="mt-4 w-full" disabled={s.streetBusy} onClick={addStreet}>{shops > 1 ? `Put ${shops} shops in one cart` : "Add to cart"}</Button>
            <div className="mt-4"><PoweredBy service="Swiggy" /></div>
          </div>
        )}
      </div>
    </div>
  );
}

function StopList({ plan, coldLast }: { plan: RoutePlan; coldLast: boolean }) {
  return (
    <ol className="mt-4">
      {plan.stops.map((x, i) => {
        const end = i === plan.stops.length - 1;
        const bag = Math.round(x.bagMin);
        return (
          <li key={x.shop.id} className="relative flex gap-3 pb-3 last:pb-0">
            {!end && <span className="absolute top-5 bottom-[-4px] left-[11px] w-[3px] rounded bg-flame" aria-hidden="true" />}
            <span className="num relative grid size-6 flex-none place-items-center rounded-full bg-flame text-[12px] font-semibold">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-head leading-6 font-semibold">{x.shop.name}</p>
              <p className="text-[13px] leading-[18px] text-slate">
                {i === 0
                  ? <>Ready at <span className="num text-[12px]">{Math.round(x.pickupAt)} min</span></>
                  : <><span className="num text-[12px]">{Math.round(x.fromPrevM)} m</span> on, <span className="num text-[12px]">+{Math.round(x.rideMin)} min</span></>}
                {i > 0 && <>, <span className="num text-[12px]">{x.prep} min</span> to prepare</>}
              </p>
              {x.temp === "cold" && plan.stops.length > 1 && (
                <p className="text-[13px] leading-[18px]">{end && coldLast ? "Cold, so it’s picked up last. " : "Cold. "}In the bag for <span className="num text-[12px]">{bag} min</span></p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
