"use client";
import { ArrowRight, ArrowUpRight, Camera, Link2, Mic } from "lucide-react";
import { useState } from "react";
import { DISHES, KNOWN, SHELVES, getDish } from "@/data/dishes";
import { pickDish, setView, useApp } from "@/lib/store";
import { Composer } from "./composer";
import { Button, DishPhoto, Plate, rs } from "./ui";

/** The first shelf leads with what people actually share, not the alphabet. */
const FIRST = ["momos", "chicken-biryani", "pav-bhaji", "masala-dosa", "pizza", "chole-bhature", "butter-chicken", "ramen", "pani-puri", "burger", "cold-coffee", "shawarma", "hakka-noodles", "paneer-tikka", "brownie", "vada-pav", "gulab-jamun", "maggi", "kathi-roll", "samosa"];
const FACE: Record<string, string> = { all: "chole-bhature", street: "pani-puri", rice: "chicken-biryani", south: "masala-dosa", world: "burger", sweet: "gulab-jamun", drinks: "cold-coffee" };
const SHORT: Record<string, string> = { all: "All", street: "Street food", rice: "Biryani", south: "South Indian", world: "Burgers & more", sweet: "Sweets", drinks: "Drinks" };

/** Text set on a circle, turning slowly round the hero plate. */
function Ring() {
  const words = "PASTE A REEL  •  DROP A PHOTO  •  JUST SAY IT  •";
  return (
    <svg viewBox="0 0 200 200" className="turn size-full" aria-hidden>
      <defs><path id="ring" d="M100 100m-82 0a82 82 0 1 1 164 0a82 82 0 1 1-164 0" /></defs>
      <text className="fill-ink text-[14px] font-extrabold" textLength="510" lengthAdjust="spacing"><textPath href="#ring" textLength="510" lengthAdjust="spacing">{words}</textPath></text>
    </svg>
  );
}

export function Home() {
  const { place } = useApp();
  const [shelf, setShelf] = useState("all");
  const [all, setAll] = useState(false);
  const groups = SHELVES.find((s) => s.id === shelf)!.groups;
  const rank = (id: string) => { const i = FIRST.indexOf(id); return i < 0 ? 99 : i; };
  const dishes = DISHES.filter((d) => !groups.length || groups.includes(d.group)).sort((a, b) => rank(a.id) - rank(b.id));
  const shown = all ? dishes : dishes.slice(0, 12);
  return (
    <main className="overflow-x-clip pb-10">
      <section className="page grid items-center gap-x-10 gap-y-8 pt-6 md:min-h-[560px] md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pt-2">
        <div className="rise min-w-0">
          <h1 className="max-w-[12ch] text-[clamp(46px,6.8vw,92px)] leading-[0.95] tracking-[-0.04em]">Saw it on a Reel? <span className="text-flame">Eat it.</span></h1>
          <p className="mt-5 mb-8 max-w-[44ch] text-[18px] leading-snug text-soot sm:text-[20px]">Paste the link, drop a photo or a saved video, or just say it. We work out the dish and find it{place ? ` near ${place.name}` : " near you"}.</p>
          <Composer />
          <ul className="mt-5 flex flex-wrap gap-2 text-[14px] font-bold text-soot" aria-label="Works with">
            {[[Link2, "Instagram, YouTube, any link"], [Camera, "Any photo or video"], [Mic, "Hindi or English"]].map(([I, t]) => { const Icon = I as typeof Link2; return <li key={t as string} className="inline-flex items-center gap-1.5 rounded-full bg-paper/70 px-3 py-1.5"><Icon size={15} aria-hidden />{t as string}</li>; })}
          </ul>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[min(500px,88vw)]" aria-hidden>
          <div className="absolute inset-[3%]"><Ring /></div>
          <Plate id="chole-bhature" className="absolute inset-[15%]" sizes="(min-width: 1024px) 380px, 66vw" priority />
          <div className="float absolute top-[6%] left-[-2%] rounded-2xl bg-peach px-4 py-2.5 shadow-card sm:left-[2%]"><p className="text-[13px] font-bold text-soot">Dishes known</p><p className="tnum text-[22px] leading-none font-extrabold">{KNOWN.length}<span className="ml-1 text-[13px] text-soot">and any other</span></p></div>
          <div className="float absolute top-[40%] right-[-3%] rounded-2xl bg-mint px-4 py-2.5 shadow-card [animation-delay:-1.6s] sm:right-[0%]"><p className="text-[13px] font-bold text-soot">Places</p><p className="text-[22px] leading-none font-extrabold">Any pincode</p></div>
          <div className="float absolute bottom-[4%] left-[8%] rounded-2xl bg-butter px-4 py-2.5 shadow-card [animation-delay:-3.2s]"><p className="text-[13px] font-bold text-soot">Chole bhature</p><p className="tnum text-[22px] leading-none font-extrabold">~{rs(getDish("chole-bhature").price)}</p></div>
        </div>
      </section>

      <section className="page pt-10 sm:pt-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-[clamp(28px,3.6vw,40px)]">Or start with a dish</h2>
          {!all && dishes.length > shown.length && <button type="button" onClick={() => setAll(true)} className="press flex-none rounded-full px-2 py-1 font-bold text-flame-deep hover:underline">See all {dishes.length}</button>}
        </div>
        <div className="none-scroll -mx-4 mt-5 flex gap-3 overflow-x-auto px-4 pt-1 pb-3 sm:gap-5" role="group" aria-label="Kinds of food">
          {SHELVES.map((s) => { const on = shelf === s.id; return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => { setShelf(s.id); setAll(false); }} className="group flex w-[84px] flex-none flex-col items-center gap-2 text-center">
              <span className={`rounded-full p-1 transition-shadow ${on ? "shadow-[0_0_0_3px_var(--flame)]" : "group-hover:shadow-[0_0_0_3px_var(--line)]"}`}><Plate id={FACE[s.id]} className="size-[68px]" sizes="68px" /></span>
              <span className={`text-[14px] leading-tight font-bold ${on ? "text-ink" : "text-soot"}`}>{SHORT[s.id]}</span>
            </button>
          ); })}
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {shown.map((d, i) => (
            <li key={d.id} className="rise" style={{ animationDelay: `${Math.min(i, 11) * 30}ms` }}>
              <button type="button" onClick={() => void pickDish(d.id)} className="card group flex h-full w-full flex-col p-3 text-left transition-transform duration-300 hover:-translate-y-1" aria-label={`Find ${d.name} near you`}>
                <DishPhoto id={d.id} className="aspect-[5/4] rounded-[20px] [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" sizes="(min-width: 1024px) 280px, (min-width: 640px) 30vw, 46vw" />
                <span className="mt-3 flex flex-1 items-end justify-between gap-2 px-1 pb-1">
                  <span className="min-w-0"><span className="block text-[17px] leading-tight font-extrabold">{d.name}</span><span className="tnum mt-0.5 block font-bold text-soot">~{rs(d.price)}</span></span>
                  <span className="grid size-10 flex-none place-items-center rounded-full bg-ink text-on-ink transition-colors group-hover:bg-flame group-hover:text-white"><ArrowUpRight size={18} aria-hidden /></span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="page grid gap-5 pt-14 lg:grid-cols-2">
        <article className="relative overflow-hidden rounded-[32px] bg-[#1d130e] p-7 text-[#fff4ea] shadow-card sm:p-9">
          <div className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full bg-[#ff6a17]/45 blur-3xl" aria-hidden />
          <div className="relative">
            <h2 className="max-w-[14ch] text-[clamp(30px,3.4vw,42px)]">Three cravings, one rider</h2>
            <p className="mt-3 max-w-[40ch] text-[17px] text-[#e9d6c8]">StreetCart finds shops close together that cover everyone’s order. One rider, one fee, and each kitchen starts at the right time.</p>
            <div className="mt-6 flex items-center justify-between gap-4">
              <Button onClick={() => setView("street")}>Start a StreetCart <ArrowRight size={18} aria-hidden /></Button>
              <div className="flex -space-x-4" aria-hidden>{["chicken-biryani", "hakka-noodles", "cold-coffee"].map((id) => <Plate key={id} id={id} className="size-16 sm:size-20" sizes="80px" />)}</div>
            </div>
          </div>
        </article>
        <article className="relative overflow-hidden rounded-[32px] bg-lime p-7 shadow-card sm:p-9">
          <div className="pointer-events-none absolute -bottom-24 -left-10 size-72 rounded-full bg-peach blur-3xl" aria-hidden />
          <div className="relative">
            <h2 className="max-w-[16ch] text-[clamp(30px,3.4vw,42px)]">Buy one, get one, eat one</h2>
            <p className="mt-3 max-w-[42ch] text-[17px] text-soot">Eating alone? Bank the free second dish in your Vault for the next 14 days, or send it to a friend on WhatsApp.</p>
            <div className="mt-6 flex items-center justify-between gap-4">
              <Button kind="dark" onClick={() => setView("vault")}>Open the Vault <ArrowRight size={18} aria-hidden /></Button>
              <div className="flex -space-x-4" aria-hidden>{["burger", "pizza"].map((id) => <Plate key={id} id={id} className="size-16 sm:size-20" sizes="80px" />)}</div>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
