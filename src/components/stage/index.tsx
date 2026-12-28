"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import * as Icons from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { brand, ANSWER_STYLES } from "@/config/brand";
import { cn } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* Logo: het woordmerk. Iedere O wordt een 'timer-ring'.               */
/* ------------------------------------------------------------------ */

export function Logo({ className, size = "md", src }: { className?: string; size?: "sm" | "md" | "lg" | "xl" | "hero"; src?: string | null }) {
  const sizes = { sm: "text-xl", md: "text-3xl", lg: "text-5xl", xl: "text-7xl", hero: "text-[clamp(3.5rem,13vw,11rem)]" };
  const url = src || brand.logoUrl;
  if (url) return <img src={url} alt={brand.name} className={cn("h-[1em] w-auto object-contain", sizes[size], className)} />;
  const letters = brand.name.split("");
  return (
    <span aria-label={brand.name} className={cn("font-display inline-flex items-center font-[850] leading-none tracking-[-0.045em] text-white", sizes[size], className)}>
      {letters.map((ch, i) =>
        ch.toUpperCase() === "O" ? (
          <span key={i} aria-hidden className="relative mx-[0.02em] inline-block size-[0.74em] rounded-full" style={{ background: "conic-gradient(from 210deg, #20DBFF, #7847FF, #FF4081, #FFD344, #20DBFF)" }}>
            <span className="absolute inset-[0.15em] rounded-full bg-ink" />
            <span className="absolute left-1/2 top-[0.15em] h-[0.2em] w-[0.08em] -translate-x-1/2 rounded-full bg-white" />
          </span>
        ) : (
          <span key={i} aria-hidden>
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Bewegende achtergrond                                               */
/* ------------------------------------------------------------------ */

export function StageBackground({ accent = "#7847FF", image, intensity = 1, beams = true, className }: { accent?: string; image?: string | null; intensity?: number; beams?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-ink", className)}>
      {image && <img src={image} alt="" className="absolute inset-0 size-full object-cover opacity-35" />}
      <div className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 50% 110%, #21134D 0%, rgba(9,11,36,0) 60%)" }} />
      <div
        className="absolute -left-[20%] -top-[30%] h-[90%] w-[70%] animate-float rounded-full opacity-60"
        style={{ background: `radial-gradient(closest-side, ${accent}88, transparent 70%)`, opacity: 0.55 * intensity }}
      />
      <div
        className="absolute -right-[15%] top-[10%] h-[80%] w-[60%] rounded-full"
        style={{ background: "radial-gradient(closest-side, #20DBFF44, transparent 70%)", animation: "float 19s ease-in-out infinite reverse", opacity: 0.8 * intensity }}
      />
      <div
        className="absolute -bottom-[35%] left-[25%] h-[70%] w-[55%] rounded-full"
        style={{ background: "radial-gradient(closest-side, #FF408140, transparent 70%)", animation: "float 23s ease-in-out infinite", opacity: 0.7 * intensity }}
      />
      {beams && (
        <>
          <div className="absolute left-[18%] top-[-20%] h-[140%] w-[16%] origin-top" style={{ background: "linear-gradient(180deg, rgba(255,255,255,.10), transparent 70%)", ["--r0" as any]: "18deg", ["--r1" as any]: "8deg", animation: "beam 11s ease-in-out infinite", filter: "blur(2px)" } as CSSProperties} />
          <div className="absolute right-[18%] top-[-20%] h-[140%] w-[16%] origin-top" style={{ background: "linear-gradient(180deg, rgba(255,255,255,.08), transparent 70%)", ["--r0" as any]: "-16deg", ["--r1" as any]: "-6deg", animation: "beam 13s ease-in-out infinite", filter: "blur(2px)" } as CSSProperties} />
        </>
      )}
      {/* podiumvloer */}
      <div
        className="absolute inset-x-[-20%] bottom-0 h-[38%] opacity-[0.22]"
        style={{
          backgroundImage: "linear-gradient(rgba(169,139,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(169,139,255,.5) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          transform: "perspective(500px) rotateX(62deg)",
          transformOrigin: "bottom",
          maskImage: "linear-gradient(to top, black, transparent 85%)",
          WebkitMaskImage: "linear-gradient(to top, black, transparent 85%)",
        }}
      />
      <div className="absolute inset-0" style={{ background: "radial-gradient(130% 100% at 50% 40%, transparent 55%, rgba(5,6,20,.75) 100%)" }} />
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
    case "spark":
      return (
        <svg {...common}>
          <path d="M12 1.5 14.6 9.4 22.5 12 14.6 14.6 12 22.5 9.4 14.6 1.5 12 9.4 9.4Z" fill="currentColor" />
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
const AVATAR_COLORS = ["#7847FF", "#20DBFF", "#FF4081", "#FFD344", "#2EE59D", "#FF8A3D", "#3F7BFF", "#C05CFF"];

export function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function TeamAvatar({ avatar, photo, name = "", size = 40, className, ring }: { avatar: string; photo?: string | null; name?: string; size?: number | string; className?: string; ring?: string }) {
  const Icon = (Icons as any)[AVATAR_ICONS[avatar] ?? "Star"] as Icons.LucideIcon;
  const color = avatarColor(avatar + name);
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
  const Icon = (Icons as any)[AVATAR_ICONS[avatar] ?? "Star"] as Icons.LucideIcon;
  return <Icon className={className} />;
}

/* ------------------------------------------------------------------ */
/* Timer                                                               */
/* ------------------------------------------------------------------ */

export function timerColor(frac: number) {
  if (frac > 0.5) return "#20DBFF";
  if (frac > 0.25) return "#FFD344";
  return "#FF4D5E";
}

export function TimerRing({ remainingMs, durationMs, size = 160, paused, className, label }: { remainingMs: number | null; durationMs: number | null; size?: number; paused?: boolean; className?: string; label?: ReactNode }) {
  const frac = durationMs && remainingMs !== null ? Math.max(0, Math.min(1, remainingMs / durationMs)) : 1;
  const secs = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
  const color = timerColor(frac);
  const last = secs !== null && secs <= 5 && secs > 0 && !paused;
  const stroke = size * 0.085;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <motion.div className={cn("relative grid place-items-center", className)} style={{ width: size, height: size }} animate={last ? { scale: [1, 1.08, 1] } : { scale: 1 }} transition={last ? { duration: 1, repeat: Infinity } : {}}>
      <div className="absolute inset-0 rounded-full" style={{ boxShadow: `0 0 ${size * 0.35}px -${size * 0.08}px ${color}`, opacity: last ? 0.9 : 0.5 }} />
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth={stroke} fill="rgba(9,11,36,.75)" />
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
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-white/10", className)}>
      <div className="h-full rounded-full" style={{ width: `${frac * 100}%`, background: timerColor(frac), transition: "background .4s", boxShadow: `0 0 18px ${timerColor(frac)}` }} />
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
    const c = ["#FFD344", "#FFE58A", "#FFB300"];
    confetti({ particleCount: 60, spread: 70, startVelocity: 38, origin: { y: 0.15 }, colors: c, disableForReducedMotion: true, zIndex: 1 });
    return;
  }
  const colors = kind === "gold" ? ["#FFD344", "#FFE58A", "#FFB300", "#FFF4C2"] : ["#7847FF", "#20DBFF", "#FF4081", "#FFD344", "#ffffff"];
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
      QR.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#090B24", light: "#FFFFFF" } }).then((s) => alive && setSvg(s)),
    );
    return () => {
      alive = false;
    };
  }, [text]);
  return (
    <div className={cn("rounded-[8%] bg-white p-[5%] shadow-[0_30px_80px_-30px_rgba(32,219,255,.6)]", className)} style={{ width: size, height: size }}>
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
