"use client";
import { Minus, Plus, Utensils } from "lucide-react";
import Image from "next/image";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { getDish } from "@/data/dishes";

export const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const LOOK = {
  primary: "bg-flame text-ink hover:bg-[#ff7431] disabled:bg-line disabled:text-soot",
  dark: "bg-ink text-white hover:bg-[#3a2f2a] disabled:bg-line disabled:text-soot",
  quiet: "border border-line bg-paper text-ink hover:bg-tray disabled:text-soot",
};
export const buttonClass = (kind: keyof typeof LOOK = "primary", extra = "") => `press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[17px] leading-none font-semibold ${LOOK[kind]} ${extra}`;
export function Button({ kind = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof LOOK }) {
  return <button type="button" className={buttonClass(kind, className)} {...p} />;
}

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 flex-none" role="img" aria-label={veg ? "Veg" : "Non-veg"}>
      <rect x=".75" y=".75" width="12.5" height="12.5" rx="2" fill="none" stroke={veg ? "#0C7A43" : "#B3261E"} strokeWidth="1.5" />
      {veg ? <circle cx="7" cy="7" r="3" fill="#0C7A43" /> : <path d="M7 3.8 10.4 10H3.6Z" fill="#B3261E" />}
    </svg>
  );
}

/** A real photo of the dish. Dishes we have no photo for show a plain icon instead of the wrong picture. */
export function DishPhoto({ id, className = "", sizes = "160px", priority }: { id: string; className?: string; sizes?: string; priority?: boolean }) {
  const d = getDish(id);
  if (!d.photo) return <div className={`grid place-items-center bg-flame-wash text-flame-deep ${className}`}><Utensils size={20} aria-hidden /></div>;
  return <div className={`relative overflow-hidden bg-tray ${className}`}><Image src={d.photo} alt="" fill sizes={sizes} className="object-cover" loading={priority ? "eager" : "lazy"} unoptimized={d.photo.startsWith("http")} /></div>;
}

export function Stepper({ qty, name, onChange }: { qty: number; name: string; onChange: (n: number) => void }) {
  const b = "press grid size-10 place-items-center rounded-full hover:bg-tray disabled:text-line";
  return (
    <div className="flex flex-none items-center rounded-full border border-line bg-paper">
      <button type="button" className={b} aria-label={`One less ${name}`} onClick={() => onChange(qty - 1)}><Minus size={17} /></button>
      <span className="tnum w-5 text-center font-semibold" aria-live="polite">{qty}</span>
      <button type="button" className={b} aria-label={`One more ${name}`} disabled={qty >= 9} onClick={() => onChange(qty + 1)}><Plus size={17} /></button>
    </div>
  );
}

export const Row = ({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-4 ${strong ? "text-[20px] font-bold" : ""}`}><dt className={strong ? "" : "text-soot"}>{label}</dt><dd className="tnum flex-none">{children}</dd></div>
);

export function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 rounded-full bg-tray p-1">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={`press min-h-10 rounded-full px-4 leading-none font-semibold ${value === o.id ? "bg-ink text-white" : "text-ink hover:bg-line"}`}>{o.label}</button>
      ))}
    </div>
  );
}
