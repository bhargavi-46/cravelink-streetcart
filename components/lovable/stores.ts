"use client";
import { useSyncExternalStore } from "react";

/**
 * Small stores for things that change often but matter to one corner of the page: the MCP log, the toast
 * and what is being typed. Keeping them out of the app's state means a keystroke or a log line re-renders
 * only the component that shows it, not every screen.
 */
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T | ((previous: T) => T)) {
      const resolved = typeof next === "function" ? (next as (previous: T) => T)(value) : next;
      if (Object.is(resolved, value)) return;
      value = resolved;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    initial,
  };
}
type Store<T> = ReturnType<typeof createStore<T>>;

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, () => store.initial);
}

export type Server = "food" | "im" | "dineout" | "local";
/**
 * Where an answer came from. "simulated": this demo answered with Swiggy's tool name and response shape.
 * "live": Swiggy's MCP answered. "live-failed": a live call failed, so the simulated answer stands.
 * "prototype": work this app does that no Swiggy MCP tool covers today.
 */
export type Source = "simulated" | "live" | "live-pending" | "live-failed" | "prototype";

export interface TraceLine {
  id: string;
  rpcId: number;
  tool: string;
  server: Server;
  endpoint: string;
  latency: number;
  status: "ok" | "gated" | "error";
  source: Source;
  time: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  liveError?: string;
}

export const traceStore = createStore<TraceLine[]>([]);
export const toastStore = createStore<string>("");
export const draftStore = createStore<string>("");

let toastTimer = 0;
export function showToast(message: string) {
  toastStore.set(message);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastStore.set(""), 3800);
}
