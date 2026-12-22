"use client";
import { Gift, MessageCircle, Plus, Send, X } from "lucide-react";
import qrcode from "qrcode-generator";
import { useMemo, useState } from "react";
import { far, toDoor } from "@/lib/geo";
import { addDeal, dropGift, redeem, removeToken, sendToken, useApp, vaultOptions } from "@/lib/store";
import { ADDON_PRICE, VAULT_DAYS, daysLeft, economics, live, type Token } from "@/lib/vault";
import { Badge, Button, Plate, Stat, rs } from "./ui";

const DEAL_DISHES = ["burger", "pizza", "momos", "chicken-biryani", "cold-coffee", "kathi-roll", "hakka-noodles", "masala-dosa", "shawarma", "brownie", "pav-bhaji", "paneer-tikka", "chocolate-shake", "veg-biryani", "sandwich", "pasta"];

/** The token as a scannable code. The shop would scan it to hand over the banked dish. */
function Qr({ text, className = "" }: { text: string; className?: string }) {
  const d = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    let path = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    return { n, path };
  }, [text]);
  return <svg viewBox={`-2 -2 ${d.n + 4} ${d.n + 4}`} className={`rounded-xl bg-white ${className}`} role="img" aria-label={`QR code for ${text}`} shapeRendering="crispEdges"><path d={d.path} fill="#1a120e" /></svg>;
}

function TokenCard({ t }: { t: Token }) {
  const { cart } = useApp();
  const [sending, setSending] = useState(false);
  const [from, setFrom] = useState("");
  const ok = live(t);
  const inCart = cart.some((l) => l.token === t.id);
  const left = daysLeft(t);
  return (
    <li className={`card relative overflow-hidden p-4 sm:p-5 ${ok ? "" : "opacity-70"}`}>
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <Plate id={t.dish} className="size-14 flex-none" sizes="56px" />
            <div className="min-w-0">
              <p className="truncate text-[19px] leading-tight font-extrabold">{t.name}</p>
              <p className="truncate font-semibold text-soot">{t.shop.name}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {t.state === "redeemed" ? <Badge tint="sky">Redeemed{t.addon ? " with a drink" : ""}</Badge> : t.state === "sent" ? <Badge tint="sky">Sent to a friend</Badge> : ok ? <Badge tint={left <= 3 ? "rose" : "lime"}>{left} {left === 1 ? "day" : "days"} left</Badge> : <Badge tint="rose">Expired</Badge>}
            {t.from && <Badge tint="peach"><Gift size={13} aria-hidden /> From {t.from}</Badge>}
            <span className="tnum text-[14px] font-bold tracking-wide text-soot">{t.code}</span>
          </div>
        </div>
        {ok && <Qr text={t.code} className="size-24 flex-none sm:size-28" />}
      </div>
      {ok && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={inCart} onClick={() => redeem(t.id, false)}>{inCart ? "In your cart" : "Redeem now"}</Button>
          {!inCart && <Button kind="soft" onClick={() => redeem(t.id, true)}><Plus size={16} aria-hidden /> Add a drink, ~{rs(ADDON_PRICE)}</Button>}
          {!t.from && <Button kind="quiet" aria-expanded={sending} onClick={() => setSending(!sending)}><Send size={16} aria-hidden /> Send to a friend</Button>}
        </div>
      )}
      {ok && sending && (
        <form className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-tray p-2" onSubmit={(e) => { e.preventDefault(); const url = sendToken(t.id, from); if (url) window.open(url, "_blank", "noopener"); setSending(false); }}>
          <label htmlFor={`from-${t.id}`} className="sr-only">Your name</label>
          <input id={`from-${t.id}`} value={from} onChange={(e) => setFrom(e.target.value)} maxLength={24} placeholder="Your name, so they know" className="h-11 min-w-0 flex-1 rounded-full bg-paper px-4 font-semibold placeholder:font-medium placeholder:text-soot focus:ring-2 focus:ring-flame focus:outline-none" />
          <button type="submit" className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1fa855] px-4 font-bold text-white hover:brightness-105"><MessageCircle size={18} aria-hidden /> Open WhatsApp</button>
        </form>
      )}
      {!ok && <button type="button" onClick={() => removeToken(t.id)} aria-label={`Remove ${t.name} from the list`} className="press absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-tray hover:bg-line"><X size={16} /></button>}
    </li>
  );
}

export function Vault() {
  const { vault, gift, place, placeBusy, cart } = useApp();
  const deals = useMemo(() => (place?.shops.length ? vaultOptions(place, DEAL_DISHES).slice(0, 8) : []), [place]);
  const e = economics(vault);
  const banked = vault.filter((t) => live(t));
  const rest = vault.filter((t) => !live(t));
  return (
    <main className="page pt-6 pb-16 lg:pt-10">
      {gift && (
        <div className="rise mb-6 flex items-center gap-4 rounded-[28px] bg-lime p-4 shadow-card sm:p-5">
          <Plate id={gift.dish} className="size-16 flex-none" sizes="64px" />
          <p className="min-w-0 flex-1"><span className="block text-[19px] font-extrabold">{gift.from} sent you {gift.name.toLowerCase()}</span><span className="font-semibold text-soot">From {gift.shop.name}, already paid for. It’s in your Vault below.</span></p>
          <button type="button" onClick={dropGift} aria-label="Close" className="press grid size-10 flex-none place-items-center rounded-full bg-paper/70 hover:bg-paper"><X size={18} /></button>
        </div>
      )}
      <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
        <div>
          <h1 className="max-w-[16ch] text-[clamp(38px,5.6vw,68px)] leading-[0.95] tracking-[-0.035em]">Buy one, get one, <span className="text-flame">eat one</span></h1>
          <p className="mt-4 max-w-[54ch] text-[18px] text-soot">Deals for two don’t help when you eat alone. Eat one hot today and bank the free second dish as a {VAULT_DAYS}-day token. Redeem it next week, add a drink, or send it to a friend.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat tint="lime" label="Waiting" value={e.waiting} />
          <Stat tint="peach" label="Paid upfront" value={rs(e.upfront)} />
          <Stat tint="sky" label="Redeemed" value={e.visits} />
          <Stat tint="rose" label="Gifted" value={e.shared} />
        </div>
      </div>

      <div className="mt-10 grid items-start gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <section aria-label="Deals for two nearby">
          <h2 className="text-[clamp(26px,3vw,34px)]">Deals for two near {place?.name ?? "you"}</h2>
          <p className="mt-1 font-semibold text-soot">Sample offers on real nearby shops. Live offers would come from Swiggy.</p>
          {placeBusy || !place ? <div className="mt-5 grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-[28px] bg-paper/70" />)}</div>
            : !deals.length ? <p className="card mt-5 p-5">No deals for two near {place.name} right now. Try a busier area.</p>
            : (
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {deals.map((m) => { const had = cart.find((l) => l.key === `food:${m.item.id}`); return (
                  <li key={m.item.id} className="card flex flex-col p-4">
                    <div className="flex items-start gap-3">
                      <Plate id={m.dish} className="size-[72px] flex-none" sizes="72px" />
                      <div className="min-w-0 flex-1">
                        <Badge tint="rose">Buy 1 get 1</Badge>
                        <p className="mt-1.5 truncate text-[18px] leading-tight font-extrabold">{m.item.name}</p>
                        <p className="truncate font-semibold text-soot">{m.shop.name} · {far(toDoor(place, m.shop))}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="tnum"><span className="text-[20px] font-extrabold">~{rs(m.item.price)}</span> <span className="font-semibold text-soot line-through">{rs(m.item.price * 2)}</span></p>
                      <Button className="min-h-10! px-4!" disabled={!!had?.bank} onClick={() => addDeal(m)}>{had?.bank ? "In cart, banking 1" : "Eat 1, bank 1"}</Button>
                    </div>
                  </li>
                ); })}
              </ul>
            )}
        </section>

        <section aria-label="Your Vault" className={`lg:sticky lg:top-24 ${vault.length ? "max-lg:order-first" : ""}`}>
          <h2 className="text-[clamp(26px,3vw,34px)]">Your Vault</h2>
          {!vault.length ? (
            <div className="card mt-5 p-5">
              <p className="text-[18px] font-extrabold">Nothing banked yet</p>
              <ol className="mt-2 grid list-decimal gap-1 pl-5 font-semibold text-soot">
                <li>Pick a deal for two</li>
                <li>Keep “Bank the extra” on in your cart</li>
                <li>Place a test order. The second dish lands here.</li>
              </ol>
            </div>
          ) : (
            <ul className="mt-5 grid gap-3">{[...banked, ...rest].map((t) => <TokenCard key={t.id} t={t} />)}</ul>
          )}
          <div className="relative mt-5 overflow-hidden rounded-[28px] bg-[#1d130e] p-5 text-[#fff4ea] shadow-card">
            <div className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-[#ff6a17]/40 blur-3xl" aria-hidden />
            <p className="relative text-[18px] font-extrabold">Why Swiggy would fund this</p>
            <ul className="relative mt-2 grid gap-1.5 text-[15px] font-medium text-[#e9d6c8]">
              <li>No new discount: it runs on deals restaurants already offer.</li>
              <li>The full ticket is paid on day one, and a second visit follows within {VAULT_DAYS} days.</li>
              <li>The second visit is a chance to add a drink or a side, about {rs(ADDON_PRICE)} each.</li>
            </ul>
            {vault.length > 0 && <p className="tnum relative mt-3 font-bold">Your Vault so far: {rs(e.upfront)} paid upfront, {e.visits} second {e.visits === 1 ? "visit" : "visits"}, {rs(e.addon)} in add-ons.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
