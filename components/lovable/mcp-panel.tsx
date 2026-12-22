"use client";
import { ArrowRight, Plug, X } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { traceStore, useStore, type Source, type TraceLine } from "./stores";

export const SCENARIOS = [
  { n: 1, title: "Reel → Diu 362520", desc: "Hyderabad buffet Reel, closest local match" },
  { n: 2, title: "Photo → kettle kit in Bengaluru", desc: "Hakka noodles, kettle-only kit on Instamart" },
  { n: 3, title: "Fill a 3-shop StreetCart", desc: "Three Diu shops, one rider, one fee" },
  { n: 4, title: "Hyderabad Dineout buffet", desc: "500007, exact spot, ₹299 table in one tap" },
  { n: 5, title: "MessSkip → approval → wallet", desc: "Hostel approves 4 skips, the credit pays the table" },
  { n: 6, title: "Vault: bank the 2nd biryani", desc: "Buy 1 Get 1 in Diu, eat one, bank one for 14 days" },
  { n: 7, title: "StreetCart when things go wrong", desc: "A shop closes, a kitchen runs late, a pickup is cancelled" },
] as const;
export type ScenarioNumber = (typeof SCENARIOS)[number]["n"];

const SOURCE_LABEL: Record<Source, string> = { simulated: "Simulated", live: "Live Swiggy", "live-pending": "Asking Swiggy…", "live-failed": "Live failed", prototype: "Prototype" };

function rpcText(trace: TraceLine): string {
  if (trace.server === "local") return `Not a Swiggy MCP tool: this prototype does it itself.\n\n${trace.tool}(${JSON.stringify(trace.input, null, 2)})\n\n→ ${JSON.stringify(trace.output, null, 2)}`;
  const request = { jsonrpc: "2.0", id: trace.rpcId, method: "tools/call", params: { name: trace.tool, arguments: trace.input } };
  const response = {
    jsonrpc: "2.0",
    id: trace.rpcId,
    result: trace.status === "ok" ? { structuredContent: { success: true, data: trace.output } } : { isError: true, structuredContent: { success: false, error: trace.output } },
  };
  const failed = trace.liveError ? `\n\n✕ Live call failed: ${trace.liveError}\nThe simulated answer above was used instead.` : "";
  return `→ POST ${trace.endpoint}\n${JSON.stringify(request, null, 2)}\n\n← ${trace.latency} ms (${SOURCE_LABEL[trace.source].toLowerCase()})\n${JSON.stringify(response, null, 2)}${failed}`;
}

/** One log line. Its JSON is only built when the line is opened. */
const Entry = memo(function Entry({ trace, first }: { trace: TraceLine; first: boolean }) {
  const [open, setOpen] = useState(first);
  return (
    <details className={`ck-log-entry is-${trace.status}`} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <i className={`is-${trace.server}`} aria-hidden />
        <strong>{trace.tool}</strong>
        <span className={`ck-src is-${trace.source}`}>{SOURCE_LABEL[trace.source]}</span>
        <span className="ck-log-status">{trace.status === "ok" ? "200" : trace.status === "gated" ? "not here" : "error"}</span>
      </summary>
      {open && <div className="ck-log-detail"><span>{trace.endpoint} · {trace.latency} ms · {trace.time}</span><pre>{rpcText(trace)}</pre></div>}
    </details>
  );
});

function Log() {
  const traces = useStore(traceStore);
  const count = (source: Source) => traces.filter((trace) => trace.source === source).length;
  return (
    <>
      <div className="ck-log-head">
        <h3 className="ck-label">JSON-RPC log <span className="ck-log-count tnum">{traces.length}</span></h3>
        <span className="ck-endpoints"><span><i className="is-food" /> food</span><span><i className="is-im" /> im</span><span><i className="is-dineout" /> dineout</span><span><i className="is-local" /> app</span></span>
      </div>
      {traces.length > 0 && (
        <p className="ck-log-sum tnum">
          <span className="ck-src is-simulated">{count("simulated")} simulated</span>
          <span className="ck-src is-live">{count("live")} live</span>
          {count("live-failed") > 0 && <span className="ck-src is-live-failed">{count("live-failed")} live failed</span>}
          <span className="ck-src is-prototype">{count("prototype")} prototype</span>
          <span>{traces.filter((trace) => trace.status === "gated").length} not available here</span>
        </p>
      )}
      <div className="ck-log" aria-label="Swiggy MCP calls">
        {traces.length === 0 ? <p className="ck-log-empty">Nothing yet. Run a scenario above, or use the app: each search, add, booking and order shows up here.</p> : traces.map((trace, index) => <Entry key={trace.id} trace={trace} first={index === 0} />)}
      </div>
    </>
  );
}

type Check = { state: "idle" | "checking" } | { state: "live"; ms: number; detail: string } | { state: "off" | "failed"; detail: string };

export function McpPanel({ open, onClose, onScenario, live, place }: { open: boolean; onClose: () => void; onScenario: (n: ScenarioNumber) => void; live: boolean; place: { label: string; pin: string; lat: number; lng: number } }) {
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    // Over the page (narrow screens), focus moves in; docked beside it, the page keeps focus.
    if (!window.matchMedia("(min-width: 1100px)").matches) closeRef.current?.focus();
    return () => opener?.focus?.({ preventScroll: true });
  }, [open]);

  /** Sends one real read-only call through the server, so the panel says plainly whether Swiggy answered. */
  const testLive = () => {
    setCheck({ state: "checking" });
    const began = performance.now();
    fetch("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ server: "food", request: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "search_restaurants", arguments: { query: "biryani", latitude: place.lat, longitude: place.lng } } } }),
    })
      .then(async (response) => ({ response, body: (await response.json()) as { error?: { message?: string }; result?: unknown } }))
      .then(({ response, body }) => {
        const ms = Math.round(performance.now() - began);
        if (response.ok && !body.error) setCheck({ state: "live", ms, detail: `search_restaurants answered for ${place.label} ${place.pin}` });
        else setCheck({ state: response.status === 503 ? "off" : "failed", detail: body.error?.message ?? `HTTP ${response.status}` });
      })
      .catch(() => setCheck({ state: "failed", detail: "The app's server didn't answer" }));
  };

  return (
    <aside className={`ck-panel ${open ? "is-open" : ""}`} aria-label="How it works" inert={!open}>
      <header className="ck-panel-head">
        <div><h2>How it works</h2><p>Every tap calls a Swiggy MCP tool. The log says which answers are simulated.</p></div>
        <button ref={closeRef} type="button" className="ck-icon-btn" aria-label="Close How it works" onClick={onClose}><X size={20} aria-hidden /></button>
      </header>
      <div className="ck-panel-body">
        <div className={`ck-conn ${check.state === "live" ? "is-live" : check.state === "off" || check.state === "failed" ? "is-off" : ""}`}>
          <p>
            <strong>{live ? "Swiggy MCP connected for searches" : "Demo mode: answers are simulated"}</strong>
            {live ? "Searches go to Swiggy's real MCP. Carts, orders and bookings never leave this demo." : "Tool names and response shapes follow Swiggy's MCP reference. Set a Swiggy MCP proxy on the server to send searches live."}
          </p>
          <button type="button" className="ck-btn ck-btn-ghost ck-btn-sm" onClick={testLive} disabled={check.state === "checking"}><Plug size={16} aria-hidden /> {check.state === "checking" ? "Checking…" : "Test the live connection"}</button>
          {check.state === "live" && <p className="ck-conn-result" role="status">Live: Swiggy answered in {check.ms} ms. {check.detail}.</p>}
          {(check.state === "off" || check.state === "failed") && <p className="ck-conn-result" role="status">{check.state === "off" ? "Not connected" : "Live call failed"}: {check.detail}. The demo keeps using simulated answers, marked in the log.</p>}
        </div>
        <h3 className="ck-label">Run a scenario</h3>
        <ol className="ck-scenarios">
          {SCENARIOS.map((item) => (
            <li key={item.n}><button type="button" onClick={() => onScenario(item.n)}><b className="tnum">0{item.n}</b><span><strong>{item.title}</strong><small>{item.desc}</small></span><ArrowRight size={18} aria-hidden /></button></li>
          ))}
        </ol>
        <Log />
        <p className="ck-fine">“Prototype” lines are things no Swiggy MCP tool does today, such as Vault tokens and hostel approval; a real build would add them on Swiggy’s side.</p>
      </div>
    </aside>
  );
}
