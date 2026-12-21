"use client";
import { Check, ChevronsUp, PanelRight, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { CAMPUS_LIST } from "@/data/campuses";
import { SCENARIOS, getState, nextBeat, restart, runScenario, setBar, setCampus, setInspector, setMode, useApp } from "@/lib/store";
import type { CampusId, Mode } from "@/lib/types";
import { Button } from "./ui";

export const Key = ({ children }: { children: React.ReactNode }) => <kbd className="num rounded-[5px] border border-line bg-surface px-1.5 text-[11px] leading-[18px] text-slate">{children}</kbd>;

/** 1 2 3 run a scenario, N or → plays the next step, I toggles the inspector, R restarts, Ctrl or Cmd + . hides the bar. */
export function useStageKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = getState();
      if ((e.ctrlKey || e.metaKey) && e.key === ".") { e.preventDefault(); setBar(!s.bar); return; }
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest("input, textarea, select, [role=tab]")) return;
      if (e.key >= "1" && e.key <= "3") void runScenario(+e.key - 1);
      else if (e.key === "n" || e.key === "N" || e.key === "ArrowRight") void nextBeat();
      else if (e.key === "i" || e.key === "I") setInspector(!s.inspector);
      else if (e.key === "r" || e.key === "R") restart();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function DirectorBar() {
  const s = useApp();
  if (!s.bar) return null;
  const icon = "press grid size-9 flex-none place-items-center rounded-[10px] text-slate hover:bg-well hover:text-ink";
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2 lg:h-14 lg:flex-nowrap lg:py-0">
      <p className="font-head text-[14px] font-semibold whitespace-nowrap max-xl:hidden">Swiggy Campus <span className="font-medium text-slate">CraveLink × StreetCart</span></p>
      <div role="group" aria-label="Demo scenarios" className="flex gap-1 overflow-x-auto xl:mx-auto">
        {SCENARIOS.map((x, i) => (
          <button key={x.title} type="button" aria-pressed={s.scenario === i} onClick={() => void runScenario(i)} className={`press flex h-9 flex-none items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium ${s.scenario === i ? "bg-ink text-surface" : "hover:bg-well"}`}>
            <span className={`num text-[12px] ${s.scenario === i ? "" : "text-slate"}`}>{i + 1}</span>{x.title}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 max-lg:w-full">
        <label className="sr-only" htmlFor="pin">Campus pin code</label>
        <select id="pin" value={s.campus} onChange={(e) => setCampus(e.target.value as CampusId)} className="h-9 min-w-0 rounded-[10px] border border-line bg-surface px-2 text-[13px] font-medium max-lg:flex-1">
          {CAMPUS_LIST.map((c) => <option key={c.id} value={c.id}>{c.pin} {c.id === "diu" ? "Diu" : "Koramangala"}</option>)}
        </select>
        <label className="sr-only" htmlFor="mode">Data source</label>
        <select id="mode" value={s.mode} onChange={(e) => setMode(e.target.value as Mode)} className="h-9 min-w-0 rounded-[10px] border border-line bg-surface px-2 text-[13px] font-medium max-lg:flex-1">
          <option value="sandbox">Sandbox data</option><option value="live">Live search</option>
        </select>
        <button type="button" className={`${icon}`} onClick={restart} aria-label="Restart the demo" title="Restart (R)"><RotateCcw size={17} strokeWidth={1.75} /></button>
        <button type="button" className={`${icon} ${s.inspector ? "bg-well text-ink!" : ""}`} aria-pressed={s.inspector} onClick={() => setInspector(!s.inspector)} aria-label="Show the inspector" title="Inspector (I)"><PanelRight size={17} strokeWidth={1.75} /></button>
        <button type="button" className={`${icon} max-lg:hidden`} onClick={() => setBar(false)} aria-label="Hide controls for recording" title="Hide controls (Ctrl + .)"><ChevronsUp size={17} strokeWidth={1.75} /></button>
      </div>
    </header>
  );
}

/** The presenter's script. Each step drives the real app, so clicking by hand works just as well. */
export function RunSheet() {
  const s = useApp();
  if (!s.bar) return null;
  const sc = s.scenario === null ? null : SCENARIOS[s.scenario];
  if (!sc) {
    return (
      <aside className="w-60 max-[1280px]:hidden" aria-label="Demo script">
        <h2 className="text-[16px] font-semibold">Run a demo</h2>
        <p className="mt-1 text-slate">Pick a scenario above, or use the phone by hand.</p>
        <dl className="mt-4 grid grid-cols-[76px_1fr] gap-y-2 text-[13px]">
          {[["1 2 3", "Start a scenario"], ["N", "Next step"], ["I", "Inspector"], ["R", "Restart"], ["Ctrl .", "Hide controls"]].map(([k, v]) => <div key={k} className="contents"><dt><Key>{k}</Key></dt><dd className="text-slate">{v}</dd></div>)}
        </dl>
      </aside>
    );
  }
  const finished = s.beat >= sc.beats.length;
  return (
    <aside className="w-60 max-[1280px]:hidden" aria-label="Demo script">
      <h2 className="text-[16px] font-semibold">{sc.title}</h2>
      <p className="text-slate">{sc.place}</p>
      <ol className="mt-4 space-y-2.5">
        {[sc.opening, ...sc.beats.map((b) => b.label)].map((label, i) => {
          const done = i <= s.beat && !(i === 0 && s.running && s.beat === 0);
          const next = i === s.beat + 1;
          return (
            <li key={label} className={`flex gap-2 leading-5 ${next ? "font-medium" : "text-slate"}`} aria-current={next ? "step" : undefined}>
              <span className="grid h-5 w-4 flex-none place-items-center">{done ? <Check size={14} strokeWidth={2.25} className="text-herb-ink" /> : <span className={`size-1.5 rounded-full ${next ? "bg-ink" : "bg-line"}`} />}</span>{label}
            </li>
          );
        })}
      </ol>
      <Button kind="quiet" className="mt-5 h-10! px-3! text-[14px]!" disabled={s.running || s.placing || finished} onClick={() => void nextBeat()}>{finished ? "Script finished" : s.running ? "Playing" : "Next step"} {!finished && !s.running && <Key>N</Key>}</Button>
    </aside>
  );
}

/** Next step for windows too narrow for the run sheet. */
export function CompactNext() {
  const s = useApp();
  const b = s.scenario === null ? null : SCENARIOS[s.scenario].beats[s.beat];
  if (!s.bar || !b) return null;
  return <div className="border-b border-line bg-surface px-4 py-2 min-[1281px]:hidden"><button type="button" disabled={s.running || s.placing} onClick={() => void nextBeat()} className="press w-full rounded-[10px] py-1.5 text-left text-[13px] font-medium hover:bg-well disabled:text-slate"><span className="text-slate">Next: </span>{b.label}</button></div>;
}
