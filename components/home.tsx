"use client";
import Image from "next/image";
import { useState } from "react";
import { DISHES, SHELVES } from "@/data/dishes";
import { pickDish, setView } from "@/lib/store";
import { Composer } from "./composer";
import { Button, DishPhoto, rs } from "./ui";

const WALL = ["chole-bhature", "masala-dosa", "pani-puri", "burger", "momos", "pav-bhaji", "gulab-jamun", "vada-pav"];
/** The first shelf leads with what people actually share, not the alphabet. */
const FIRST = ["momos", "chicken-biryani", "pav-bhaji", "masala-dosa", "pizza", "chole-bhature", "butter-chicken", "ramen", "pani-puri", "burger", "cold-coffee", "shawarma", "hakka-noodles", "paneer-tikka", "brownie", "vada-pav", "gulab-jamun", "maggi", "kathi-roll", "samosa"];

export function Home() {
  const [shelf, setShelf] = useState("all");
  const [all, setAll] = useState(false);
  const groups = SHELVES.find((s) => s.id === shelf)!.groups;
  const rank = (id: string) => { const i = FIRST.indexOf(id); return i < 0 ? 99 : i; };
  const dishes = DISHES.filter((d) => !groups.length || groups.includes(d.group)).sort((a, b) => rank(a.id) - rank(b.id));
  const shown = all ? dishes : dishes.slice(0, 15);
  return (
    <main>
      <section className="overflow-hidden bg-flame">
        <div className="page grid items-center gap-x-14 pt-8 pb-0 lg:min-h-[620px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pt-0">
          <div className="relative z-10 min-w-0 pb-9 lg:py-16">
            <h1 className="max-w-[11ch] text-[clamp(50px,8.6vw,104px)] leading-[0.88] font-extrabold tracking-[-0.03em]" style={{ fontStretch: "80%" }}>Saw it on a Reel? Eat it.</h1>
            <p className="mt-5 mb-7 max-w-[42ch] text-[19px] leading-snug sm:text-[21px]">Paste the link, drop a photo or a saved video, or just say it. We work out the dish and find it near you.</p>
            <Composer />
          </div>
          <div className="relative -mx-4 h-44 min-w-0 sm:h-60 lg:mx-0 lg:h-[620px]" aria-hidden>
            <div className="absolute top-0 left-0 grid grid-flow-col gap-2 lg:-top-10 lg:-right-32 lg:grid-flow-row lg:grid-cols-2 lg:gap-3">
              {WALL.map((id, i) => (
                <div key={id} className={`relative h-44 w-52 overflow-hidden rounded-t-2xl sm:h-60 sm:w-72 lg:h-[212px] lg:w-auto lg:rounded-2xl ${i % 2 ? "lg:translate-y-14" : ""}`}>
                  <Image src={`/food/${id}.webp`} alt="" fill sizes="(min-width: 1024px) 380px, 288px" className="object-cover" loading={i < 4 ? "eager" : "lazy"} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="page pt-14 pb-16 sm:pt-20">
        <h2 className="text-[clamp(32px,4.4vw,48px)]">Or start with a dish</h2>
        <div className="none-scroll -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Kinds of food">
          {SHELVES.map((s) => <button key={s.id} type="button" aria-pressed={shelf === s.id} onClick={() => { setShelf(s.id); setAll(false); }} className={`press min-h-11 flex-none rounded-full px-4 leading-none font-semibold whitespace-nowrap ${shelf === s.id ? "bg-ink text-white" : "bg-tray hover:bg-line"}`}>{s.label}</button>)}
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-5">
          {shown.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => void pickDish(d.id)} className="group block w-full text-left">
                <DishPhoto id={d.id} className="aspect-[4/3] rounded-2xl [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 46vw" />
                <span className="mt-2.5 block text-[19px] leading-tight font-semibold group-hover:underline">{d.name}</span>
                <span className="tnum block text-soot">around {rs(d.price)}</span>
              </button>
            </li>
          ))}
        </ul>
        {!all && dishes.length > shown.length && <Button kind="quiet" className="mt-9" onClick={() => setAll(true)}>Show all {dishes.length} dishes</Button>}
      </section>

      <section className="bg-ink text-white">
        <div className="page grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <h2 className="text-[clamp(36px,5.4vw,64px)] leading-[0.95]">Three people, three cravings, one rider</h2>
            <p className="mt-5 max-w-[46ch] text-[19px] text-white/80">StreetCart looks for shops within 400 metres of each other that cover everyone’s order. One rider collects it all, and each kitchen starts at the right time so nothing goes cold.</p>
            <Button className="mt-7" onClick={() => setView("street")}>Start a StreetCart</Button>
          </div>
          <div className="grid grid-cols-3 gap-3" aria-hidden>
            {["chicken-biryani", "hakka-noodles", "cold-coffee"].map((id) => <DishPhoto key={id} id={id} className="aspect-[3/4] rounded-2xl" sizes="(min-width: 1024px) 190px, 30vw" />)}
          </div>
        </div>
      </section>
    </main>
  );
}
