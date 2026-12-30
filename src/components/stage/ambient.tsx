"use client";

import { Bike } from "lucide-react";
import { cn } from "@/components/ui";

/** Fietsers en een fatbike die langs de skyline rijden */
export function SkylineRiders() {
  return (
    <div aria-hidden className="amb-layer pointer-events-none absolute inset-x-0 bottom-[1.2%] h-[5%] overflow-hidden">
      {[0, 1, 2].map((i) => (
        <Bike key={i} className={cn("absolute bottom-0 text-black/80", i === 2 && "amb-heavy")} style={{ width: i === 1 ? "3.4%" : "2.4%", height: "100%", animation: `${i === 1 ? "amb-drift-back" : "amb-drift"} ${26 + i * 9}s linear ${-i * 11}s infinite`, strokeWidth: i === 1 ? 3.2 : 2 }} />
      ))}
    </div>
  );
}

/** Langzaam draaiende discobal */
export function DiscoBall({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("amb-layer pointer-events-none absolute", className)}>
      <div className="mx-auto h-[3em] w-px bg-white/30" />
      <div className="relative size-[4.2em] overflow-hidden rounded-full shadow-[0_0_3em_rgba(255,255,255,.25)]" style={{ background: "conic-gradient(from 0deg, #888, #eee, #666, #fff, #777, #ddd, #555, #eee, #888)", animation: "amb-spin 9s linear infinite" }}>
        <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(rgba(0,0,0,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,.35) 1px, transparent 1px)", backgroundSize: "0.5em 0.5em" }} />
        <div className="absolute inset-0 rounded-full shadow-[inset_-0.8em_-0.8em_1.4em_rgba(0,0,0,.6)]" />
      </div>
    </div>
  );
}

