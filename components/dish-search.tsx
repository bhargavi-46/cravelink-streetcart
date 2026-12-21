"use client";
import { Search } from "lucide-react";
import { useId, useState } from "react";
import { customDish, getDish } from "@/data/dishes";
import { readCraving, suggest } from "@/lib/parse";
import { DishPhoto } from "./ui";

/** Finds any dish by name. Words we don't know become their own dish, so there is always an answer. */
export function DishSearch({ onPick, label, placeholder = "Type any dish", autoFocus }: { onPick: (id: string) => void; label: string; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const id = useId();
  const list = suggest(q, 6).map((d) => ({ id: d.id, name: d.name, own: false }));
  const words = q.trim();
  const rows = words.length > 2 && !list.some((d) => d.name.toLowerCase() === words.toLowerCase()) ? [...list, { id: "", name: words, own: true }] : list;
  const choose = (i: number) => {
    const r = rows[i];
    if (!r) return;
    onPick(r.own ? (readCraving(r.name).cravings[0]?.dish ?? customDish(r.name).id) : r.id);
    setQ("");
    setOpen(false);
    setAt(0);
  };
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-soot" aria-hidden />
      <input
        id={id} value={q} autoFocus={autoFocus} autoComplete="off" role="combobox" aria-expanded={open && rows.length > 0} aria-controls={`${id}-list`}
        aria-activedescendant={open && rows.length ? `${id}-${at}` : undefined} placeholder={placeholder}
        className="h-13 w-full rounded-full border border-line bg-paper pr-4 pl-11 text-[17px] placeholder:text-soot focus:border-ink focus:outline-none"
        onChange={(e) => { setQ(e.target.value); setOpen(true); setAt(0); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((n) => Math.min(n + 1, rows.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAt((n) => Math.max(n - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); choose(at); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && rows.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label="Dishes" className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-auto rounded-2xl border border-line bg-paper p-1.5 shadow-[0_16px_40px_rgb(28_21_18/0.16)]">
          {rows.map((r, i) => (
            <li key={r.id || "own"} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)} onMouseMove={() => setAt(i)} className={`flex cursor-pointer items-center gap-3 rounded-xl p-2 ${i === at ? "bg-tray" : ""}`}>
              {r.own ? <span className="grid size-11 flex-none place-items-center rounded-lg bg-flame-wash text-flame-deep"><Search size={18} aria-hidden /></span> : <DishPhoto id={r.id} className="size-11 flex-none rounded-lg" sizes="44px" />}
              <span className="min-w-0 truncate font-medium">{r.own ? `Search for “${r.name}”` : getDish(r.id).name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
