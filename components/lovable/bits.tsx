"use client";
import { CheckCircle2, X } from "lucide-react";
import qrcode from "qrcode-generator";
import { forwardRef, memo, useEffect, useMemo, useState, type ReactNode } from "react";
import { countdown } from "@/lib/lovable/messoff";
import { draftStore, toastStore, useStore } from "./stores";

export function money(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** "A", "A and B", "A, B and C". */
export function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export const FoodImage = memo(function FoodImage({ dish, className = "", eager = false }: { dish: { image: string; emoji: string }; className?: string; eager?: boolean }) {
  return (
    <div className={`ck-img ${className}`}>
      <span className="ck-img-fallback" aria-hidden="true">{dish.emoji}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- local 720px photos, some uploaded as data URLs */}
      <img src={dish.image} alt="" width={720} height={540} decoding="async" loading={eager ? "eager" : "lazy"} onError={(event) => { event.currentTarget.style.display = "none"; }} />
    </div>
  );
});

export function VegMark({ veg }: { veg: boolean }) {
  return <span className={`ck-veg ${veg ? "is-veg" : "is-nonveg"}`} role="img" aria-label={veg ? "Veg" : "Non-veg"}><i /></span>;
}

/** Two to four choices in a pill; the chosen one turns solid. */
export function Segmented<T extends string | number>({ value, options, onChange, label, fill = false }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (value: T) => void; label: string; fill?: boolean }) {
  return (
    <div className={`ck-seg ${fill ? "is-fill" : ""}`} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={String(option.id)} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>{option.label}</button>
      ))}
    </div>
  );
}

/** A token as a scannable code: the shop scans it to hand over the banked dish. */
export const Qr = memo(function Qr({ text, className = "" }: { text: string; className?: string }) {
  const drawing = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(text);
    code.make();
    const size = code.getModuleCount();
    let path = "";
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) if (code.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    return { size, path };
  }, [text]);
  return (
    <svg viewBox={`-2 -2 ${drawing.size + 4} ${drawing.size + 4}`} className={`ck-qr ${className}`} role="img" aria-label={`QR code for ${text}`} shapeRendering="crispEdges">
      <path d={drawing.path} fill="#1c1512" />
    </svg>
  );
});

/** Ticks by itself, so the rest of the page doesn't re-render every second. */
export function Countdown({ to }: { to: Date | null }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);
  return <>{now ? countdown(to, new Date(now)) : "…"}</>;
}

export function Toast({ className = "" }: { className?: string }) {
  const message = useStore(toastStore);
  return (
    <div className="ck-toast-wrap" role="status" aria-live="polite">
      {message && (
        <div className={`ck-toast ${className}`} key={message}>
          <CheckCircle2 size={18} aria-hidden /><span>{message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => toastStore.set("")}><X size={16} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}

/** The craving box's text lives in its own store, so typing re-renders only this input. */
export const DraftInput = forwardRef<HTMLInputElement, { id: string; listening: boolean }>(function DraftInput({ id, listening }, ref) {
  const value = useStore(draftStore);
  return (
    <>
      <input id={id} ref={ref} value={value} onChange={(event) => draftStore.set(event.target.value)} placeholder={listening ? "Listening…" : "Paste a Reel link or type a craving"} autoComplete="off" enterKeyHint="search" />
      {value && <button type="button" className="ck-clear" aria-label="Clear" onClick={() => draftStore.set("")}><X size={16} aria-hidden /></button>}
    </>
  );
});
