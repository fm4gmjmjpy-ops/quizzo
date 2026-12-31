"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import * as Icons from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { brand, ANSWER_STYLES } from "@/config/brand";
import { cn } from "@/components/ui";
import { DiscoBall, SkylineRiders } from "./ambient";
import { EINDHOVEN_AVATARS, Fireworks, LightBeams, PsmrWordmark, Skyline, VMark } from "./eindhoven";
export { EINDHOVEN_AVATARS, Fireworks, LightBeams, PsmrWordmark, Skyline, VMark };
import { useEdition } from "@/components/i18n";
import { BolognaBackground, BolognaWordmark, BOLOGNA_AVATARS } from "./bologna";
export { BOLOGNA_AVATARS };
export function avatarLabel(a: string) {
  return EINDHOVEN_AVATARS[a]?.label ?? BOLOGNA_AVATARS[a]?.label ?? a;
}

/* ------------------------------------------------------------------ */
/* Logo: het woordmerk. Iedere O wordt een 'timer-ring'.               */
/* ------------------------------------------------------------------ */

export function Logo({ className, size = "md", src }: { className?: string; size?: "sm" | "md" | "lg" | "xl" | "hero"; src?: string | null }) {
  const sizes = { sm: "text-2xl", md: "text-4xl", lg: "text-6xl", xl: "text-8xl", hero: "text-[clamp(4rem,15vw,12rem)]" };
  const edition = useEdition();
  if (edition === "bologna" && !src) return <BolognaWordmark className={cn(sizes[size], className)} compact={size === "sm"} />;
  const url = src || brand.logoUrl;
  if (url) return <img src={url} alt={brand.appName} className={cn("h-[1em] w-auto object-contain", sizes[size], className)} />;
  return <PsmrWordmark className={cn(sizes[size], className)} withHouse={size !== "sm"} />;
}

/* ------------------------------------------------------------------ */
/* Achtergrond: antraciet, lichtbundels, rode V-gloed, skyline         */
/* ------------------------------------------------------------------ */

export function StageBackground({ accent = "#E60026", image, intensity = 1, beams = true, skyline = true, fireworks = false, className }: { accent?: string; image?: string | null; intensity?: number; beams?: boolean; skyline?: boolean; fireworks?: boolean; className?: string }) {
  const edition = useEdition();
  if (edition === "bologna") return <BolognaBackground image={image} intensity={intensity} beams={beams} skyline={skyline} fireworks={fireworks} className={className} />;
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-[#0d0d0d]", className)}>
      {image && <img src={image} alt="" className="absolute inset-0 size-full object-cover opacity-30" />}
      {/* diagonale lichtbanden */}
      <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(115deg, rgba(255,255,255,.018) 0 2px, transparent 2px 46px)" }} />
      <div className="absolute inset-0" style={{ background: `radial-gradient(80% 60% at 50% 105%, ${accent}38 0%, transparent 65%)`, opacity: intensity }} />
      {/* grote V op de achtergrond */}
      <VMark className="absolute left-1/2 top-[-6%] w-[78%] -translate-x-1/2 opacity-[0.07]" color={accent} />
      <div className="absolute -left-[10%] top-[-30%] h-[80%] w-[45%] rotate-[25deg] blur-3xl" style={{ background: `linear-gradient(180deg, ${accent}30, transparent)`, opacity: intensity }} />
      <div className="absolute -right-[10%] top-[-30%] h-[80%] w-[45%] -rotate-[25deg] blur-3xl" style={{ background: "linear-gradient(180deg, rgba(247,245,240,.08), transparent)", opacity: intensity }} />
      {beams && <LightBeams color={accent} />}
      {fireworks && <Fireworks className="text-[1.1vw]" />}
      {skyline && <Skyline className="absolute inset-x-0 bottom-0 h-[26%] opacity-90" glow={accent} />}
      {skyline && beams && <SkylineRiders />}
      {skyline && beams && <DiscoBall className="right-[6%] top-0 text-[1.1vw]" />}
      <div className="absolute inset-0" style={{ background: "radial-gradient(130% 100% at 50% 40%, transparent 55%, rgba(0,0,0,.7) 100%)" }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Antwoordvormen (kleurenblind-vriendelijk)                           */
/* ------------------------------------------------------------------ */

export function AnswerShape({ index, className }: { index: number; className?: string }) {
  const s = ANSWER_STYLES[index % 4];
  const common = { className: cn("shrink-0", className), viewBox: "0 0 24 24", "aria-hidden": true } as const;
  switch (s.shape) {
    case "chevron":
      return (
        <svg {...common}>
          <path d="M1.5 3h6.5L12 12.5 16 3h6.5L12 22Z" fill="currentColor" />
        </svg>
      );
    case "circle":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9.5" fill="currentColor" />
        </svg>
      );
    case "triangle":
      return (
        <svg {...common}>
          <path d="M12 2.5 22.5 20.5H1.5Z" fill="currentColor" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="3.5" fill="currentColor" />
        </svg>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Avatars                                                             */
/* ------------------------------------------------------------------ */

const AVATAR_ICONS: Record<string, keyof typeof Icons> = {
  rocket: "Rocket", crown: "Crown", flame: "Flame", zap: "Zap", star: "Star", ghost: "Ghost", cat: "Cat", dog: "Dog", bird: "Bird", fish: "Fish",
  rabbit: "Rabbit", turtle: "Turtle", squirrel: "Squirrel", bug: "Bug", beer: "Beer", pizza: "Pizza", cherry: "Cherry", music: "Music", gamepad: "Gamepad2", trophy: "Trophy",
  anchor: "Anchor", atom: "Atom", brain: "Brain", skull: "Skull", sun: "Sun", moon: "Moon", snowflake: "Snowflake", leaf: "Leaf", gem: "Gem", heart: "Heart",
};
const AVATAR_COLORS = ["#E60026", "#B8001E", "#2E2E2E", "#3A3A3A", "#C98A00", "#1F5BC6", "#0E8FA8", "#7A0014"];

const BO_AVATAR_COLORS = ["#B83B2D", "#FF681F", "#18764A", "#471522", "#C9902A", "#2B3A78", "#8E2C48", "#0F5C3A"];
function hashOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function TeamAvatar({ avatar, photo, name = "", size = 40, className, ring }: { avatar: string; photo?: string | null; name?: string; size?: number | string; className?: string; ring?: string }) {
  const Icon = (EINDHOVEN_AVATARS[avatar]?.Icon ?? BOLOGNA_AVATARS[avatar]?.Icon ?? (Icons as any)[AVATAR_ICONS[avatar] ?? "Star"]) as Icons.LucideIcon;
  const edition = useEdition();
  const color = (edition === "bologna" ? BO_AVATAR_COLORS : null)?.[hashOf(avatar + name) % BO_AVATAR_COLORS.length] ?? avatarColor(avatar + name);
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full", className)}
      style={{ width: size, height: size, background: `linear-gradient(140deg, ${color}, ${color}99)`, boxShadow: ring ? `0 0 0 ${typeof size === "number" ? Math.max(2, size / 18) + "px" : "0.12em"} ${ring}` : `inset 0 1px 0 rgba(255,255,255,.35), 0 6px 16px -8px ${color}` }}
    >
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : <Icon style={{ width: typeof size === "number" ? size * 0.52 : "52%", height: typeof size === "number" ? size * 0.52 : "52%" }} className="text-white drop-shadow" strokeWidth={2.2} />}
    </span>
  );
}

export function AvatarIcon({ avatar, className }: { avatar: string; className?: string }) {
  const Icon = (EINDHOVEN_AVATARS[avatar]?.Icon ?? BOLOGNA_AVATARS[avatar]?.Icon ?? (Icons as any)[AVATAR_ICONS[avatar] ?? "Star"]) as Icons.LucideIcon;
  return <Icon className={className} />;
}

/* ------------------------------------------------------------------ */
/* Timer                                                               */
/* ------------------------------------------------------------------ */

/** Timerkleur: wit, waarschuwing (goud) in de laatste 10 seconden, rood in de laatste 5 */
export function timerColor(frac: number, secs?: number | null) {
  if (secs !== undefined && secs !== null) {
    if (secs <= 5) return "#FF3347";
    if (secs <= 10) return "#FF8A1F";
    return "#F7F5F0";
  }
  if (frac > 0.5) return "#F7F5F0";
  if (frac > 0.25) return "#FF8A1F";
  return "#FF3347";
}

export function TimerRing({ remainingMs, durationMs, size = 160, paused, className, label }: { remainingMs: number | null; durationMs: number | null; size?: number; paused?: boolean; className?: string; label?: ReactNode }) {
  const frac = durationMs && remainingMs !== null ? Math.max(0, Math.min(1, remainingMs / durationMs)) : 1;
  const secs = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
  const color = timerColor(frac, durationMs ? secs : null);
  const last = secs !== null && secs <= 5 && secs > 0 && !paused;
  const stroke = size * 0.085;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <motion.div className={cn("relative grid place-items-center", className)} style={{ width: size, height: size }} animate={last ? { scale: [1, 1.08, 1] } : { scale: 1 }} transition={last ? { duration: 1, repeat: Infinity } : {}}>
      <div className="absolute inset-0 rounded-full" style={{ boxShadow: `0 0 ${size * 0.35}px -${size * 0.08}px ${color}`, opacity: last ? 0.9 : 0.5 }} />
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth={stroke} fill="rgba(13,13,13,.85)" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke .4s" }} />
      </svg>
      <span className="font-display tabular relative font-extrabold leading-none text-white" style={{ fontSize: size * (secs !== null && secs >= 100 ? 0.28 : 0.36) }}>
        {paused ? <Icons.Pause style={{ width: size * 0.3, height: size * 0.3 }} /> : secs === null ? "∞" : secs}
      </span>
      {label && <span className="absolute -bottom-[0.2em] text-xs text-white/60">{label}</span>}
    </motion.div>
  );
}

export function TimeBar({ remainingMs, durationMs, className }: { remainingMs: number | null; durationMs: number | null; className?: string }) {
  const frac = durationMs && remainingMs !== null ? Math.max(0, Math.min(1, remainingMs / durationMs)) : 1;
  const secs = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-white/10", className)}>
      <div className="h-full rounded-full" style={{ width: `${frac * 100}%`, background: timerColor(frac, durationMs ? secs : null), transition: "background .4s", boxShadow: `0 0 18px ${timerColor(frac, durationMs ? secs : null)}` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Getalanimatie                                                       */
/* ------------------------------------------------------------------ */

export function AnimatedNumber({ value, duration = 1.2, className, decimals = 0 }: { value: number; duration?: number; className?: string; decimals?: number }) {
  const mv = useMotionValue(value);
  const fmt = useMemo(() => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: decimals || 2, minimumFractionDigits: 0 }), [decimals]);
  // tijdens het optellen alleen hele of halve stappen tonen, nooit 0,96
  const step = decimals > 0 ? 10 ** -decimals : Number.isInteger(value) ? 1 : Number.isInteger(value * 2) ? 0.5 : 0.01;
  const text = useTransform(mv, (v) => fmt.format(Math.round(v / step) * step));
  const [shown, setShown] = useState(fmt.format(value));
  useEffect(() => {
    const c = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [value, duration, mv]);
  useEffect(() => text.on("change", setShown), [text]);
  return <span className={cn("tabular", className)}>{shown}</span>;
}

/* ------------------------------------------------------------------ */
/* Confetti                                                            */
/* ------------------------------------------------------------------ */

export async function fireConfetti(kind: "gold" | "party" | "small" | "phone" = "party") {
  const confetti = (await import("canvas-confetti")).default;
  if (kind === "phone") {
    // lichter op de telefoon, en achter de tekst
    const c = ["#F5C542", "#FFE58A", "#FFB300"];
    confetti({ particleCount: 60, spread: 70, startVelocity: 38, origin: { y: 0.15 }, colors: c, disableForReducedMotion: true, zIndex: 1 });
    return;
  }
  const bo = typeof document !== "undefined" && !!document.querySelector('[data-edition="bologna"]');
  const colors = bo
    ? kind === "gold"
      ? ["#FFD166", "#FFE9A8", "#FF681F", "#FFF1D6"]
      : ["#FF681F", "#FFF1D6", "#FFD166", "#18764A", "#B83B2D"]
    : kind === "gold"
      ? ["#F5C542", "#FFE58A", "#E60026", "#FFF4C2"]
      : ["#E60026", "#F7F5F0", "#F5C542", "#ffffff"];
  if (kind === "small") {
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.7 }, colors, disableForReducedMotion: true });
    return;
  }
  const end = Date.now() + (kind === "gold" ? 2600 : 1400);
  const frame = () => {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, colors, disableForReducedMotion: true, scalar: 1.1 });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, colors, disableForReducedMotion: true, scalar: 1.1 });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
  if (kind === "gold") confetti({ particleCount: 160, spread: 120, startVelocity: 45, origin: { y: 0.35 }, colors, disableForReducedMotion: true, scalar: 1.2 });
}

/* ------------------------------------------------------------------ */
/* QR-code                                                             */
/* ------------------------------------------------------------------ */

export function QrCode({ text, size = 240, className }: { text: string; size?: number | string; className?: string }) {
  const [svg, setSvg] = useState<string>("");
  useEffect(() => {
    let alive = true;
    import("qrcode").then((QR) =>
      QR.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#FFFFFF" } }).then((s) => alive && setSvg(s)),
    );
    return () => {
      alive = false;
    };
  }, [text]);
  return (
    <div className={cn("rounded-[8%] bg-white p-[5%] shadow-[0_30px_80px_-30px_rgba(230,0,38,.7)]", className)} style={{ width: size, height: size }}>
      <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
}

/** Spelcode in groepjes van drie: 482 913 */
export function CodeDisplay({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn("font-display tabular inline-flex gap-[0.35em] font-extrabold tracking-[0.06em]", className)}>
      <span>{code.slice(0, 3)}</span>
      <span>{code.slice(3)}</span>
    </span>
  );
}
