import type { Campus, Mode, ServerId, TraceEntry } from "../types";
import { LIVE_READ_TOOLS, type Envelope, type RpcRequest, type RpcResponse, type ToolArgs, type ToolName } from "./contract";
import { sandbox } from "./sandbox";

export interface CallResult<T> { ok: boolean; data?: T; error?: string; source: Mode }
type OnTrace = (entry: TraceEntry) => void;

let seq = 0;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const latency = () => 180 + Math.round(Math.random() * 270);

export function wrap(id: number, env: Envelope): RpcResponse {
  const text = env.success ? env.message ?? "OK" : env.error?.message ?? "Request failed";
  return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], structuredContent: env, ...(env.success ? {} : { isError: true }) } };
}

/** Swiggy puts data in structuredContent, or in a JSON envelope inside the first text block. */
export function unwrap(res: RpcResponse): Envelope {
  if (res.error) return { success: false, error: { message: res.error.message } };
  const s = res.result?.structuredContent as (Envelope & Record<string, unknown>) | undefined;
  if (s && Object.keys(s).length) return "success" in s ? s : { success: !res.result?.isError, data: s };
  const text = res.result?.content?.[0]?.text ?? "";
  if (res.result?.isError) return { success: false, error: { message: text || "Request failed" } };
  try { return JSON.parse(text) as Envelope; } catch { return { success: false, error: { message: "Unreadable response" } }; }
}

export function createClient(getMode: () => Mode, onTrace: OnTrace) {
  async function call<T, N extends ToolName = ToolName>(server: ServerId, name: N, args: ToolArgs[N], campus: Campus, purpose: string): Promise<CallResult<T>> {
    const request: RpcRequest = { jsonrpc: "2.0", id: ++seq, method: "tools/call", params: { name, arguments: args } };
    const base = { server, tool: name, purpose, request } as const;

    if (getMode() === "live" && LIVE_READ_TOOLS.includes(name)) {
      const live: TraceEntry = { ...base, id: request.id, at: Date.now(), status: "pending", source: "live" };
      onTrace(live);
      const t = performance.now();
      try {
        const res = await fetch("/api/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ server, request }) });
        const body = (await res.json()) as RpcResponse;
        const env = unwrap(body);
        const ms = Math.round(performance.now() - t);
        onTrace({ ...live, status: env.success ? "ok" : "error", ms, response: body });
        if (env.success) return { ok: true, data: env.data as T, source: "live" };
      } catch {
        onTrace({ ...live, status: "error", ms: Math.round(performance.now() - t), response: { error: "Proxy not reachable" } });
      }
      // Fall through: the sandbox answers, and the trace shows both attempts.
    }

    const id = ++seq;
    const entry: TraceEntry = { ...base, id, at: Date.now(), status: "pending", source: "sandbox" };
    onTrace(entry);
    const ms = latency();
    await wait(ms);
    const env = sandbox(name, args, campus);
    const gated = !env.success && server === "im" && name === "search_products";
    onTrace({ ...entry, status: env.success ? "ok" : gated ? "gated" : "error", ms, response: wrap(request.id, env) });
    return env.success ? { ok: true, data: env.data as T, source: "sandbox" } : { ok: false, error: env.error?.message, source: "sandbox" };
  }

  /** Work this app does itself. Logged beside the MCP calls so the two are never confused. */
  function layer(tool: string, purpose: string, request: unknown, response: unknown) {
    onTrace({ id: ++seq, at: Date.now(), server: "layer", tool, purpose, status: "ok", source: "sandbox", request, response });
  }

  return { call, layer };
}
