"use client";
import { ChevronDown, LoaderCircle, LocateFixed, MapPin, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PlaceInfo } from "@/lib/open-data";
import { locate, searchPlaces, setPlace, useApp } from "@/lib/store";

export function PlaceButton() {
  const { place, placeBusy } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => { setOpen(true); dialog.current?.showModal(); }} className="press flex min-h-11 max-w-full min-w-0 items-center gap-2.5 rounded-full py-1 pr-3 pl-1 text-left leading-tight hover:bg-paper" aria-label={`Delivering to ${place?.name ?? "your area"}. Change place`}>
        <span className="grid size-10 flex-none place-items-center rounded-full bg-paper shadow-card">{placeBusy ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : <MapPin size={18} aria-hidden />}</span>
        <span className="min-w-0"><span className="block text-[12px] font-semibold text-soot">Delivering to</span><span className="flex items-center gap-1 font-extrabold"><span className="min-w-0 truncate">{place?.name ?? "Choose a place"}</span><span className="tnum flex-none font-semibold text-soot max-sm:hidden">{place?.pin}</span><ChevronDown size={15} className="flex-none" aria-hidden /></span></span>
      </button>
      <dialog ref={dialog} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }} aria-label="Choose a place" className="m-auto mt-[8vh] w-[min(520px,calc(100vw-24px))] rounded-[28px] bg-paper p-0 text-ink shadow-card backdrop:bg-black/50 backdrop:backdrop-blur-sm">
        {open && <Picker close={() => dialog.current?.close()} />}
      </dialog>
    </>
  );
}

function Picker({ close }: { close: () => void }) {
  const { recent } = useApp();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; places: PlaceInfo[] } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const text = q.trim();
  const digits = /^\d[\d\s]*$/.test(text);
  const askable = digits ? text.replace(/\s/g, "").length === 6 : text.length >= 3;

  useEffect(() => {
    if (!askable) return;
    let dead = false;
    const timer = setTimeout(() => {
      setBusy(true);
      setNote("");
      searchPlaces(text)
        .then(
          (places) => {
            if (dead) return;
            setFound({ q: text, places });
            if (!places.length) setNote(digits ? `We couldn’t place ${text}. Check the six digits, or type your area` : "No match in India. Try the town or a nearby landmark");
          },
          (e: Error) => { if (!dead) setNote(e.message); },
        )
        .finally(() => { if (!dead) setBusy(false); });
    }, digits ? 60 : 420);
    return () => { dead = true; clearTimeout(timer); };
  }, [text, askable, digits]);

  const choose = (p: PlaceInfo) => { void setPlace(p); close(); };
  const rows = askable ? (found?.q === text ? found.places : []) : text ? [] : recent;
  return (
    <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-[30px]">Where are you?</h2>
        <button type="button" onClick={close} className="press -mt-1 -mr-1 grid size-11 place-items-center rounded-full hover:bg-tray" aria-label="Close"><X size={22} /></button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (rows[0]) choose(rows[0]); }}>
        <label htmlFor="place-q" className="mt-1 block text-soot">Any pincode, town, college or area in India</label>
        <input id="place-q" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setNote(""); }} autoComplete="off" placeholder="Try 110016 or IIT Bombay" className="mt-3 h-14 w-full rounded-full bg-tray px-5 text-[19px] placeholder:text-soot focus:ring-2 focus:ring-flame focus:outline-none" />
      </form>
      <button type="button" disabled={busy} onClick={() => { setBusy(true); setNote(""); locate().then(choose, (e: Error) => setNote(e.message)).finally(() => setBusy(false)); }} className="press mt-2 flex min-h-12 items-center gap-2.5 rounded-xl px-1 font-semibold text-flame-deep hover:underline disabled:opacity-60">
        {busy ? <LoaderCircle size={19} className="animate-spin" aria-hidden /> : <LocateFixed size={19} aria-hidden />} Use my location
      </button>
      <p role="status" className={note ? "mt-1 text-chilli" : "sr-only"}>{note}</p>
      {rows.length > 0 && (
        <ul className="mt-2 max-h-[45vh] divide-y divide-line overflow-auto border-t border-line">
          {rows.map((p, i) => (
            <li key={`${p.name}${p.pin}${i}`}>
              <button type="button" onClick={() => choose(p)} className="press flex w-full items-baseline justify-between gap-4 rounded-lg px-1 py-3 text-left hover:bg-tray">
                <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-[15px] text-soot">{p.area}</span></span>
                <span className="tnum flex-none text-soot">{p.pin}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
