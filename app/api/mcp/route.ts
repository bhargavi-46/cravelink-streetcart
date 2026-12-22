import { LIVE_READ_TOOLS, type RpcRequest, type ToolName } from "@/lib/mcp/contract";

const PATHS = { food: "/food", im: "/im" } as const;
const rpcError = (message: string, status: number, code = -32603) => Response.json({ jsonrpc: "2.0", id: 0, error: { code, message } }, { status });

/** Tells the page whether search calls can go to Swiggy's real MCP, without revealing any setting. */
export function GET() {
  return Response.json({ live: Boolean(process.env.SWIGGY_MCP_PROXY_URL) });
}

/**
 * Forwards read-only tool calls to SWIGGY_MCP_PROXY_URL. Keeps any token on the server.
 * Cart and order tools are refused here, whatever the browser asks for.
 */
export async function POST(req: Request) {
  const base = process.env.SWIGGY_MCP_PROXY_URL;
  if (!base) return rpcError("Live mode is off: SWIGGY_MCP_PROXY_URL is not set in .env.local", 503);

  let body: { server?: string; request?: RpcRequest };
  try { body = await req.json(); } catch { return rpcError("Invalid JSON", 400, -32700); }

  const path = PATHS[body.server as keyof typeof PATHS];
  const rpc = body.request;
  if (!path || rpc?.method !== "tools/call" || !LIVE_READ_TOOLS.includes(rpc.params?.name as ToolName)) {
    return rpcError("Only search tools can run live", 403, -32003);
  }

  try {
    const token = process.env.SWIGGY_MCP_TOKEN;
    const res = await fetch(base.replace(/\/$/, "") + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(rpc),
      signal: AbortSignal.timeout(8000),
    });
    const text = await res.text();
    // Some proxies answer as a one-message event stream.
    const json = text.startsWith("{") ? text : text.split("\n").find((l) => l.startsWith("data:"))?.slice(5);
    return Response.json(JSON.parse(json ?? ""), { status: res.ok ? 200 : 502 });
  } catch {
    return rpcError("The MCP proxy did not answer", 502);
  }
}
