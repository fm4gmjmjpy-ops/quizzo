"use client";

/**
 * Originele geluidseffecten, live gesynthetiseerd met de Web Audio API.
 * Geen externe bestanden en dus geen rechtenkwesties.
 */
import type { SoundKey } from "@/shared/quiz";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function audioContext() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  return ctx;
}

export async function unlockAudio() {
  const c = audioContext();
  if (!c) return false;
  if (c.state !== "running") await c.resume().catch(() => {});
  // korte stille buffer, nodig voor iOS
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
  return c.state === "running";
}

let volume = 0.55;
/** Centrale geluidssterkte (0-100) */
export function setVolume(v: number) {
  volume = Math.max(0, Math.min(1, v / 100)) * 0.8;
  if (master) master.gain.value = volume;
}

export function audioUnlocked() {
  return !!ctx && ctx.state === "running";
}

/** iedere afspeelbeurt krijgt een eigen bus, zodat lange geluiden netjes kunnen uitfaden */
let bus: GainNode | null = null;
function out() {
  return bus ?? master!;
}

function tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; gain?: number; slideTo?: number; attack?: number } = {}) {
  const c = audioContext();
  if (!c || !master) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
  const peak = opts.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out());
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.2, filterFreq = 3000) {
  const c = audioContext();
  if (!c || !master) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.value = gain;
  s.connect(f).connect(g).connect(out());
  s.start(c.currentTime + start);
}

const chord = (notes: number[], start: number, dur: number, type: OscillatorType = "triangle", gain = 0.12) => notes.forEach((n) => tone(n, start, dur, { type, gain }));

const N = { C4: 261.63, E4: 329.63, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };

/** stadiongejuich/applaus: veel korte, gefilterde ruisstoten */
function crowd(start: number, dur: number, density = 60, gain = 0.05) {
  const n = Math.floor(dur * density);
  for (let i = 0; i < n; i++) {
    const t = start + Math.random() * dur;
    noise(t, 0.03 + Math.random() * 0.05, gain * (0.5 + Math.random()), 1200 + Math.random() * 3500);
  }
}

export const SOUNDS: Record<SoundKey | "tick" | "buzz" | "correct" | "wrong" | "whoosh" | "drumroll" | "siren" | "fanfare" | "applause" | "cheer" | "stamp", () => void> = {
  join: () => {
    tone(N.E5, 0, 0.12, { type: "triangle", gain: 0.25 });
    tone(N.A5, 0.07, 0.22, { type: "triangle", gain: 0.25 });
  },
  quizStart: () => {
    noise(0, 0.5, 0.12, 1200);
    chord([N.C4, N.E4, N.G4], 0, 0.35);
    chord([N.E4, N.G4, N.C5], 0.28, 0.35);
    chord([N.G4, N.C5, N.E5], 0.56, 0.9, "sawtooth", 0.07);
    tone(N.C6, 0.56, 0.9, { type: "triangle", gain: 0.12 });
  },
  roundStart: () => {
    tone(220, 0, 0.6, { type: "sawtooth", gain: 0.08, slideTo: 880 });
    chord([N.C5, N.E5, N.G5], 0.45, 0.6, "triangle", 0.12);
  },
  countdown: () => tone(N.A4, 0, 0.14, { type: "square", gain: 0.12 }),
  tick: () => tone(1800, 0, 0.03, { type: "square", gain: 0.05 }),
  lastSeconds: () => tone(N.E5, 0, 0.1, { type: "square", gain: 0.12 }),
  timeUp: () => {
    tone(N.A4, 0, 0.5, { type: "sawtooth", gain: 0.12, slideTo: 140 });
    noise(0, 0.3, 0.1, 400);
  },
  reveal: () => {
    noise(0, 0.25, 0.08, 6000);
    tone(N.G5, 0.05, 0.18, { type: "triangle", gain: 0.2 });
    tone(N.C6, 0.15, 0.4, { type: "triangle", gain: 0.2 });
  },
  leaderboard: () => {
    [N.C5, N.D5, N.E5, N.G5].forEach((n, i) => tone(n, i * 0.09, 0.2, { type: "triangle", gain: 0.15 }));
  },
  winner: () => {
    const seq = [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6, N.E6];
    seq.forEach((n, i) => tone(n, i * 0.12, 0.35, { type: "triangle", gain: 0.18 }));
    chord([N.C5, N.E5, N.G5, N.C6], 0.9, 1.6, "sawtooth", 0.05);
    noise(0.9, 1.2, 0.06, 8000);
  },
  buzz: () => tone(160, 0, 0.35, { type: "sawtooth", gain: 0.18, slideTo: 120 }),
  correct: () => {
    tone(N.E5, 0, 0.12, { type: "triangle", gain: 0.2 });
    tone(N.A5, 0.09, 0.25, { type: "triangle", gain: 0.2 });
  },
  wrong: () => tone(220, 0, 0.3, { type: "triangle", gain: 0.15, slideTo: 160 }),
  whoosh: () => noise(0, 0.4, 0.12, 2500),
  drumroll: () => {
    for (let i = 0; i < 40; i++) noise(i * 0.045, 0.05, 0.04 + i * 0.003, 900);
    noise(1.85, 0.35, 0.2, 300);
    tone(90, 1.85, 0.5, { type: "sine", gain: 0.3, slideTo: 50 });
  },
  siren: () => {
    for (let i = 0; i < 3; i++) {
      tone(620, i * 0.7, 0.35, { type: "sawtooth", gain: 0.07, slideTo: 980, attack: 0.05 });
      tone(980, i * 0.7 + 0.35, 0.35, { type: "sawtooth", gain: 0.07, slideTo: 620, attack: 0.02 });
    }
  },
  fanfare: () => {
    const seq: [number, number, number][] = [[N.G4, 0, 0.16], [N.C5, 0.16, 0.16], [N.E5, 0.32, 0.16], [N.G5, 0.48, 0.5], [N.E5, 0.98, 0.16], [N.G5, 1.14, 0.9]];
    seq.forEach(([f, t, d]) => {
      tone(f, t, d, { type: "sawtooth", gain: 0.08 });
      tone(f * 2, t, d, { type: "triangle", gain: 0.06 });
    });
    chord([N.C5, N.E5, N.G5, N.C6], 1.14, 1.4, "sawtooth", 0.045);
    crowd(1.1, 2.2, 70, 0.04);
  },
  applause: () => crowd(0, 2.4, 90, 0.045),
  cheer: () => {
    crowd(0, 2, 110, 0.05);
    tone(300, 0, 1.2, { type: "sawtooth", gain: 0.02, slideTo: 520, attack: 0.2 });
  },
  stamp: () => {
    noise(0, 0.12, 0.35, 250);
    tone(70, 0, 0.25, { type: "sine", gain: 0.35, slideTo: 40 });
  },
};

/** lange geluiden overlappen elkaar niet: een nieuw lang geluid fadet het vorige uit */
const LONG = new Set<string>(["quizStart", "roundStart", "winner", "drumroll", "siren", "fanfare", "applause", "cheer"]);
let longBus: GainNode | null = null;
const lastPlayed: Record<string, number> = {};

export function play(name: keyof typeof SOUNDS) {
  try {
    if (!audioUnlocked() || !ctx || !master) return;
    const now = performance.now();
    if (now - (lastPlayed[name] ?? 0) < 150) return; // dubbele triggers negeren
    lastPlayed[name] = now;
    const g = ctx.createGain();
    g.connect(master);
    if (LONG.has(name)) {
      if (longBus) {
        const old = longBus;
        old.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        setTimeout(() => old.disconnect(), 600);
      }
      longBus = g;
    }
    bus = g;
    try {
      SOUNDS[name]();
    } finally {
      bus = null;
    }
  } catch {
    /* geluid is nooit kritisch */
  }
}
