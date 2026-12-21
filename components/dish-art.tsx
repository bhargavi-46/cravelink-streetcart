import type { DishId } from "@/lib/types";

/** Overhead drawings of each dish, so sample shares have a picture without borrowing anyone's photo. */

const rnd = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const r1 = (n: number) => Math.round(n * 10) / 10;

function scatter(seed: number, n: number, radius: number) {
  const r = rnd(seed);
  return Array.from({ length: n }, () => {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    return { x: r1(60 + Math.cos(a) * d), y: r1(60 + Math.sin(a) * d), t: Math.round(r() * 180), v: r() };
  });
}

const Plate = ({ rim = "#E9E6E1", well = "#D8D4CD" }) => (
  <>
    <circle cx="60" cy="63" r="50" fill="#000" opacity=".22" />
    <circle cx="60" cy="60" r="50" fill={rim} />
    <circle cx="60" cy="60" r="42" fill={well} />
    <circle cx="60" cy="60" r="42" fill="none" stroke="#fff" strokeOpacity=".5" />
  </>
);

function Momo({ x, y, a }: { x: number; y: number; a: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <ellipse cy="2" rx="13" ry="11.5" fill="#5E2A12" opacity=".35" />
      <ellipse rx="13" ry="11.5" fill="#E08A3C" />
      <ellipse cx="-2" cy="-2" rx="9.5" ry="8" fill="#EFA658" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => <path key={d} d="M0 0Q3.5 -4 2 -10" transform={`rotate(${d})`} fill="none" stroke="#B9601F" strokeWidth="1.3" strokeLinecap="round" />)}
      <circle r="2.2" fill="#B9601F" />
      <path d="M-10 4q3 3 7 3.5M5 7q3-1 5-4" stroke="#4A2010" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".75" />
    </g>
  );
}

function Glass({ liquid, foam, dark }: { liquid: string; foam: string; dark: string }) {
  return (
    <>
      <circle cx="62" cy="64" r="42" fill="#000" opacity=".2" />
      <circle cx="60" cy="60" r="42" fill="#F4F0EA" />
      <circle cx="60" cy="60" r="37" fill={liquid} />
      <path d="M31 62c0-18 14-29 29-29s28 11 28 26-11 24-25 24-22-9-22-20 8-17 18-17 15 7 15 14-5 11-11 11" fill="none" stroke={foam} strokeWidth="8" strokeLinecap="round" />
      <path d="M36 60c1-13 11-21 23-21" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" />
      {[[42, 78, 14], [80, 74, -20], [74, 40, 32]].map(([x, y, a]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
          <rect x="-7" y="-7" width="14" height="14" rx="3.5" fill="#fff" fillOpacity=".55" />
          <rect x="-4.5" y="-4.5" width="7" height="4" rx="2" fill="#fff" fillOpacity=".7" />
        </g>
      ))}
      {scatter(9, 16, 24).map((p, i) => <rect key={i} x={p.x} y={p.y} width="4.5" height="1.8" rx=".6" fill={dark} transform={`rotate(${p.t} ${p.x} ${p.y})`} />)}
      <rect x="66" y="12" width="7" height="42" rx="3.5" fill="#FC8019" transform="rotate(24 69 33)" />
      <rect x="68" y="12" width="2" height="42" fill="#fff" opacity=".5" transform="rotate(24 69 33)" />
    </>
  );
}

const Leaf = ({ x, y, a, s = 1 }: { x: number; y: number; a: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}><path d="M0-6C4-4 4 3 0 6C-4 3-4-4 0-6Z" fill="#3E8A47" /><path d="M0-5V5" stroke="#2B6633" strokeWidth=".8" /></g>
);

const ART: Record<DishId, () => React.ReactNode> = {
  momos: () => (
    <>
      <Plate />
      {[0, 60, 120, 180, 240, 300].map((d) => <Momo key={d} x={r1(60 + 28 * Math.cos((d * Math.PI) / 180))} y={r1(60 + 28 * Math.sin((d * Math.PI) / 180))} a={d + 20} />)}
      <circle cx="60" cy="60" r="12.5" fill="#F7F4EF" /><circle cx="60" cy="60" r="10" fill="#C4311A" /><path d="M54 57q4-5 10-2" stroke="#F0714F" strokeWidth="2" fill="none" strokeLinecap="round" />
      {scatter(5, 7, 6).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r=".9" fill="#F6C667" />)}
      <Leaf x={41} y={47} a={40} /><Leaf x={80} y={76} a={-30} />
    </>
  ),
  shake: () => <Glass liquid="#5B3322" foam="#8E6048" dark="#2A140C" />,
  coffee: () => <Glass liquid="#A87850" foam="#DDBE9B" dark="#5B3322" />,
  biryani: () => (
    <>
      <circle cx="60" cy="63" r="50" fill="#000" opacity=".22" />
      <circle cx="60" cy="60" r="50" fill="#B56A3A" /><circle cx="60" cy="60" r="45" fill="#8C4C26" /><circle cx="60" cy="60" r="42" fill="#E9B94F" />
      {scatter(21, 230, 40).map((p, i) => <rect key={i} x={p.x - 3.5} y={p.y - 0.9} width="7" height="1.8" rx=".9" fill={p.v > 0.72 ? "#E58A1F" : p.v > 0.4 ? "#FBF1D6" : "#F6DC96"} transform={`rotate(${p.t} ${p.x} ${p.y})`} />)}
      {[[44, 50, 20], [75, 66, -35], [55, 80, 80]].map(([x, y, a]) => <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}><path d="M-12 1C-12-8 2-11 9-6S11 8 2 9S-12 8-12 1Z" fill="#9A4A1C" /><path d="M-8-1C-6-6 2-7 6-4" stroke="#D07A35" strokeWidth="2.6" fill="none" strokeLinecap="round" /></g>)}
      {[[70, 40, 10], [38, 70, 70], [82, 48, 120]].map(([x, y, a]) => <path key={x} d="M-7 0Q0-6 7 0" transform={`translate(${x} ${y}) rotate(${a})`} fill="none" stroke="#6B3414" strokeWidth="1.8" strokeLinecap="round" />)}
      <Leaf x={62} y={57} a={15} s={1.2} /><Leaf x={67} y={60} a={70} s={1.1} /><Leaf x={48} y={66} a={-40} />
    </>
  ),
  bhurji: () => (
    <>
      <circle cx="60" cy="63" r="50" fill="#000" opacity=".22" />
      <circle cx="60" cy="60" r="50" fill="#34302C" /><circle cx="60" cy="60" r="44" fill="#4A443E" /><circle cx="60" cy="60" r="41" fill="#D98324" />
      {scatter(33, 90, 37).map((p, i) => <rect key={i} x={p.x - 4} y={p.y - 3} width={r1(5 + p.v * 5)} height={r1(4 + p.v * 3)} rx="2" fill={p.v > 0.66 ? "#FFF3D2" : p.v > 0.33 ? "#F9D788" : "#F0AE43"} transform={`rotate(${p.t} ${p.x} ${p.y})`} />)}
      {scatter(41, 12, 34).map((p, i) => <rect key={i} x={p.x} y={p.y} width="5" height="4" rx="1.4" fill="#C93A21" transform={`rotate(${p.t} ${p.x} ${p.y})`} />)}
      {scatter(57, 13, 34).map((p, i) => <Leaf key={i} x={p.x} y={p.y} a={p.t} s={0.55} />)}
      <rect x="66" y="66" width="17" height="15" rx="4" fill="#FFE27A" transform="rotate(18 74 73)" /><rect x="69" y="68" width="8" height="4" rx="2" fill="#FFF4C4" transform="rotate(18 74 73)" />
    </>
  ),
  roll: () => (
    <>
      <Plate rim="#E2DBD0" well="#CFC6B8" />
      {[-15, 15].map((dy) => (
        <g key={dy} transform={`translate(60 ${60 + dy}) rotate(-14)`}>
          <rect x="-39" y="-9" width="78" height="22" rx="11" fill="#000" opacity=".18" />
          <rect x="-39" y="-12" width="78" height="23" rx="11.5" fill="#D99A4E" />
          <path d="M-28-6q6-4 12 0M-8 2q6-4 13 0M-30 5q5-3 9 0M4-7q5-3 10 0" stroke="#8F5520" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".75" />
          <path d="M10-12h18a11 11.5 0 0 1 0 23H10l4-4-4-4 4-4-4-4 4-4Z" fill="#F7F3EC" /><path d="M20-12v23M26-12v23" stroke="#E1D8CA" />
          <ellipse cx="-36" cy="-.5" rx="5.5" ry="9" fill="#FBEBC8" /><circle cx="-37" cy="-4" r="2" fill="#3E8A47" /><circle cx="-35" cy="1" r="2.2" fill="#C93A21" /><circle cx="-37" cy="5" r="1.7" fill="#8B2C5A" />
        </g>
      ))}
    </>
  ),
  brownie: () => (
    <>
      <Plate rim="#F4EFE8" well="#E5DED3" />
      <g transform="rotate(-12 60 60)">
        <rect x="33" y="38" width="46" height="46" rx="4" fill="#000" opacity=".2" /><rect x="32" y="35" width="46" height="46" rx="4" fill="#4A2616" /><rect x="35" y="38" width="40" height="40" rx="3" fill="#5E3320" />
        <path d="M38 50l9 4 7-7 9 8 10-4M41 70l8-6 9 6 12-7" stroke="#3A1B0E" strokeWidth="1.6" fill="none" />
        {[[44, 45], [66, 46], [50, 62], [68, 68]].map(([x, y]) => <path key={x} d="M-4 0q2-5 5-2 4 0 3 4-4 4-8-2Z" transform={`translate(${x} ${y})`} fill="#D9A766" />)}
      </g>
      <circle cx="80" cy="78" r="14" fill="#FBF3E3" /><path d="M71 74q6-8 15-3" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
};

export function DishArt({ dish, className = "" }: { dish: DishId; className?: string }) {
  return <svg viewBox="0 0 120 120" className={className} aria-hidden="true">{ART[dish]()}</svg>;
}
