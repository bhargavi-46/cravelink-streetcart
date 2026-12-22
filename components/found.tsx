"use client";
import { ArrowRight, ArrowUpRight, Check, Plus, X } from "lucide-react";
import { useState } from "react";
import { getDish, type Ingredient } from "@/data/dishes";
import { HACKS } from "@/data/kettle";
import { far, toDoor } from "@/lib/geo";
import type { Craving } from "@/lib/parse";
import { soloEta } from "@/lib/plan";
import { instamartSearch, swiggySearch } from "@/lib/shops";
import { addCraving, addIngredients, addMatch, dropCraving, goHome, ingredientsOf, pickDish, retryPlace, setPath, setQty, setSetup, toStreet, useApp } from "@/lib/store";
import type { Match, Place } from "@/lib/types";
import { Composer } from "./composer";
import { DishSearch } from "./dish-search";
import { StreetMap, type Pin } from "./map";
import { hasOffer } from "@/lib/vault";
import { Badge, Button, DishPhoto, Plate, Segments, Stat, Stepper, VegMark, buttonClass, rs } from "./ui";

export function Found() {
  const s = useApp();
  const near = new Map(s.cravings.flatMap((c) => (s.options[c.dish] ?? []).slice(0, 5)).map((m) => [m.shop.id, m.shop]));
  const pins: Pin[] = s.place ? [...[...near.values()].flatMap((x): Pin[] => (x.at ? [{ at: x.at, label: x.name, kind: "small" }] : [])), { at: s.place.at, kind: "home" }] : [];
  return (
    <main className="page grid items-start gap-x-10 gap-y-6 pt-4 pb-16 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:pt-8">
      <aside className="grid min-w-0 gap-5 lg:sticky lg:top-24">
        <Shared />
        {s.phase === "ready" && pins.length > 1 && <StreetMap pins={pins} label="Places that may have it" className="h-56 overflow-hidden rounded-[28px] shadow-card lg:h-72" />}
      </aside>
      <div className="min-w-0" aria-live="polite">
        {s.phase === "reading" && <Reading />}
        {s.phase === "ask" && <Ask />}
        {s.phase === "ready" && <Results />}
      </div>
    </main>
  );
}

function Shared() {
  const { share, phase } = useApp();
  if (!share) return null;
  return (
    <figure className="card p-3">
      {share.image && (
        <div className="relative overflow-hidden rounded-[20px] bg-tray">
          {/* Shared pictures come from anywhere at any size, so the image optimiser is skipped. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={share.image} alt={share.title || "What you shared"} className="max-h-[240px] w-full object-cover lg:max-h-[340px]" onError={(e) => { e.currentTarget.parentElement!.style.display = "none"; }} />
          {phase === "reading" && <div className="scan absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-transparent to-white/70" />}
        </div>
      )}
      <figcaption className={share.image ? "mt-3 px-2 pb-1" : "px-2 py-1"}>
        <span className="text-[15px] font-semibold text-soot">{share.source}{share.author ? `, by ${share.author}` : ""}</span>
        {share.title && <span className="mt-0.5 line-clamp-3 block text-[18px] leading-snug font-extrabold break-words">{share.title}</span>}
        <span className="mt-2 flex flex-wrap gap-x-5">
          {share.href && <a href={share.href} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 font-bold text-flame-deep">Open the post <ArrowUpRight size={16} aria-hidden /></a>}
          <button type="button" onClick={goHome} className="min-h-10 font-bold text-soot hover:text-ink">Try something else</button>
        </span>
      </figcaption>
    </figure>
  );
}

function Reading() {
  const { reading } = useApp();
  return (
    <div>
      <h1 className="text-[clamp(30px,4vw,44px)]">{reading}…</h1>
      <div className="mt-7 grid gap-3" aria-hidden>{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-[28px] bg-paper/70" />)}</div>
    </div>
  );
}

const COMMON = ["momos", "chicken-biryani", "pav-bhaji", "hakka-noodles", "pizza", "burger", "masala-dosa", "chole-bhature", "paneer-butter-masala", "kathi-roll", "chocolate-shake", "brownie"];
function Ask() {
  const { note } = useApp();
  return (
    <div className="rise">
      <h1 className="max-w-[24ch] text-[clamp(30px,4vw,44px)]">{note}</h1>
      <div className="mt-6 max-w-xl"><DishSearch autoFocus label="Dish" placeholder="Start typing, any dish works" onPick={(id) => void pickDish(id)} /></div>
      <p className="mt-8 text-[18px] font-extrabold">Often shared</p>
      <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {COMMON.map((id) => <li key={id}><button type="button" onClick={() => void pickDish(id)} className="card group block w-full p-2 text-left transition-transform hover:-translate-y-0.5"><DishPhoto id={id} className="aspect-[4/3] rounded-2xl" sizes="200px" /><span className="mt-2 block px-1 pb-1 leading-tight font-bold">{getDish(id).name}</span></button></li>)}
      </ul>
    </div>
  );
}

function Results() {
  const s = useApp();
  const names = s.cravings.map((c) => getDish(c.dish).name);
  return (
    <div className="rise">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex flex-none -space-x-5">{s.cravings.slice(0, 3).map((c) => <Plate key={c.dish} id={c.dish} className="size-16 sm:size-20" sizes="80px" />)}</div>
          <h1 className="min-w-0 text-[clamp(30px,4.4vw,50px)] leading-[0.98]">{names.length > 1 ? `${[names[0], ...names.slice(1, -1).map((n) => n.toLowerCase())].join(", ")} and ${names.at(-1)!.toLowerCase()}` : names[0]}</h1>
        </div>
        <Segments label="Order or cook" value={s.path} onChange={setPath} options={[{ id: "order", label: "Order it" }, { id: "make", label: "Make it" }]} />
      </div>
      {s.placeError && <div className="mt-6 rounded-[24px] bg-chilli-wash p-5"><p className="font-semibold text-chilli">{s.placeError}</p><Button kind="dark" className="mt-3" onClick={retryPlace}>Try again</Button></div>}
      {s.path === "order" && s.cravings.length > 1 && (
        <div className="relative mt-6 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[28px] bg-[#1d130e] p-5 text-[#fff4ea] shadow-card sm:p-6">
          <div className="pointer-events-none absolute -top-20 -right-10 size-56 rounded-full bg-[#ff6a17]/45 blur-3xl" aria-hidden />
          <p className="relative max-w-[40ch] text-[19px] leading-snug font-extrabold">Want {s.cravings.length === 2 ? "both" : "all three"} on one trip? We’ll look for shops close together.</p>
          <Button className="relative" onClick={toStreet}>Plan the trip <ArrowRight size={18} aria-hidden /></Button>
        </div>
      )}
      <div className="mt-8 grid gap-12">
        {s.cravings.map((c) => (s.path === "order" ? <Shops key={c.dish} c={c} many={s.cravings.length > 1} /> : <Cook key={c.dish} c={c} many={s.cravings.length > 1} />))}
      </div>
      {s.cravings.length < 3 && <div className="mt-10 max-w-xl"><p className="mb-3 text-[19px] font-extrabold">Something to go with it?</p><DishSearch label="Add another dish" placeholder="Add another dish" onPick={addCraving} /></div>}
      <div className="mt-8 max-w-xl"><p className="mb-3 text-[19px] font-extrabold">Or look for something new</p><Composer compact /></div>
    </div>
  );
}

function DishHead({ c, many }: { c: Craving; many: boolean }) {
  const d = getDish(c.dish);
  if (!many && !c.notes.length) return null;
  return (
    <div className="mb-3 flex items-center gap-4">
      {many && <Plate id={c.dish} className="size-14 flex-none" sizes="56px" />}
      <div className="min-w-0 flex-1">{many && <h2 className="text-[26px]">{d.name}</h2>}{c.notes.length > 0 && <p className="font-semibold text-soot">Look for: {c.notes.join(", ").toLowerCase()}</p>}</div>
      {many && <button type="button" onClick={() => dropCraving(c.dish)} aria-label={`Remove ${d.name}`} className="press grid size-11 flex-none place-items-center rounded-full bg-paper shadow-card hover:bg-tray"><X size={20} /></button>}
    </div>
  );
}

function Shops({ c, many }: { c: Craving; many: boolean }) {
  const { options, place, cart, placeError } = useApp();
  const [more, setMore] = useState(false);
  const d = getDish(c.dish);
  const list = options[c.dish] ?? [];
  if (!place || (placeError && !list.length)) return null;
  const unsure = list.length > 0 && list.every((m) => m.fit === "ask");
  return (
    <section aria-label={d.name}>
      <DishHead c={c} many={many} />
      {!list.length && <p className="card p-5">The open map doesn’t list any food places close to {place.name}. Swiggy may know more: search there, or pick a bigger town nearby.</p>}
      {unsure && <p className="mb-3 rounded-[22px] bg-butter p-4 font-semibold">No place here is known for {d.name.toLowerCase()}. These are the closest kitchens, so check their menu first.</p>}
      <ul className="grid gap-3 empty:hidden">
        {(more ? list : list.slice(0, 5)).map((m) => <ShopRow key={m.item.id} m={m} place={place} qty={cart.find((l) => l.key === `food:${m.item.id}`)?.qty ?? 0} />)}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {!more && list.length > 5 && <Button kind="quiet" onClick={() => setMore(true)}>Show {list.length - 5} more</Button>}
        <a href={swiggySearch(d.name)} target="_blank" rel="noreferrer" className={buttonClass("quiet")}>Search Swiggy for {d.name.toLowerCase()} <ArrowUpRight size={17} aria-hidden /></a>
      </div>
    </section>
  );
}

function ShopRow({ m, place, qty }: { m: Match; place: Place; qty: number }) {
  const eta = soloEta(place, m);
  const deal = hasOffer(m);
  return (
    <li className="card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">{m.fit !== "ask" && <VegMark veg={m.item.veg} />}<span className="truncate text-[19px] leading-tight font-extrabold">{m.shop.name}</span></p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
            {m.fit === "sure" ? <Badge tint="mint">Known for this</Badge> : m.fit === "likely" ? <span className="font-semibold text-soot">Likely on the menu</span> : <span className="font-semibold text-soot">Menu not known</span>}
            {deal && <Badge tint="rose">Buy 1 get 1</Badge>}
            <a href={swiggySearch(m.shop.name)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-bold text-flame-deep">Check on Swiggy <ArrowUpRight size={14} aria-hidden /></a>
          </p>
        </div>
        {qty ? <Stepper qty={qty} name={`${m.item.name} from ${m.shop.name}`} onChange={(n) => setQty(`food:${m.item.id}`, n)} /> : <Button className="min-h-11! flex-none px-4!" onClick={() => addMatch(m)} aria-label={`Add ${m.item.name} from ${m.shop.name}`}><Plus size={17} aria-hidden /> Add</Button>}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat tint="peach" label="Distance" value={far(toDoor(place, m.shop))} />
        <Stat tint="butter" label="Time" value={eta ?? "–"} unit={eta ? "min" : undefined} />
        <Stat tint={deal ? "rose" : "sky"} label={deal ? "Price for 2" : "Price"} value={`${m.source === "live" ? "" : "~"}${rs(m.item.price)}`} />
      </div>
      {m.shop.street && <p className="mt-2 truncate px-1 text-[14px] font-semibold text-soot">{m.shop.street}</p>}
    </li>
  );
}

function Cook({ c, many }: { c: Craving; many: boolean }) {
  const { setup, cart } = useApp();
  const d = getDish(c.dish);
  const hack = HACKS[c.dish];
  const usable = hack && (setup === "kettle" || (setup === "none" && hack.heat === "none"));
  const list: Ingredient[] = ingredientsOf(usable ? hack.items : d.ingredients);
  const [off, setOff] = useState<string[]>([]);
  const recipe = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${usable ? hack.title : d.name} recipe`)}`;
  const want = list.filter((i) => !off.includes(i.name));
  const inCart = want.length > 0 && want.every((i) => cart.some((l) => l.key === `im:${i.name}`));
  return (
    <section aria-label={`Make ${d.name}`}>
      <DishHead c={c} many={many} />
      <p className="mb-2 font-semibold">What can you cook with?</p>
      <Segments label="What you can cook with" value={setup} onChange={setSetup} options={[{ id: "kitchen", label: "Kitchen" }, { id: "kettle", label: "Only a kettle" }, { id: "none", label: "Nothing" }]} />
      {setup !== "kitchen" && !usable ? (
        <p className="mt-5 rounded-[22px] bg-butter p-5 font-semibold">You need a stove{hack?.heat === "kettle" ? ", or at least a kettle," : ""} to make {d.name.toLowerCase()} properly. Ordering is the better plan.</p>
      ) : !list.length ? (
        <div className="card mt-5 p-5"><p>We don’t have an ingredient list for {d.name.toLowerCase()} yet.</p><a href={recipe} target="_blank" rel="noreferrer" className={buttonClass("dark", "mt-3")}>Watch a recipe <ArrowUpRight size={17} aria-hidden /></a></div>
      ) : (
        <>
          {usable && <div className="card mt-6 p-5"><h3 className="text-[24px]">{hack.title}, {hack.minutes} minutes</h3><ol className="mt-3 grid max-w-[60ch] list-decimal gap-1.5 pl-6">{hack.steps.map((x) => <li key={x}>{x}</li>)}</ol></div>}
          <p className="mt-6 text-soot">Untick what you already have.</p>
          <ul className="card mt-2 grid gap-x-8 px-5 py-1 sm:grid-cols-2">
            {list.map((i) => {
              const on = !off.includes(i.name);
              return (
                <li key={i.name} className="border-b border-line last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-0">
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                    <input type="checkbox" checked={on} onChange={() => setOff(on ? [...off, i.name] : off.filter((x) => x !== i.name))} className="peer sr-only" />
                    <span className={`grid size-6 flex-none place-items-center rounded-md border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 ${on ? "border-flame bg-flame text-white" : "border-soot"}`}>{on && <Check size={16} strokeWidth={3} aria-hidden />}</span>
                    <span className="min-w-0 flex-1"><span className={`inline-block font-medium first-letter:uppercase ${on ? "" : "text-soot line-through"}`}>{i.name}</span> <span className="text-soot">{i.size}</span></span>
                    <span className="tnum">~{rs(i.price)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button disabled={!want.length || inCart} onClick={() => addIngredients(c.dish, want)}>{inCart ? "In your cart" : `Add ${want.length} ${want.length === 1 ? "item" : "items"}, about ${rs(want.reduce((n, i) => n + i.price, 0))}`}</Button>
            {want[0] && <a href={instamartSearch(want[0].name)} target="_blank" rel="noreferrer" className={buttonClass("quiet")}>Check Instamart <ArrowUpRight size={17} aria-hidden /></a>}
            <a href={recipe} target="_blank" rel="noreferrer" className={buttonClass("quiet")}>Watch a recipe <ArrowUpRight size={17} aria-hidden /></a>
          </div>
        </>
      )}
    </section>
  );
}
