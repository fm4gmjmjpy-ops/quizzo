"use client";

import type { CSSProperties, SVGProps } from "react";
import { cn } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* PSMR-woordmerk (tijdelijk, zelf getekend; geen officieel logo)      */
/* ------------------------------------------------------------------ */

export function PsmrWordmark({ className, withHouse = true, style }: { className?: string; withHouse?: boolean; style?: CSSProperties }) {
  return (
    <span role="img" aria-label="Huize PSMR (tijdelijk woordmerk)" className={cn("inline-flex flex-col items-start leading-none", className)} style={style}>
      {withHouse && <span className="label-caps mb-[0.12em] pl-[0.2em] text-[0.22em] text-offwhite/80">Huize</span>}
      <span className="relative inline-flex items-center">
        <span aria-hidden className="absolute inset-y-[0.04em] -left-[0.12em] -right-[0.22em] -skew-x-12 bg-red shadow-[0_0_0.6em_rgba(230,0,38,.55)]" />
        <span aria-hidden className="title-xl relative pr-[0.1em] text-offwhite" style={{ letterSpacing: "0.02em" }}>
          PSMR
        </span>
      </span>
    </span>
  );
}

/** De Eindhovense V: twee lichtstralen die in een punt samenkomen */
export function VMark({ className, color = "#E60026", style }: { className?: string; color?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 100 70" className={className} style={style} aria-hidden>
      <path d="M2 2 L50 68 L98 2 L80 2 L50 44 L20 2 Z" fill={color} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Skyline: Lichttoren, Catharinakerk, Evoluon, Strijp-S, stadion      */
/* ------------------------------------------------------------------ */

export function Skyline({ className, glow = "#E60026", lit = true }: { className?: string; glow?: string; lit?: boolean }) {
  // vensters van de Lichttoren en Strijp-S gebouwen
  const windows: [number, number][] = [];
  for (let y = 118; y < 250; y += 14) for (let x = 612; x < 700; x += 14) windows.push([x, y]);
  const strijp: [number, number][] = [];
  for (let y = 166; y < 250; y += 16) for (let x = 1040; x < 1196; x += 18) strijp.push([x, y]);
  return (
    <svg viewBox="0 0 1600 260" preserveAspectRatio="xMidYMax slice" className={cn("block w-full", className)} aria-hidden>
      <defs>
        <linearGradient id="sky-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset=".55" stopColor="#0a0a0a" stopOpacity=".9" />
          <stop offset="1" stopColor="#0a0a0a" />
        </linearGradient>
        <linearGradient id="sky-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={glow} stopOpacity=".55" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill="#0b0b0b" stroke="url(#sky-rim)" strokeWidth="1.5">
        {/* links: woonblokken */}
        <path d="M0 260 V200 H60 V178 H120 V206 H170 V188 H230 V260 Z" />
        {/* Catharinakerk: twee spitsen */}
        <path d="M250 260 V170 H272 V118 L286 56 L300 118 V170 H330 V150 L345 132 L360 150 V170 H388 V118 L402 64 L416 118 V170 H440 V260 Z" />
        {/* Vesteda-toren */}
        <path d="M470 260 V92 L492 80 L514 92 V260 Z" />
        {/* Lichttoren (Philips), met de lichtkoepel */}
        <path d="M590 260 V112 H712 V260 Z" />
        <path d="M634 112 V70 H668 V112 Z" />
        <path d="M630 70 Q651 34 672 70 Z" />
        {/* Evoluon: de schotel op poten */}
        <path d="M770 260 L790 214 H906 L926 260 Z" />
        <path d="M748 214 Q848 168 948 214 Q848 232 748 214 Z" />
        <path d="M772 206 Q848 182 924 206" fill="none" />
        {/* Philips Stadion met lichtmasten */}
        <path d="M960 260 V214 L990 200 H1010 L1030 214 V260 Z" />
        <path d="M966 200 V150 M1024 200 V150" fill="none" strokeWidth="3" />
        {/* Strijp-S: fabriekshallen met zaagtanddak en schoorsteen */}
        <path d="M1030 260 V158 L1060 140 V158 L1090 140 V158 L1120 140 V158 L1150 140 V158 L1180 140 V158 L1206 140 V260 Z" />
        <path d="M1222 260 V40 H1240 V260 Z" />
        {/* rechts: nieuwbouw */}
        <path d="M1262 260 V120 H1320 V260 Z" />
        <path d="M1330 260 V176 H1400 V150 H1452 V260 Z" />
        <path d="M1470 260 V196 H1530 V170 H1600 V260 Z" />
      </g>
      {lit && (
        <g>
          <circle cx="651" cy="56" r="7" fill="#fff4d6" style={{ filter: "drop-shadow(0 0 10px #ffd9a0)" }} />
          {windows.map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="6" height="7" fill={(i * 37) % 5 === 0 ? glow : "#f7d9a8"} opacity={(i * 53) % 7 > 2 ? 0.85 : 0.12} />
          ))}
          {strijp.map(([x, y], i) => (
            <rect key={"s" + i} x={x} y={y} width="8" height="6" fill="#f7d9a8" opacity={(i * 29) % 6 > 2 ? 0.55 : 0.08} />
          ))}
          <ellipse cx="848" cy="210" rx="78" ry="5" fill={glow} opacity=".55" />
          <circle cx="966" cy="148" r="4" fill="#fff" opacity=".85" />
          <circle cx="1024" cy="148" r="4" fill="#fff" opacity=".85" />
          <circle cx="1231" cy="44" r="3" fill={glow} />
        </g>
      )}
      <rect x="0" y="0" width="1600" height="260" fill="url(#sky-fade)" opacity=".35" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Lichtbundels (GLOW) en vuurwerk                                     */
/* ------------------------------------------------------------------ */

export function LightBeams({ color = "#E60026", className }: { color?: string; className?: string }) {
  const beams = [
    { left: "8%", a0: "24deg", a1: "6deg", d: 13, c: "rgba(255,255,255,.10)" },
    { left: "30%", a0: "-14deg", a1: "10deg", d: 17, c: `${color}33` },
    { left: "64%", a0: "12deg", a1: "-12deg", d: 15, c: "rgba(255,255,255,.08)" },
    { left: "88%", a0: "-24deg", a1: "-6deg", d: 11, c: `${color}2a` },
  ];
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {beams.map((b, i) => (
        <div
          key={i}
          className="absolute bottom-[-10%] h-[130%] w-[9%] origin-bottom"
          style={{ left: b.left, background: `linear-gradient(0deg, ${b.c}, transparent 85%)`, ["--a0" as string]: b.a0, ["--a1" as string]: b.a1, animation: `sweep ${b.d}s ease-in-out infinite`, filter: "blur(3px)", clipPath: "polygon(40% 100%, 60% 100%, 100% 0, 0 0)" } as CSSProperties}
        />
      ))}
    </div>
  );
}

const BURSTS = [
  { x: 16, y: 22, c: "#E60026", d: 0 },
  { x: 78, y: 16, c: "#F5C542", d: 1.3 },
  { x: 52, y: 10, c: "#F7F5F0", d: 2.4 },
  { x: 88, y: 34, c: "#E60026", d: 3.1 },
  { x: 30, y: 12, c: "#F5C542", d: 4.2 },
];

/** Lichtgewicht CSS-vuurwerk (wordt verborgen bij beperkte animaties) */
export function Fireworks({ className, density = 1 }: { className?: string; density?: number }) {
  const list = BURSTS.slice(0, Math.max(1, Math.round(BURSTS.length * density)));
  return (
    <div aria-hidden className={cn("fx-heavy pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {list.map((b, i) => (
        <span key={i} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
          {Array.from({ length: 14 }).map((_, k) => (
            <span
              key={k}
              className="absolute block origin-left"
              style={{ transform: `rotate(${(360 / 14) * k}deg)` }}
            >
              <span
                className="block h-[0.3em] w-[3.4em] origin-left rounded-full"
                style={{ background: `linear-gradient(90deg, transparent, ${b.c})`, boxShadow: `0 0 .6em ${b.c}`, animation: `burst-ray 5.5s ${b.d}s ease-out infinite`, opacity: 0 }}
              />
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Eindhovense / studentikoze avatars (24×24, lijnstijl)               */
/* ------------------------------------------------------------------ */

type IconProps = SVGProps<SVGSVGElement>;
const base = (p: IconProps) => ({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", ...p }) as IconProps;

export const EINDHOVEN_AVATARS: Record<string, { label: string; Icon: (p: IconProps) => React.ReactElement }> = {
  fatbike: {
    label: "Fatbike",
    Icon: (p) => (
      <svg {...base(p)}>
        <circle cx="5.5" cy="16" r="4" strokeWidth="3" />
        <circle cx="18.5" cy="16" r="4" strokeWidth="3" />
        <path d="M5.5 16 9 9h7l2.5 7M9 9l3 7h-6M14 6h3l-1 3" />
      </svg>
    ),
  },
  frikandelbroodje: {
    label: "Frikandelbroodje",
    Icon: (p) => (
      <svg {...base(p)}>
        <rect x="2.5" y="8" width="19" height="9" rx="4.5" />
        <path d="M6 10.5c1 1 2 1 3 0s2-1 3 0 2 1 3 0 2-1 3 0" />
        <path d="M5 14h14" opacity=".6" />
      </svg>
    ),
  },
  lichttoren: {
    label: "Lichttoren",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M6 22V10h12v12M10 10V6h4v4M9.5 6a2.5 2.5 0 0 1 5 0" />
        <path d="M9 14h1M14 14h1M9 18h1M14 18h1" />
        <path d="M12 1.5v1M7.5 3l.7.7M16.5 3l-.7.7" />
      </svg>
    ),
  },
  fiets: {
    label: "Fiets",
    Icon: (p) => (
      <svg {...base(p)}>
        <circle cx="5.5" cy="16.5" r="3.5" />
        <circle cx="18.5" cy="16.5" r="3.5" />
        <path d="M5.5 16.5 9 10h6l3.5 6.5M9 10l3 6.5M8 7h3M15 10l-1-3h2.5" />
      </svg>
    ),
  },
  discobal: {
    label: "Discobal",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M12 1v4" />
        <circle cx="12" cy="13.5" r="8" />
        <path d="M4 13.5h16M12 5.5v16M6.3 8h11.4M6.3 19h11.4M8.5 6.3c-1.2 4.8-1.2 9.6 0 14.4M15.5 6.3c1.2 4.8 1.2 9.6 0 14.4" />
      </svg>
    ),
  },
  worstenbroodje: {
    label: "Worstenbroodje",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M3 12c0-3 4-5 9-5s9 2 9 5-4 5-9 5-9-2-9-5Z" />
        <path d="M7 12c1.5.8 8.5.8 10 0" />
        <path d="M8 9.5l1 1M12 9l.5 1M16 9.5l-1 1" />
      </svg>
    ),
  },
  confettikanon: {
    label: "Confettikanon",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M3 21 9 7l8 8-14 6Z" />
        <path d="M14 4v2M19 9h2M17.5 5.5 16 7M12 2l.5.5M21 13l-.5-.5M20 3l-1 1" />
      </svg>
    ),
  },
  studentenhuis: {
    label: "Studentenhuis",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M3 11 12 3l9 8M5 9.5V21h14V9.5" />
        <path d="M10 21v-5h4v5M8 12h2M14 12h2" />
      </svg>
    ),
  },
  bierglas: {
    label: "Bierglas",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M6 7h10l-1 14H7L6 7Z" />
        <path d="M16 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2.3" />
        <path d="M6 7a2.5 2.5 0 0 1 3-3 3 3 0 0 1 5 .5A2.3 2.3 0 0 1 16 7" />
        <path d="M10 11v6M12.5 11v6" opacity=".6" />
      </svg>
    ),
  },
  verkeerskegel: {
    label: "Verkeerskegel",
    Icon: (p) => (
      <svg {...base(p)}>
        <path d="M9.5 3h5l5 17h-15l5-17Z" />
        <path d="M8 9h8M6.5 14h11M2.5 21h19" />
      </svg>
    ),
  },
};
