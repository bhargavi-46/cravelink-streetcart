"use client";
import { ArrowRight, Camera, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { readTransfer } from "@/lib/intake";
import { clearError, submitDrop, submitText, useApp } from "@/lib/store";

interface SpeechResult { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface Recogniser { lang: string; interimResults: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: SpeechResult) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const speech = () => {
  const w = window as unknown as Record<string, (new () => Recogniser) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

/** Photos can be dropped or pasted anywhere on the page, not only on the box. */
export function DropAnywhere() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("input, textarea, [contenteditable]");
    const enter = (e: DragEvent) => { e.preventDefault(); depth++; setOver(true); };
    const leave = () => { depth = Math.max(0, depth - 1); if (!depth) setOver(false); };
    const hover = (e: DragEvent) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"; };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setOver(false);
      const d = e.dataTransfer && readTransfer(e.dataTransfer);
      if (d) void submitDrop(d);
    };
    const paste = (e: ClipboardEvent) => {
      const d = e.clipboardData && readTransfer(e.clipboardData);
      if (!d || (typing(e.target) && !d.file && !(d.imageUrl && !e.clipboardData?.getData("text/plain")))) return;
      e.preventDefault();
      void submitDrop(d);
    };
    document.addEventListener("dragenter", enter);
    document.addEventListener("dragleave", leave);
    document.addEventListener("dragover", hover);
    document.addEventListener("drop", drop);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("dragenter", enter);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("dragover", hover);
      document.removeEventListener("drop", drop);
      document.removeEventListener("paste", paste);
    };
  }, []);
  if (!over) return null;
  return <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-3xl border-4 border-dashed border-ink bg-flame/95 text-center"><p className="text-[clamp(32px,6vw,64px)] leading-none font-bold">Drop it here</p></div>;
}

export function Composer({ compact }: { compact?: boolean }) {
  const { error } = useApp();
  const [text, setText] = useState("");
  const [live, setLive] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const rec = useRef<Recogniser | null>(null);
  useEffect(() => () => { const r = rec.current; if (r) { r.onend = null; r.abort(); } }, []);

  const speak = () => {
    clearError();
    setVoiceNote("");
    if (live) { rec.current?.stop(); return; }
    const Rec = speech();
    if (!Rec) { setVoiceNote("This browser can’t listen. Use Chrome, or type it"); return; }
    const r = new Rec();
    let said = "";
    r.lang = "en-IN";
    r.interimResults = true;
    r.onresult = (e) => { said = Array.from(e.results, (x) => x[0].transcript).join(" "); setText(said); };
    r.onerror = (e) => setVoiceNote(e.error === "not-allowed" ? "The microphone is blocked. Allow it from the address bar, or type it" : e.error === "no-speech" ? "We didn’t hear anything. Try again" : "Voice didn’t work this time. Type it instead");
    r.onend = () => { setLive(false); if (said.trim()) void submitText(said, true); };
    rec.current = r;
    try { r.start(); setLive(true); } catch { setVoiceNote("Voice didn’t start. Type it instead"); }
  };
  const tool = "press inline-flex min-h-11 items-center gap-2 rounded-full px-3 sm:px-4 leading-none font-semibold hover:bg-tray";
  const message = error ?? voiceNote;
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); void submitText(text); }} className={`rounded-[26px] bg-paper p-2 focus-within:ring-3 focus-within:ring-ink ${compact ? "border border-line" : "shadow-[0_18px_50px_rgb(120_35_0/0.28)]"}`}>
        <label htmlFor="crave" className="sr-only">Link, dish or craving</label>
        <input id="crave" value={text} onChange={(e) => { setText(e.target.value); clearError(); setVoiceNote(""); }} autoComplete="off" enterKeyHint="search" aria-invalid={!!error} aria-describedby="crave-note" placeholder={live ? "Listening…" : "Paste a link or type a craving"} className="h-14 w-full rounded-2xl px-4 text-[19px] placeholder:text-soot focus:outline-none sm:h-16 sm:text-[22px]" />
        <div className="flex items-center gap-1">
          <input ref={file} type="file" accept="image/*,video/*,.heic,.heif,.avif" className="sr-only" tabIndex={-1} aria-label="Choose a food photo or video" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void submitDrop({ file: f, hint: f.name.replace(/\.\w+$/, "").replace(/[-_.]+/g, " ") }); }} />
          <button type="button" className={tool} onClick={() => file.current?.click()}><Camera size={20} aria-hidden /> Photo</button>
          <button type="button" className={`${tool} ${live ? "bg-chilli-wash text-chilli" : ""}`} aria-pressed={live} onClick={speak}>{live ? <Square size={17} fill="currentColor" aria-hidden /> : <Mic size={20} aria-hidden />} {live ? "Stop" : "Speak"}</button>
          <button type="submit" className="press ml-auto inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 leading-none font-semibold whitespace-nowrap text-white hover:bg-[#3a2f2a]">Find it <ArrowRight size={18} className="max-[360px]:hidden" aria-hidden /></button>
        </div>
      </form>
      <p id="crave-note" role="status" className={message ? `mt-3 rounded-xl px-4 py-2.5 font-medium ${compact ? "bg-chilli-wash text-chilli" : "bg-ink text-white"}` : "sr-only"}>{message}</p>
    </div>
  );
}
