"use client";
import { setMode, setTrace, useApp } from "@/lib/store";
import type { TraceEntry } from "@/lib/types";
import { Drawer } from "./cart";
import { Segments } from "./ui";

const WHO = { food: "Swiggy Food", im: "Instamart", layer: "This app" };
const show = (x: unknown) => { const s = JSON.stringify(x, null, 2) ?? ""; return s.length > 4000 ? `${s.slice(0, 4000)}\n…` : s; };

/** What the app does behind each screen, for judges and developers. */
export function Trace() {
  const { trace, traceOpen, mode } = useApp();
  return (
    <Drawer open={traceOpen} close={() => setTrace(false)} title="How it works">
      <div className="min-h-0 flex-1 overflow-auto px-6 pb-5">
        <p>The app speaks to Swiggy the way Swiggy’s own developer tools (MCP) expect. We don’t have partner access yet, so our own server answers those calls in the same format, using real places from OpenStreetMap and estimated prices.</p>
        <div className="mt-4"><Segments label="Where answers come from" value={mode} onChange={setMode} options={[{ id: "sandbox", label: "Our data" }, { id: "live", label: "Try Swiggy live" }]} /></div>
        {mode === "live" && <p className="mt-2 text-[15px] text-soot">Searches go to Swiggy first and fall back to our data. It needs a partner connection on the server. Orders never go live.</p>}
        <h3 className="mt-7 text-[20px]">Latest steps</h3>
        {!trace.length && <p className="mt-2 text-soot">Search for something and each step shows up here.</p>}
        <ol className="mt-2 divide-y divide-line border-y border-line empty:hidden">{trace.toReversed().map((t) => <Step key={t.id} t={t} />)}</ol>
      </div>
    </Drawer>
  );
}
function Step({ t }: { t: TraceEntry }) {
  return (
    <li><details className="group py-3">
      <summary className="list-none"><span className="flex items-baseline justify-between gap-3"><span className="font-semibold group-open:underline">{t.purpose}</span><span className={`flex-none text-[15px] ${t.status === "error" ? "text-chilli" : "text-soot"}`}>{t.status === "error" ? "failed" : t.status === "pending" ? "…" : t.ms ? `${t.ms} ms` : "done"}</span></span><span className="text-[15px] text-soot">{WHO[t.server]}: <code className="font-mono text-[13px]">{t.tool}</code>{t.source === "live" ? ", live" : ""}</span></summary>
      <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-tray p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words">{show(t.request)}{t.response !== undefined ? `\n\n${show(t.response)}` : ""}</pre>
    </details></li>
  );
}
