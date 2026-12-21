"use client";
import { ArrowLeft, ArrowRight, Check, ImageIcon, Link2, Mic, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CAMPUSES } from "@/data/campuses";
import { DISHES } from "@/data/dishes";
import { PRODUCTS, SETUPS, recipeFor } from "@/data/recipes";
import { HINGLISH, SAMPLES } from "@/data/samples";
import { metresBetween } from "@/lib/geo";
import { IM_FEE, LANE_LIMIT_M, SINGLE_FEE, laneFee, soloEta } from "@/lib/plan";
import { addAddon, addBasket, addMatch, campusOf, clearCraving, clearInputError, confirmDish, sayHinglish, setPath, setQty, setSetup, submitPhoto, submitSample, submitText, toStreet, useApp } from "@/lib/store";
import type { CartLine, DishId, Match } from "@/lib/types";
import { DishArt } from "./dish-art";
import { Button, PoweredBy, Row, Rs, Stepper, VegMark, rs } from "./ui";

export function Crave() {
  const s = useApp();
  if (s.phase === "idle") return <Home />;
  return (
    <div>
      <ShareHeader />
      <div className="px-5 pb-8" aria-live="polite">
        {s.phase === "reading" && <Reading />}
        {s.phase === "confirm" && <Confirm />}
        {s.phase === "ready" && <Result />}
      </div>
    </div>
  );
}

/* ---------- Share something ---------- */

interface SpeechResult { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface Recogniser {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function Home() {
  const { inputError, campus } = useApp();
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<"off" | "on" | "sample">("off");
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const rec = useRef<Recogniser | null>(null);

  useEffect(() => () => {
    const r = rec.current;
    if (r) { r.onend = null; r.abort(); }
  }, []);

  const fillSample = () => { setText(HINGLISH); setVoice("sample"); };

  const listen = () => {
    clearInputError();
    if (voice === "on") { rec.current?.stop(); return; }
    const w = window as unknown as Record<string, (new () => Recogniser) | undefined>;
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) return fillSample();
    const r = new Speech();
    let heard = "";
    r.lang = "en-IN"; // Keeps Hinglish in Latin letters
    r.interimResults = true;
    r.onresult = (e) => { heard = Array.from(e.results, (x) => x[0].transcript).join(" "); setText(heard); };
    r.onerror = () => { heard = ""; };
    r.onend = () => { if (heard.trim()) { setVoice("off"); void submitText(heard, true); } else fillSample(); };
    rec.current = r;
    try { r.start(); setText(""); setVoice("on"); } catch { fillSample(); }
  };

  const send = () => (voice === "sample" ? sayHinglish() : submitText(text));

  return (
    <div className="px-5 pt-4 pb-8">
      <h1 className="text-[24px] leading-[30px] font-semibold tracking-[-0.01em]">Saw something you want to eat?</h1>
      <p className="mt-2 text-slate">Share the Reel, the photo, or just say it. We’ll find it near {CAMPUSES[campus].pin}.</p>

      <form
        onSubmit={(e) => { e.preventDefault(); void send(); }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          const t = e.dataTransfer.getData("text");
          if (f) void submitPhoto(f);
          else if (t) void submitText(t);
        }}
        className={`mt-5 rounded-2xl border p-2 transition-colors focus-within:border-ink ${over ? "border-ink bg-flame-wash" : "border-line bg-surface"}`}
      >
        <label htmlFor="craving" className="sr-only">Reel link or craving</label>
        <textarea
          id="craving" rows={3} value={text} aria-invalid={!!inputError} aria-describedby="craving-note"
          onChange={(e) => { setText(e.target.value); clearInputError(); if (voice === "sample") setVoice("off"); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder={over ? "Drop the photo here" : voice === "on" ? "Listening. Say what you want" : "Paste a link, drop a photo, or type “spicy momos aur cold coffee”"}
          className="block w-full resize-none bg-transparent px-2 pt-2 text-[15px] leading-[22px] outline-none placeholder:text-slate"
        />
        <div className="mt-1 flex items-center gap-1">
          <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a food photo" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void submitPhoto(f); }} />
          <button type="button" onClick={() => file.current?.click()} className="press inline-flex h-10 items-center gap-2 rounded-xl px-3 font-medium hover:bg-well"><ImageIcon size={18} strokeWidth={1.75} /> Photo</button>
          <button type="button" onClick={listen} aria-pressed={voice === "on"} className={`press inline-flex h-10 items-center gap-2 rounded-xl px-3 font-medium ${voice === "on" ? "bg-ink text-surface" : "hover:bg-well"}`}><Mic size={18} strokeWidth={1.75} /> {voice === "on" ? "Stop" : "Speak"}</button>
          <Button type="submit" className="ml-auto h-10! px-3!" aria-label="Find this food"><ArrowRight size={20} strokeWidth={2} /></Button>
        </div>
      </form>
      <p id="craving-note" role={inputError ? "alert" : undefined} className={`mt-2 min-h-5 text-[13px] ${inputError ? "text-brick" : "text-slate"}`}>
        {inputError ?? (voice === "sample" ? "We couldn’t hear you, so here’s a sample line. Send it or edit it." : "")}
      </p>

      <h2 className="mt-4 text-[15px] font-semibold">Try a sample</h2>
      <ul className="mt-2">
        {SAMPLES.map((x) => (
          <li key={x.id} className="border-t border-line first:border-t-0">
            <button type="button" onClick={() => void submitSample(x)} className="press group flex w-full items-center gap-3 py-2.5 text-left">
              <span className="grid size-14 flex-none place-items-center overflow-hidden rounded-xl bg-[#3A332D]"><DishArt dish={x.art} className="size-[60px]" /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{x.label}</span><span className="block text-[13px] font-normal text-slate">{x.source}</span></span>
              <ArrowRight size={18} strokeWidth={1.75} className="flex-none text-slate group-hover:text-ink" />
            </button>
          </li>
        ))}
        <li className="border-t border-line">
          <button type="button" onClick={() => void sayHinglish()} className="press group flex w-full items-center gap-3 py-2.5 text-left">
            <span className="grid size-14 flex-none place-items-center rounded-xl bg-well"><Mic size={20} strokeWidth={1.75} /></span>
            <span className="min-w-0 flex-1"><span className="line-clamp-2 font-medium">“{HINGLISH}”</span><span className="block text-[13px] font-normal text-slate">Hinglish voice</span></span>
            <ArrowRight size={18} strokeWidth={1.75} className="flex-none text-slate group-hover:text-ink" />
          </button>
        </li>
      </ul>
    </div>
  );
}

/* ---------- What was shared ---------- */

function ShareHeader() {
  const { share, cravings } = useApp();
  if (!share) return null;
  const arts: DishId[] = share.image ? [] : cravings.length ? cravings.map((c) => c.dish) : share.art ? [share.art] : [];
  const Icon = share.kind === "photo" ? ImageIcon : share.kind === "link" ? Link2 : Mic;
  if (!share.image && !arts.length) {
    return (
      <header className="flex items-center gap-2 px-3 pt-1">
        <button type="button" onClick={clearCraving} aria-label="Start over" className="press grid size-10 place-items-center rounded-full hover:bg-well"><ArrowLeft size={18} strokeWidth={2} /></button>
        <p className="flex items-center gap-1.5 text-[13px] text-slate"><Icon size={14} strokeWidth={2} /> {share.source}</p>
      </header>
    );
  }
  return (
    <header className="relative overflow-hidden bg-[#3A332D]">
      <div className="flex h-36 items-center justify-center">
        {/* A blob URL from the student's own device, so next/image has nothing to optimise. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {share.image && <img src={share.image} alt="The photo you shared" className="size-full object-cover" />}
        {arts.map((a) => <DishArt key={a} dish={a} className={`rise ${arts.length > 2 ? "-mx-2 size-32" : arts.length === 2 ? "-mx-1 size-40" : "size-52"}`} />)}
      </div>
      <button type="button" onClick={clearCraving} aria-label="Start over" className="press absolute top-3 left-4 grid size-10 place-items-center rounded-full bg-surface hover:bg-well"><ArrowLeft size={18} strokeWidth={2} /></button>
      {share.kind !== "text" && <p className="absolute bottom-3 left-4 flex items-center gap-1.5 rounded-lg bg-surface px-2 py-1 text-[12px] leading-4 font-medium"><Icon size={14} strokeWidth={2} /> {share.source}</p>}
    </header>
  );
}

function Reading() {
  const { cravings, campus } = useApp();
  return (
    <div className="pt-5" role="status">
      <p className="font-head text-[17px] font-semibold">{cravings.length ? `Checking open shops near ${CAMPUSES[campus].pin}` : "Reading the craving"}</p>
      <div className="mt-5 space-y-3" aria-hidden="true">
        {[70, 45, 88, 60].map((w) => <div key={w} className="h-4 rounded bg-well" style={{ width: `${w}%` }} />)}
      </div>
    </div>
  );
}

function Confirm() {
  const { guesses, share } = useApp();
  const why = share?.image
    ? "These are the closest by colour. Pick one and we’ll find it."
    : share?.kind === "link" ? "This link doesn’t say which dish it shows. Pick the closest." : "We didn’t catch a dish we know. Pick the closest.";
  return (
    <div className="rise pt-5">
      <h1 className="text-[20px] leading-[26px] font-semibold">Which of these is it?</h1>
      <p className="mt-1 text-slate">{why}</p>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1">
        {guesses.map((g) => (
          <li key={g}>
            <button type="button" onClick={() => confirmDish(g)} className="press flex w-full items-center gap-2 rounded-xl p-1.5 text-left font-medium hover:bg-well">
              <DishArt dish={g} className="size-14 flex-none" />{DISHES[g].name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Order it / Make it ---------- */

function Result() {
  const s = useApp();
  const campus = campusOf(s);
  const items = s.matches.reduce((n, m) => n + m.item.price, 0);
  const shops = new Set(s.matches.map((m) => m.shop.id)).size;
  const live = s.matches.some((m) => m.source === "live");
  const basket = s.baskets.flatMap((b) => b.lines).reduce((n, l) => n + l.price * l.qty, 0);
  const minutes = s.baskets.map((b) => recipeFor(b.dish, b.setup)).reduce((n, r) => n + ("minutes" in r ? r.minutes : 0), 0);
  const many = s.cravings.length > 1;

  const tabs = [
    {
      id: "order" as const, label: "Order it",
      price: s.matches.length ? items + (live ? 0 : shops * SINGLE_FEE) : null,
      note: !s.matches.length ? "Nothing open" : live ? "Live price" : `${Math.max(...s.matches.map((m) => soloEta(campus, m) ?? 0))} min`,
    },
    {
      id: "make" as const, label: "Make it", price: basket ? basket + IM_FEE : null,
      note: s.imGate ? `Not in ${campus.pin}` : s.basketsBusy ? "Pricing" : basket ? `${minutes} min to make` : "Order instead",
    },
  ];

  return (
    <div className="rise">
      <div className="pt-4">
        <h1 className="text-[20px] leading-[26px] font-semibold">{s.cravings.map((c, i) => (i ? DISHES[c.dish].name.toLowerCase() : DISHES[c.dish].name)).join(" and ")}</h1>
        <div className={`mt-3 grid gap-4 ${many ? "grid-cols-2" : ""}`}>
          {s.cravings.map((c) => (
            <dl key={c.dish} className={`text-[13px] leading-[18px] ${many ? "space-y-1.5" : "grid grid-cols-3 gap-3"}`}>
              <div><dt className="text-slate">Flavour</dt><dd>{c.flavour.join(", ")}</dd></div>
              <div><dt className="text-slate">Feel</dt><dd>{c.texture.join(", ")}</dd></div>
              <div><dt className="text-slate">Made with</dt><dd>{c.ingredients.join(", ")}</dd></div>
            </dl>
          ))}
        </div>
      </div>

      <div id="paths" role="tablist" aria-label="Order it or make it" className="mt-5 grid scroll-mt-3 grid-cols-2 gap-1 rounded-2xl bg-well p-1">
        {tabs.map((t) => (
          <button
            key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-controls="path-panel" aria-selected={s.path === t.id} tabIndex={s.path === t.id ? 0 : -1}
            onClick={() => setPath(t.id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              const other = t.id === "order" ? "make" : "order";
              setPath(other);
              document.getElementById(`tab-${other}`)?.focus();
            }}
            className={`press rounded-xl px-3 py-2 text-left ${s.path === t.id ? "bg-surface shadow-[0_1px_2px_rgba(26,24,22,.12)]" : "hover:bg-line/50"}`}
          >
            <span className="flex items-baseline justify-between"><span className="text-[15px] font-semibold">{t.label}</span>{t.price !== null && <Rs n={t.price} className="text-[13px]" />}</span>
            <span className="block text-[13px] font-normal text-slate">{t.note}</span>
          </button>
        ))}
      </div>

      <div id="path-panel" role="tabpanel" aria-labelledby={`tab-${s.path}`} className="mt-4">
        {s.path === "order" ? <OrderIt /> : <MakeIt />}
      </div>
    </div>
  );
}

function AddControl({ line, name, onAdd }: { line?: CartLine; name: string; onAdd: () => void }) {
  if (line) return <Stepper qty={line.qty} name={name} onChange={(n) => setQty(line.key, n)} />;
  return (
    <button type="button" onClick={onAdd} aria-label={`Add ${name}`} className="press inline-flex h-9 flex-none items-center gap-1 rounded-[10px] border border-line bg-surface px-3 font-semibold hover:bg-well">
      <Plus size={16} strokeWidth={2} /> Add
    </button>
  );
}

function OrderIt() {
  const s = useApp();
  const campus = campusOf(s);
  const shopList = [...new Map(s.matches.map((m) => [m.shop.id, m.shop])).values()];
  const shops = shopList.length;
  const gap = shops > 1 ? Math.max(...shopList.slice(1).map((x) => metresBetween(campus, shopList[0], x))) : Infinity;
  const canJoin = shops > 1 && gap <= LANE_LIMIT_M;
  const one = s.matches.length === 1 ? s.matches[0] : null;
  return (
    <div>
      <ul>{s.matches.map((m) => <MatchRow key={m.dish + m.item.id} m={m} eta={soloEta(campus, m)} line={s.cart.find((l) => l.key === `food:${m.item.id}`)} />)}</ul>
      {s.missing.map((d) => <p key={d} className="border-t border-line py-3 text-slate">No open shop near you has {DISHES[d].name.toLowerCase()} right now.</p>)}
      {one?.source === "sandbox" && (
        <dl className="mt-1 space-y-1 border-t border-line pt-3">
          <Row label="Delivery and platform fee"><Rs n={SINGLE_FEE} /></Row>
          <Row strong label="You pay"><Rs n={one.item.price + SINGLE_FEE} /></Row>
        </dl>
      )}
      {one?.source === "live" && <p className="border-t border-line pt-3 text-slate">Live price before fees. Swiggy adds fees once it’s in a real cart.</p>}
      {canJoin && (
        <section className="mt-3 rounded-2xl bg-flame-wash p-4" aria-labelledby="join">
          <h2 id="join" className="text-[16px] leading-[22px] font-semibold">These shops are {Math.round(gap)} m apart</h2>
          <p className="mt-1">One rider can take both. You pay <span className="num">{rs(laneFee(shops))}</span> in fees instead of <span className="num">{rs(shops * SINGLE_FEE)}</span>.</p>
          <Button className="mt-3 w-full" onClick={toStreet}>Join them in StreetCart</Button>
        </section>
      )}
      <div className="mt-4"><PoweredBy service="Swiggy" /></div>
    </div>
  );
}

function MatchRow({ m, eta, line }: { m: Match; eta: number | null; line?: CartLine }) {
  return (
    <li className="flex items-start gap-3 border-t border-line py-3 first:border-t-0 first:pt-1">
      <DishArt dish={m.dish} className="size-12 flex-none" />
      <div className="min-w-0 flex-1">
        <h3 className="flex items-start gap-1.5 text-[15px] leading-5 font-medium"><span className="pt-[3px]"><VegMark veg={m.item.veg} /></span>{m.item.name}</h3>
        <p className="mt-0.5 text-[13px] text-slate">{m.shop.name}{m.source === "live" ? ", live result" : ""}</p>
        <p className="num mt-0.5 text-[12px] text-slate">{rs(m.item.price)}{eta !== null && ` · ${eta} min`}{m.shop.rating ? ` · ${m.shop.rating} rated` : ""}</p>
      </div>
      <AddControl line={line} name={m.item.name} onAdd={() => addMatch(m)} />
    </li>
  );
}

function Gate() {
  const s = useApp();
  const m = s.matches.find((x) => x.shop.items.some((i) => i.dish === "addon"));
  const side = m?.shop.items.find((i) => i.dish === "addon");
  return (
    <div>
      <h2 className="text-[16px] leading-[22px] font-semibold">Instamart isn’t live in {campusOf(s).pin} yet</h2>
      <p className="mt-1 text-slate">We can’t get the ingredients to you here. Order it still works, and you can add a side from the same shop.</p>
      {m && side && (
        <div className="mt-3 flex items-center gap-3 border-y border-line py-3">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-start gap-1.5 text-[15px] leading-5 font-medium"><span className="pt-[3px]"><VegMark veg={side.veg} /></span>{side.name}</h3>
            <p className="mt-0.5 text-[13px] text-slate"><Rs n={side.price} className="text-[12px]" /> from {m.shop.name}</p>
          </div>
          <AddControl line={s.cart.find((l) => l.key === `food:${side.id}`)} name={side.name} onAdd={() => addAddon(m.shop)} />
        </div>
      )}
      <Button kind="quiet" className="mt-4 w-full" onClick={() => setPath("order")}>Back to Order it</Button>
      <div className="mt-4"><PoweredBy service="Swiggy" /></div>
    </div>
  );
}

function MakeIt() {
  const s = useApp();
  if (s.imGate) return <Gate />;
  return (
    <div>
      <fieldset>
        <legend className="text-slate">What’s in your room?</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {SETUPS.map((x) => (
            <label key={x.id} className={`press cursor-pointer rounded-xl border py-2.5 text-center text-[13px] font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${s.setup === x.id ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:bg-well"}`}>
              <input type="radio" name="setup" value={x.id} checked={s.setup === x.id} onChange={() => void setSetup(x.id)} className="sr-only" />{x.label}
            </label>
          ))}
        </div>
      </fieldset>
      {s.cravings.map((c) => <RecipeBlock key={c.dish} dish={c.dish} />)}
      <div className="mt-4"><PoweredBy service="Instamart" /></div>
    </div>
  );
}

function RecipeBlock({ dish }: { dish: DishId }) {
  const s = useApp();
  const r = recipeFor(dish, s.setup);
  if ("reason" in r) {
    return <section className="mt-5"><h2 className="text-[16px] leading-[22px] font-semibold">{DISHES[dish].name}</h2><p className="mt-1 text-slate">{r.reason}</p></section>;
  }
  const basket = s.baskets.find((b) => b.dish === dish && b.setup === s.setup);
  const total = basket?.lines.reduce((n, l) => n + l.price, 0) ?? 0;
  const added = !!basket?.lines.length && basket.lines.every((l) => s.cart.some((c) => c.key === l.key));
  return (
    <section key={r.title} className="rise mt-5">
      <h2 className="text-[16px] leading-[22px] font-semibold">{r.title}</h2>
      <p className="text-slate">{r.minutes} minutes, {r.items.length} things to buy</p>
      {r.swaps.length > 0 && (
        <dl className="mt-3 rounded-xl bg-well px-3 py-2.5 text-[13px]">
          {r.swaps.map((x) => <div key={x.from} className="grid grid-cols-[104px_1fr] gap-2 py-0.5"><dt className="text-slate line-through">{x.from}</dt><dd className="font-medium">{x.to}</dd></div>)}
        </dl>
      )}
      <ul className="mt-3">
        {r.items.map((k) => {
          const line = basket?.lines.find((l) => l.product === k);
          return (
            <li key={k} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-t-0">
              <span>{PRODUCTS[k].name} <span className="text-[13px] text-slate">{PRODUCTS[k].size}</span></span>
              {!basket && <span className="h-3 w-9 rounded bg-well" />}
              {basket && (line ? <Rs n={line.price} className="text-[13px]" /> : <span className="text-[13px] text-slate">Out of stock</span>)}
            </li>
          );
        })}
      </ul>
      <ol className="mt-3 list-decimal space-y-1 pl-5 marker:text-slate">{r.steps.map((x) => <li key={x}>{x}</li>)}</ol>
      <Button className="mt-4 w-full" disabled={!basket?.lines.length || added} onClick={() => basket && addBasket(basket)}>
        {added ? <><Check size={18} strokeWidth={2} /> In your cart</> : <>Add ingredients {basket && <Rs n={total} className="text-[14px]" />}</>}
      </Button>
    </section>
  );
}
