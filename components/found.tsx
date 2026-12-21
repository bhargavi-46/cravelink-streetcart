"use client";
import { ArrowUpRight, Check, Plus, X } from "lucide-react";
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
import { Button, DishPhoto, Segments, Stepper, VegMark, buttonClass, rs } from "./ui";

export function Found() {
  const s = useApp();
  const near = new Map(s.cravings.flatMap((c) => (s.options[c.dish] ?? []).slice(0, 5)).map((m) => [m.shop.id, m.shop]));
  const pins: Pin[] = s.place ? [...[...near.values()].flatMap((x): Pin[] => (x.at ? [{ at: x.at, label: x.name, kind: "small" }] : [])), { at: s.place.at, kind: "home" }] : [];
  return (
    <main className="page grid items-start gap-x-14 gap-y-8 pt-6 pb-20 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:pt-10">
      <aside className="grid min-w-0 gap-5 lg:sticky lg:top-24">
        <Shared />
        {s.phase === "ready" && pins.length > 1 && <StreetMap pins={pins} label="Places that may have it" className="h-56 lg:h-72" />}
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
    <figure>
      {share.image && (
        <div className="relative overflow-hidden rounded-2xl bg-tray">
          {/* Shared pictures come from anywhere at any size, so the image optimiser is skipped. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={share.image} alt={share.title || "What you shared"} className="max-h-[240px] w-full object-cover lg:max-h-[340px]" onError={(e) => { e.currentTarget.parentElement!.style.display = "none"; }} />
          {phase === "reading" && <div className="scan absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-transparent to-white/70" />}
        </div>
      )}
      <figcaption className={share.image ? "mt-3" : ""}>
        <span className="text-soot">{share.source}{share.author ? `, by ${share.author}` : ""}</span>
        {share.title && <span className="mt-0.5 line-clamp-3 block text-[19px] leading-snug font-semibold break-words">{share.title}</span>}
        <span className="mt-2 flex flex-wrap gap-x-5">
          {share.href && <a href={share.href} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 font-semibold underline underline-offset-4">Open the post <ArrowUpRight size={16} aria-hidden /></a>}
          <button type="button" onClick={goHome} className="min-h-10 font-semibold underline underline-offset-4">Try something else</button>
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
      <div className="mt-7 grid gap-3" aria-hidden>{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-tray" />)}</div>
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
      <p className="mt-8 font-semibold">Often shared</p>
      <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {COMMON.map((id) => <li key={id}><button type="button" onClick={() => void pickDish(id)} className="group block w-full text-left"><DishPhoto id={id} className="aspect-[4/3] rounded-xl" sizes="200px" /><span className="mt-1.5 block leading-tight font-medium group-hover:underline">{getDish(id).name}</span></button></li>)}
      </ul>
    </div>
  );
}

function Results() {
  const s = useApp();
  const names = s.cravings.map((c) => getDish(c.dish).name);
  return (
    <div className="rise">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[clamp(34px,5vw,56px)] leading-[0.95]">{names.length > 1 ? `${[names[0], ...names.slice(1, -1).map((n) => n.toLowerCase())].join(", ")} and ${names.at(-1)!.toLowerCase()}` : names[0]}</h1>
        <Segments label="Order or cook" value={s.path} onChange={setPath} options={[{ id: "order", label: "Order it" }, { id: "make", label: "Make it" }]} />
      </div>
      {s.placeError && <div className="mt-6 rounded-2xl bg-chilli-wash p-5"><p className="font-semibold text-chilli">{s.placeError}</p><Button kind="dark" className="mt-3" onClick={retryPlace}>Try again</Button></div>}
      {s.path === "order" && s.cravings.length > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink p-5 text-white">
          <p className="max-w-[40ch] text-[19px] leading-snug font-semibold">Want {s.cravings.length === 2 ? "both" : "all three"} on one trip? We’ll look for shops close together.</p>
          <Button onClick={toStreet}>Plan the trip</Button>
        </div>
      )}
      <div className="mt-8 grid gap-12">
        {s.cravings.map((c) => (s.path === "order" ? <Shops key={c.dish} c={c} many={s.cravings.length > 1} /> : <Cook key={c.dish} c={c} many={s.cravings.length > 1} />))}
      </div>
      {s.cravings.length < 3 && <div className="mt-10 max-w-xl border-t border-line pt-6"><p className="mb-3 text-[19px] font-semibold">Something to go with it?</p><DishSearch label="Add another dish" placeholder="Add another dish" onPick={addCraving} /></div>}
      <div className="mt-10 max-w-xl"><p className="mb-3 text-[19px] font-semibold">Or look for something new</p><Composer compact /></div>
    </div>
  );
}

function DishHead({ c, many }: { c: Craving; many: boolean }) {
  const d = getDish(c.dish);
  if (!many && !c.notes.length) return null;
  return (
    <div className="mb-3 flex items-center gap-4">
      {many && <DishPhoto id={c.dish} className="size-16 flex-none rounded-xl" sizes="64px" />}
      <div className="min-w-0 flex-1">{many && <h2 className="text-[26px]">{d.name}</h2>}{c.notes.length > 0 && <p className="text-soot">Look for: {c.notes.join(", ").toLowerCase()}</p>}</div>
      {many && <button type="button" onClick={() => dropCraving(c.dish)} aria-label={`Remove ${d.name}`} className="press grid size-11 flex-none place-items-center rounded-full hover:bg-tray"><X size={20} /></button>}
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
      {!list.length && <p className="rounded-2xl bg-tray p-5">The open map doesn’t list any food places close to {place.name}. Swiggy may know more: search there, or pick a bigger town nearby.</p>}
      {unsure && <p className="mb-3 rounded-2xl bg-tray p-4">No place here is known for {d.name.toLowerCase()}. These are the closest kitchens, so check their menu first.</p>}
      <ul className="divide-y divide-line border-y border-line empty:hidden">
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
  const facts = [far(toDoor(place, m.shop)), eta ? `about ${eta} min` : "", m.shop.street].filter(Boolean).join(" · ");
  return (
    <li className="flex items-center gap-4 py-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">{m.fit !== "ask" && <VegMark veg={m.item.veg} />}<span className="truncate text-[20px] leading-tight font-semibold">{m.shop.name}</span></p>
        <p className="tnum mt-1 truncate text-soot">{facts}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[15px]">
          {m.fit === "sure" ? <span className="font-semibold text-leaf">Known for this</span> : m.fit === "likely" ? <span>Likely on the menu</span> : <span className="text-soot">Menu not known</span>}
          <a href={swiggySearch(m.shop.name)} target="_blank" rel="noreferrer" className="underline underline-offset-4">Check on Swiggy</a>
        </p>
      </div>
      <div className="flex flex-none flex-col items-end gap-1.5">
        <span className="tnum font-semibold">{m.source === "live" ? rs(m.item.price) : `~${rs(m.item.price)}`}</span>
        {qty ? <Stepper qty={qty} name={`${m.item.name} from ${m.shop.name}`} onChange={(n) => setQty(`food:${m.item.id}`, n)} /> : <Button className="min-h-10! px-4!" onClick={() => addMatch(m)} aria-label={`Add ${m.item.name} from ${m.shop.name}`}><Plus size={17} aria-hidden /> Add</Button>}
      </div>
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
        <p className="mt-5 rounded-2xl bg-tray p-5">You need a stove{hack?.heat === "kettle" ? ", or at least a kettle," : ""} to make {d.name.toLowerCase()} properly. Ordering is the better plan.</p>
      ) : !list.length ? (
        <div className="mt-5 rounded-2xl bg-tray p-5"><p>We don’t have an ingredient list for {d.name.toLowerCase()} yet.</p><a href={recipe} target="_blank" rel="noreferrer" className={buttonClass("dark", "mt-3")}>Watch a recipe <ArrowUpRight size={17} aria-hidden /></a></div>
      ) : (
        <>
          {usable && <div className="mt-6"><h3 className="text-[24px]">{hack.title}, {hack.minutes} minutes</h3><ol className="mt-3 grid max-w-[60ch] list-decimal gap-1.5 pl-6">{hack.steps.map((x) => <li key={x}>{x}</li>)}</ol></div>}
          <p className="mt-6 text-soot">Untick what you already have.</p>
          <ul className="mt-2 grid gap-x-10 border-t border-line sm:grid-cols-2">
            {list.map((i) => {
              const on = !off.includes(i.name);
              return (
                <li key={i.name} className="border-b border-line">
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                    <input type="checkbox" checked={on} onChange={() => setOff(on ? [...off, i.name] : off.filter((x) => x !== i.name))} className="peer sr-only" />
                    <span className={`grid size-6 flex-none place-items-center rounded-md border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 ${on ? "border-ink bg-ink text-white" : "border-soot"}`}>{on && <Check size={16} strokeWidth={3} aria-hidden />}</span>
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
