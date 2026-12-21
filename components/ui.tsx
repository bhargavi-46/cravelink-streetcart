"use client";
import { Minus, Plus } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const rs = (n: number) => `₹${n}`;
export const Rs = ({ n, className = "" }: { n: number; className?: string }) => <span className={`num ${className}`}>{rs(n)}</span>;

export function Button({ kind = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "primary" | "quiet" }) {
  const look = kind === "primary"
    ? "bg-flame text-ink hover:bg-flame-press disabled:bg-line disabled:text-slate"
    : "border border-line bg-surface text-ink hover:bg-well disabled:text-slate";
  return <button type="button" className={`press inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold ${look} ${className}`} {...p} />;
}

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 flex-none" role="img" aria-label={veg ? "Veg" : "Non-veg"}>
      <rect x=".75" y=".75" width="12.5" height="12.5" rx="2" fill="none" stroke={veg ? "#1BA672" : "#A8341C"} strokeWidth="1.5" />
      {veg ? <circle cx="7" cy="7" r="3" fill="#1BA672" /> : <path d="M7 3.8 10.4 10H3.6Z" fill="#A8341C" />}
    </svg>
  );
}

/** Swiggy's brand rules ask for this exact phrase beside results, carts and confirmations. */
export const PoweredBy = ({ service }: { service: "Swiggy" | "Instamart" }) => <p className="text-[14px] text-slate">Powered by {service}</p>;

export function Stepper({ qty, name, onChange }: { qty: number; name: string; onChange: (n: number) => void }) {
  const b = "press grid size-9 place-items-center rounded-lg hover:bg-well disabled:text-line";
  return (
    <div className="flex flex-none items-center rounded-[10px] border border-line bg-surface">
      <button type="button" className={b} aria-label={`One less ${name}`} onClick={() => onChange(qty - 1)}><Minus size={16} strokeWidth={1.75} /></button>
      <span className="num w-5 text-center text-[13px]" aria-live="polite">{qty}</span>
      <button type="button" className={b} aria-label={`One more ${name}`} disabled={qty >= 9} onClick={() => onChange(qty + 1)}><Plus size={16} strokeWidth={1.75} /></button>
    </div>
  );
}

export const Row = ({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-4 ${strong ? "font-head text-[15px] font-semibold" : ""}`}><dt className={strong ? "" : "text-slate"}>{label}</dt><dd className="flex-none">{children}</dd></div>
);
