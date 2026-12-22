"use client";
import { Minus, Plus, Utensils } from "lucide-react";
import Image from "next/image";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { getDish } from "@/data/dishes";

export const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const LOOK = {
  primary: "fire",
  dark: "bg-ink text-on-ink hover:opacity-90 disabled:bg-line disabled:text-soot",
  quiet: "bg-paper text-ink shadow-[inset_0_0_0_1.5px_var(--line)] hover:bg-tray disabled:text-soot",
  soft: "bg-tray text-ink hover:bg-line disabled:text-soot",
};
export type Look = keyof typeof LOOK;
export const buttonClass = (kind: Look = "primary", extra = "") => `press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[16px] leading-none font-bold ${LOOK[kind]} ${extra}`;
export function Button({ kind = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Look }) {
  return <button type="button" className={buttonClass(kind, className)} {...p} />;
}

/** The pastel stat tiles from the reference detail screen: a small label over a number. */
const TINT = { peach: "bg-peach", butter: "bg-butter", rose: "bg-rose", mint: "bg-mint", sky: "bg-sky", lime: "bg-lime" };
export type Tint = keyof typeof TINT;
export function Stat({ label, value, unit, tint }: { label: string; value: ReactNode; unit?: string; tint: Tint }) {
  return (
    <div className={`min-w-0 rounded-2xl px-3 py-2 ${TINT[tint]}`}>
      <p className="truncate text-[13px] font-semibold text-soot">{label}</p>
      <p className="tnum truncate text-[18px] leading-tight font-extrabold">{value}{unit && <span className="ml-0.5 text-[13px] font-semibold text-soot">{unit}</span>}</p>
    </div>
  );
}
export const Badge = ({ children, tint = "peach", className = "" }: { children: ReactNode; tint?: Tint; className?: string }) => <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] leading-none font-bold ${TINT[tint]} ${className}`}>{children}</span>;

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 flex-none" role="img" aria-label={veg ? "Veg" : "Non-veg"}>
      <rect x=".75" y=".75" width="12.5" height="12.5" rx="2" fill="none" stroke={veg ? "#0C9A55" : "#D33A2C"} strokeWidth="1.5" />
      {veg ? <circle cx="7" cy="7" r="3" fill="#0C9A55" /> : <path d="M7 3.8 10.4 10H3.6Z" fill="#D33A2C" />}
    </svg>
  );
}

/** A real photo of the dish. Dishes we have no photo for show a plain icon instead of the wrong picture. */
export function DishPhoto({ id, className = "", sizes = "160px", priority }: { id: string; className?: string; sizes?: string; priority?: boolean }) {
  const d = getDish(id);
  if (!d.photo) return <div className={`grid place-items-center bg-flame-wash text-flame-deep ${className}`}><Utensils size={20} aria-hidden /></div>;
  return <div className={`relative overflow-hidden bg-tray ${className}`}><Image src={d.photo} alt="" fill sizes={sizes} className="object-cover" loading={priority ? "eager" : "lazy"} unoptimized={d.photo.startsWith("http")} /></div>;
}
/** A served plate: the photo sits in a white rim with a soft shadow under it, like the round dishes in the references. */
export const Plate = ({ id, className = "", sizes = "120px", priority }: { id: string; className?: string; sizes?: string; priority?: boolean }) => (
  <div className={`${className.includes("absolute") ? "" : "relative"} rounded-full bg-paper shadow-[0_14px_28px_-10px_rgb(90_40_10/0.45)] dark:bg-[#3a2a21] ${className}`}><DishPhoto id={id} className="!absolute inset-[6%] rounded-full" sizes={sizes} priority={priority} /></div>
);

export function Stepper({ qty, name, onChange }: { qty: number; name: string; onChange: (n: number) => void }) {
  const b = "press grid size-10 place-items-center rounded-full hover:bg-line disabled:text-line";
  return (
    <div className="flex flex-none items-center rounded-full bg-tray">
      <button type="button" className={b} aria-label={`One less ${name}`} onClick={() => onChange(qty - 1)}><Minus size={17} /></button>
      <span className="tnum w-5 text-center font-extrabold" aria-live="polite">{qty}</span>
      <button type="button" className={b} aria-label={`One more ${name}`} disabled={qty >= 9} onClick={() => onChange(qty + 1)}><Plus size={17} /></button>
    </div>
  );
}

export const Row = ({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-[20px] font-extrabold" : ""}`}><dt className={strong ? "" : "text-soot"}>{label}</dt><dd className="tnum flex-none">{children}</dd></div>
);

export function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 rounded-full bg-tray p-1">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={`press min-h-10 rounded-full px-4 leading-none font-bold ${value === o.id ? "bg-paper text-ink shadow-[0_4px_12px_-4px_rgb(90_40_10/0.3)]" : "text-soot hover:text-ink"}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`press relative h-7 w-12 flex-none rounded-full ${on ? "bg-flame" : "bg-line"}`}>
      <span className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}
