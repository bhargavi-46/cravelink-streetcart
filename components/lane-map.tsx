import type { RoutePlan } from "@/lib/plan";
import type { Campus } from "@/lib/types";

const W = 352, MID = 92, ROAD = 16;

const twoLines = (name: string) => {
  const w = name.split(" ");
  const cut = Math.ceil(w.length / 2);
  return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")].filter(Boolean);
};

/** True-to-scale along the lane. Only the shops in the route are named. `at` is the stop the rider has reached. */
export function LaneMap({ campus, plan, at, label }: { campus: Campus; plan: RoutePlan; at?: number; label: string }) {
  const local = campus.shops.filter((s) => s.xy && s.xy.x >= -50 && s.xy.x <= 400);
  const xs = local.map((s) => s.xy!.x);
  const min = Math.min(...xs), scale = (W - 112) / (Math.max(...xs) - min);
  const px = (x: number) => Math.round((44 + (x - min) * scale) * 10) / 10;
  const spots = local.map((s) => ({ s, x: px(s.xy!.x), up: s.xy!.y > 0, stop: plan.stops.findIndex((p) => p.shop.id === s.id) }));
  const stops = plan.stops.map((p) => spots.find((q) => q.s.id === p.shop.id)!);
  const door = (up: boolean) => (up ? MID - ROAD : MID + ROAD);

  let d = "";
  stops.forEach((q, i) => {
    d += i === 0 ? `M${q.x} ${door(q.up)}V${MID}` : `H${q.x}V${door(q.up)}V${MID}`;
  });
  const last = stops[stops.length - 1];
  const back = stops.some((q) => q.x > last.x);
  d += back ? `V${MID + 6}H${W - 10}` : `H${W - 10}`;
  const exitY = back ? MID + 6 : MID;

  const filler = [0, 1].flatMap((side) => Array.from({ length: 14 }, (_, i) => ({ up: side === 0, x: 4 + i * 26 })))
    .filter((f) => !spots.some((q) => q.up === f.up && Math.abs(q.x - (f.x + 10)) < 32));

  const rider = at === undefined ? null : at < stops.length ? { x: stops[at].x, y: MID } : { x: W - 14, y: exitY };

  return (
    <svg viewBox={`0 0 ${W} 184`} className="block w-full rounded-xl bg-well" role="img" aria-label={label}>
      <rect x="0" y={MID - ROAD} width={W} height={ROAD * 2} fill="#fff" />
      {filler.map((f, i) => <rect key={i} x={f.x} y={f.up ? 52 - (i % 3) * 4 : MID + ROAD + 4} width="20" height={20 + (i % 3) * 4} rx="2" fill="#E8E2D9" />)}
      {spots.map((q) => {
        const on = q.stop >= 0;
        const y = q.up ? MID - ROAD - 32 : MID + ROAD + 4;
        return (
          <g key={q.s.id}>
            <rect x={q.x - 20} y={y} width="40" height="28" rx="4" fill={on ? "#fff" : "#DDD5C9"} stroke={on ? "#1A1816" : "none"} strokeWidth="1.5" />
            {on && twoLines(q.s.name).map((t, i, a) => <text key={t} x={q.x} y={q.up ? y - 8 - (a.length - 1 - i) * 13 : y + 42 + i * 13} textAnchor="middle" fontSize="11" fontWeight="600" fill="#1A1816" className="font-head">{t}</text>)}
          </g>
        );
      })}
      <path key={d} d={d} pathLength={1} className="draw" fill="none" stroke="#FC8019" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${W - 15} ${exitY - 5}l6 5-6 5`} fill="none" stroke="#FC8019" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {at === undefined && stops.map((q, i) => i > 0 && <text key={i} x={(q.x + stops[i - 1].x) / 2} y={MID - 6} textAnchor="middle" fontSize="10.5" fill="#6E675F" className="num">{Math.round(plan.stops[i].fromPrevM)} m</text>)}
      {stops.map((q, i) => (
        <g key={q.s.id} transform={`translate(${q.x} ${q.up ? MID - ROAD - 18 : MID + ROAD + 18})`}>
          <circle r="10" fill="#FC8019" /><text y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1A1816" className="num">{i + 1}</text>
        </g>
      ))}
      <text x={W - 10} y={MID + ROAD + 62} textAnchor="end" fontSize="11" fill="#6E675F">To {campus.hostel.toLowerCase()}</text>
      <g transform={`translate(12 ${MID + ROAD + 62})`}><path d={`M0-3v3h${Math.round(50 * scale)}v-3`} fill="none" stroke="#6E675F" /><text x={Math.round(50 * scale) + 6} y="1" fontSize="10.5" fill="#6E675F" className="num">50 m</text></g>
      {rider && <g style={{ transform: `translate(${rider.x}px, ${rider.y}px)`, transition: "transform 900ms cubic-bezier(.22,1,.36,1)" }}><circle r="8" fill="#1A1816" stroke="#fff" strokeWidth="2.5" /></g>}
    </svg>
  );
}
