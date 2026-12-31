"use client";

/**
 * La Grande Notte – Bologna. Zelf getekende decors: de Twee Torens, de portici, San Luca op de
 * heuvel, terracotta daken, lichtslingers, een Vespa en stickers. Geen foto's en geen
 * officiële logo's; alles is SVG/CSS zodat het licht blijft op een tv.
 */
import type { CSSProperties, SVGProps } from "react";
import { cn } from "@/components/ui";
import { Fireworks } from "./eindhoven";

export const BO = {
  terracotta: "#B83B2D",
  aperol: "#FF681F",
  cream: "#FFF1D6",
  burgundy: "#471522",
  green: "#18764A",
  gold: "#FFD166",
  midnight: "#10152D",
};

/** Skyline van Bologna: San Luca op de heuvel, daken, de Twee Torens en portici met warm licht */
export function BolognaSkyline({ className, lit = true }: { className?: string; lit?: boolean }) {
  const arches = Array.from({ length: 30 }, (_, i) => i);
  const roofWindows: [number, number][] = [
    [140, 214], [176, 206], [228, 220], [318, 210], [366, 222], [470, 204], [520, 216], [880, 212], [930, 204], [1004, 220], [1090, 210], [1150, 222], [1260, 206], [1330, 218], [1420, 210], [1500, 222],
  ];
  return (
    <svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" className={cn("block w-full", className)} aria-hidden>
      <defs>
        <linearGradient id="bo-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A1A3A" />
          <stop offset="1" stopColor="#1A1430" />
        </linearGradient>
        <linearGradient id="bo-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7A2A22" />
          <stop offset="1" stopColor="#3A1418" />
        </linearGradient>
        <linearGradient id="bo-tower" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5B2420" />
          <stop offset=".5" stopColor="#7E3226" />
          <stop offset="1" stopColor="#4A1C1A" />
        </linearGradient>
        <linearGradient id="bo-portico" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A8402C" />
          <stop offset="1" stopColor="#5E1E1A" />
        </linearGradient>
        <radialGradient id="bo-lamp" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFD9A0" stopOpacity=".95" />
          <stop offset="1" stopColor="#FF9A4C" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* heuvel met San Luca */}
      <path d="M0 210 C120 150 230 120 330 128 C420 136 470 168 560 190 L560 300 L0 300 Z" fill="url(#bo-hill)" />
      <g fill="#3B2440">
        <path d="M232 132 h70 v-16 h-70 Z" />
        <path d="M248 116 q19 -34 38 0 Z" />
        <rect x="264" y="76" width="6" height="12" />
        <path d="M300 132 h22 v-30 l-11 -10 l-11 10 Z" />
        {/* de portico van San Luca slingert de heuvel af */}
        <path d="M300 136 C360 150 420 170 520 196" fill="none" stroke="#4A2C4C" strokeWidth="6" strokeDasharray="5 3" />
      </g>
      {/* daken */}
      <path d="M0 300 V232 L40 214 L80 232 V224 L130 200 L180 224 V214 L220 196 L262 214 V230 L300 214 L352 232 V220 L392 204 L440 220 V210 L490 192 L540 212 V300 Z" fill="url(#bo-roof)" />
      <path d="M840 300 V220 L880 200 L926 220 V208 L966 192 L1010 210 V224 L1050 206 L1100 226 V212 L1140 196 L1190 216 V226 L1236 204 L1286 224 V212 L1330 196 L1376 214 V226 L1420 206 L1466 224 V214 L1510 198 L1560 216 L1600 210 V300 Z" fill="url(#bo-roof)" />
      {/* Garisenda (laag, schuin) */}
      <g transform="rotate(-4 640 300)">
        <path d="M612 300 V104 H664 V300 Z" fill="url(#bo-tower)" />
        <path d="M612 104 h52 v-6 h-52 Z" fill="#3A1418" />
      </g>
      {/* Asinelli (hoog) */}
      <path d="M690 300 V22 H744 V300 Z" fill="url(#bo-tower)" />
      <path d="M684 22 h66 v-8 h-66 Z" fill="#3A1418" />
      <path d="M696 14 h42 v-10 h-42 Z" fill="#3A1418" />
      <path d="M704 4 h26 v-4 h-26 Z" fill="#3A1418" />
      {[50, 92, 140, 196].map((y) => (
        <rect key={y} x="712" y={y} width="10" height="16" rx="5" fill={lit ? "#FFD9A0" : "#2A1418"} opacity={lit ? 0.75 : 1} />
      ))}
      {/* Piazza: San Petronio-gevel in de verte */}
      <path d="M770 300 V210 H830 L800 186 Z" fill="#5B2420" />
      {/* portici op de voorgrond */}
      <path d="M0 300 V248 H1600 V300 Z" fill="url(#bo-portico)" />
      <path d="M0 248 H1600 V242 H0 Z" fill="#C9583A" />
      {arches.map((i) => {
        const x = i * 54 + 8;
        return (
          <g key={i}>
            <path d={`M${x} 300 V276 a19 19 0 0 1 38 0 V300 Z`} fill={lit ? "#FFB066" : "#3A1418"} opacity={lit ? (i % 3 === 0 ? 0.95 : 0.7) : 1} />
            {lit && <circle cx={x + 19} cy={268} r="12" fill="url(#bo-lamp)" />}
          </g>
        );
      })}
      {lit &&
        roofWindows.map(([x, y], i) => <rect key={i} x={x} y={y} width="7" height="10" fill="#FFD9A0" opacity={i % 3 === 0 ? 0.25 : 0.8} />)}
    </svg>
  );
}

/** Lichtslinger met warme lampjes die zacht wiegen */
export function StringLights({ className, count = 18, sag = 6 }: { className?: string; count?: number; sag?: number }) {
  const pts = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return { x: t * 100, y: 1 + sag * 4 * t * (1 - t) };
  });
  const colors = [BO.gold, BO.aperol, BO.cream, BO.green, BO.terracotta];
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-x-0", className)} style={{ height: `${sag + 4}em`, animation: "bo-sway 7s ease-in-out infinite", transformOrigin: "50% 0" }}>
      <svg viewBox={`0 0 100 ${sag + 4}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d={`M0 1 Q50 ${1 + sag * 2} 100 1`} fill="none" stroke="#0A0D1E" strokeWidth=".25" />
      </svg>
      {pts.map((p, i) => (
        <span
          key={i}
          className="bo-anim absolute block size-[0.9em] -translate-x-1/2 rounded-full"
          style={{ left: `${p.x}%`, top: `${p.y}em`, background: colors[i % colors.length], boxShadow: `0 0 1em ${colors[i % colors.length]}, 0 0 2.4em ${colors[i % colors.length]}88`, animation: `bo-twinkle ${2.4 + (i % 4) * 0.6}s ease-in-out ${(i % 5) * 0.3}s infinite` }}
        />
      ))}
    </div>
  );
}

/** Zijaanzicht van een Vespa (eigen tekening) */
export function Vespa({ className, color = BO.green, style }: { className?: string; color?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 120 70" className={className} style={style} aria-hidden>
      <circle cx="26" cy="56" r="11" fill="#0A0D1E" />
      <circle cx="26" cy="56" r="5" fill="#9AA0B5" />
      <circle cx="94" cy="56" r="11" fill="#0A0D1E" />
      <circle cx="94" cy="56" r="5" fill="#9AA0B5" />
      <path d="M12 52 C12 34 30 28 46 30 L70 30 C76 30 78 40 84 44 L104 46 C110 46 112 52 108 54 L84 54 C80 44 70 44 66 54 L40 54 C38 44 16 44 14 54 Z" fill={color} />
      <path d="M84 44 L92 14 L98 14" fill="none" stroke="#0A0D1E" strokeWidth="4" strokeLinecap="round" />
      <path d="M90 14 h14" stroke="#0A0D1E" strokeWidth="4" strokeLinecap="round" />
      <circle cx="100" cy="22" r="4" fill={BO.gold} />
      <path d="M38 30 C40 22 58 22 62 30 Z" fill="#2A1418" />
      <path d="M14 46 C20 40 34 38 40 46" fill="none" stroke={BO.cream} strokeWidth="2" opacity=".6" />
    </svg>
  );
}

/** Vespa die af en toe over het scherm rijdt */
export function VespaRide({ className, duration = 22, delay = 0 }: { className?: string; duration?: number; delay?: number }) {
  return (
    <div aria-hidden className={cn("amb-layer pointer-events-none absolute inset-x-0 overflow-hidden", className)}>
      <div className="bo-anim absolute bottom-0 left-0 w-[7%] min-w-[4em]" style={{ animation: `bo-vespa ${duration}s linear ${delay}s infinite` }}>
        <Vespa className="w-full drop-shadow-[0_0.4em_0.6em_rgba(0,0,0,.5)]" />
      </div>
    </div>
  );
}

/** Stickers in vintage-stijl die rond het beeld zweven */
export const STICKERS = ["CIAO BELLI!", "ANDIAMO!", "🍹 SPRITZ O'CLOCK", "☕ UN CAFFÈ", "🍝 LA GRASSA", "🤌", "BUON ANNO!", "🛵 VROOM", "ERASMUS 4EVER", "🥂 CIN CIN"];
export function Sticker({ text, className, rot = -6, color = BO.aperol, style }: { text: string; className?: string; rot?: number; color?: string; style?: CSSProperties }) {
  const dark = color === BO.cream || color === BO.gold;
  return (
    <span
      className={cn("inline-flex items-center whitespace-nowrap rounded-[0.5em] px-[0.7em] py-[0.25em] font-display text-[1.4em] font-black italic shadow-[0.18em_0.22em_0_rgba(0,0,0,.45)] ring-[0.16em] ring-[#FFF1D6]", className)}
      style={{ background: color, color: dark ? BO.burgundy : BO.cream, transform: `rotate(${rot}deg)`, ...style }}
    >
      {text}
    </span>
  );
}

export function FloatingStickers({ items = STICKERS.slice(0, 6), className }: { items?: string[]; className?: string }) {
  const spots = [
    { left: "3%", top: "14%", rot: -8, c: BO.aperol },
    { left: "86%", top: "10%", rot: 7, c: BO.gold },
    { left: "6%", top: "58%", rot: 5, c: BO.green },
    { left: "88%", top: "52%", rot: -6, c: BO.cream },
    { left: "44%", top: "4%", rot: -3, c: BO.terracotta },
    { left: "70%", top: "70%", rot: 9, c: BO.aperol },
  ];
  return (
    <div aria-hidden className={cn("amb-layer pointer-events-none absolute inset-0", className)}>
      {items.slice(0, spots.length).map((t, i) => (
        <div key={t} className="bo-anim absolute" style={{ left: spots[i].left, top: spots[i].top, ["--rot" as string]: `${spots[i].rot}deg`, animation: `bo-float ${6 + i}s ease-in-out ${i * 0.7}s infinite`, opacity: 0.85 } as CSSProperties}>
          <Sticker text={t} rot={0} color={spots[i].c} className="text-[1.1em]" />
        </div>
      ))}
    </div>
  );
}

/** Italiaanse vlag als dunne strip */
export function Tricolore({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div aria-hidden className={cn("flex h-[0.4em] w-full", className)} style={style}>
      <span className="flex-1" style={{ background: "#0B8A4A" }} />
      <span className="flex-1" style={{ background: "#F4F1E8" }} />
      <span className="flex-1" style={{ background: "#CE2B37" }} />
    </div>
  );
}

/** Woordmerk: zelf getypeerd, geen officieel logo */
export function BolognaWordmark({ className, style, compact }: { className?: string; style?: CSSProperties; compact?: boolean }) {
  return (
    <span className={cn("inline-flex flex-col items-start leading-none", className)} style={style} aria-label="La Grande Notte, Bologna">
      <span className="font-display text-[0.42em] font-bold italic tracking-[0.18em] text-gold">LA GRANDE</span>
      <span className="font-display text-[1em] font-black italic tracking-[-0.01em] text-offwhite [text-shadow:0.04em_0.05em_0_#B83B2D]">NOTTE</span>
      {!compact && <span className="font-script -mt-[0.12em] ml-[0.6em] text-[0.42em] text-red [text-shadow:0_0_0.4em_rgba(255,104,31,.5)]">Bologna</span>}
    </span>
  );
}

/** Volledige achtergrond voor het Bologna-scherm */
export function BolognaBackground({ intensity = 1, skyline = true, beams = true, fireworks = false, image, className }: { intensity?: number; skyline?: boolean; beams?: boolean; fireworks?: boolean; image?: string | null; className?: string }) {
  return (
    <div aria-hidden className={cn("bo-grain pointer-events-none absolute inset-0 overflow-hidden", className)} style={{ background: "radial-gradient(120% 90% at 50% 110%, #3A1730 0%, #1A1838 45%, #10152D 75%)" }}>
      {image && <img src={image} alt="" className="absolute inset-0 size-full object-cover opacity-25" />}
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 45% at 20% 100%, rgba(255,104,31,.30), transparent 70%), radial-gradient(55% 40% at 85% 100%, rgba(184,59,45,.32), transparent 70%)", opacity: intensity }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(40% 30% at 70% 8%, rgba(255,209,102,.12), transparent 70%)" }} />
      {/* sterren */}
      <div className="absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(1.5px 1.5px at 12% 18%, #FFF1D6, transparent), radial-gradient(1px 1px at 32% 8%, #FFF1D6, transparent), radial-gradient(1.5px 1.5px at 58% 22%, #FFD166, transparent), radial-gradient(1px 1px at 76% 12%, #FFF1D6, transparent), radial-gradient(1px 1px at 90% 28%, #FFF1D6, transparent), radial-gradient(1.5px 1.5px at 44% 34%, #FFF1D6, transparent)" }} />
      {beams && <StringLights className="top-0 text-[1vw]" />}
      {fireworks && <Fireworks className="text-[1.1vw]" />}
      {skyline && <BolognaSkyline className="absolute inset-x-0 bottom-0 h-[28%]" />}
      {skyline && beams && <VespaRide className="bottom-[1.5%] h-[7%]" />}
      <div className="absolute inset-0" style={{ background: "radial-gradient(130% 100% at 50% 40%, transparent 58%, rgba(5,6,18,.75) 100%)" }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Avatars (24×24 lijnstijl, zoals de andere avatars)                   */
/* ------------------------------------------------------------------ */

type IconProps = SVGProps<SVGSVGElement>;
const base = (p: IconProps) => ({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", ...p }) as IconProps;

export const BOLOGNA_AVATARS: Record<string, { label: string; Icon: (p: IconProps) => React.ReactElement }> = {
  vespa: { label: "Vespa", Icon: (p) => (<svg {...base(p)}><circle cx="5.5" cy="17" r="2.5" /><circle cx="18.5" cy="17" r="2.5" /><path d="M3 17c0-4 3-6 7-6h3c1.5 0 2 2 3.5 3H21M16 14l1.5-8H20M9 11V9h3" /></svg>) },
  spritz: { label: "Aperol Spritz", Icon: (p) => (<svg {...base(p)}><path d="M6 3h12c0 7-2.5 10-6 10S6 10 6 3ZM12 13v7M8 21h8" /><path d="M7 7h10" /><circle cx="17" cy="4" r="2" /></svg>) },
  torri: { label: "Two Towers", Icon: (p) => (<svg {...base(p)}><path d="M13 21V3h4v18M7 21l1-12h3l-1 12M3 21h18" /></svg>) },
  pasta: { label: "Tagliatelle", Icon: (p) => (<svg {...base(p)}><path d="M3 12h18c0 4-4 7-9 7s-9-3-9-7Z" /><path d="M8 12c0-3 2-3 2-6M12 12c0-3 2-3 2-6M16 12c0-3 2-3 2-6" /></svg>) },
  espresso: { label: "Espresso", Icon: (p) => (<svg {...base(p)}><path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z" /><path d="M16 11h1.5a2 2 0 0 1 0 4H16M4 21h14M9 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3" /></svg>) },
  gelato: { label: "Gelato", Icon: (p) => (<svg {...base(p)}><circle cx="12" cy="8" r="4.5" /><path d="M7.5 10 12 22l4.5-12" /></svg>) },
  mandolino: { label: "Mandolin", Icon: (p) => (<svg {...base(p)}><ellipse cx="9" cy="15" rx="5.5" ry="6" /><path d="m13 11 7-7M18 3l3 3M9 15h.01" /></svg>) },
  colosseo: { label: "Arches", Icon: (p) => (<svg {...base(p)}><path d="M3 21V9h18v12M3 13h18" /><path d="M6 21v-3a1.5 1.5 0 0 1 3 0v3M10.5 21v-3a1.5 1.5 0 0 1 3 0v3M15 21v-3a1.5 1.5 0 0 1 3 0v3" /></svg>) },
  limone: { label: "Limoncello", Icon: (p) => (<svg {...base(p)}><path d="M10 3h4v3l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3Z" /><path d="M8 13h8" /></svg>) },
  fuoco: { label: "Fireworks", Icon: (p) => (<svg {...base(p)}><path d="M12 12v9M12 12l-5-5M12 12l5-5M12 12V3M12 12H3M12 12h9M12 12l-5 5M12 12l5 5" /></svg>) },
};
