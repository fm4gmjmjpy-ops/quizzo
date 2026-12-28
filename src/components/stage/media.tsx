"use client";

import { useMemo } from "react";
import { cn } from "@/components/ui";

/** Afbeelding met optioneel effect: uitzoomen, scherper worden of tegel voor tegel onthullen */
export function EffectImage({
  src,
  effect,
  progress,
  className,
  imgClassName,
  seed = "x",
}: {
  src: string;
  effect: "none" | "zoom" | "blur" | "tiles";
  progress: number; // 0..1
  className?: string;
  imgClassName?: string;
  seed?: string;
}) {
  const p = Math.max(0, Math.min(1, progress));
  const order = useMemo(() => {
    const n = 20;
    const arr = Array.from({ length: n }, (_, i) => i);
    let h = 0;
    for (const c of seed) h = (h * 33 + c.charCodeAt(0)) >>> 0;
    for (let i = n - 1; i > 0; i--) {
      h = (h * 1103515245 + 12345) >>> 0;
      const j = h % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [seed]);
  const style: React.CSSProperties = {};
  if (effect === "zoom") {
    style.transform = `scale(${1 + 7 * Math.pow(1 - p, 1.6)})`;
    style.transition = "transform .5s linear";
  }
  if (effect === "blur") {
    style.filter = `blur(${Math.round(42 * Math.pow(1 - p, 1.3))}px)`;
    style.transition = "filter .5s linear";
  }
  const shown = Math.floor(p * 20);
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <img src={src} alt="" className={cn("block size-full object-contain", imgClassName)} style={style} draggable={false} />
      {effect === "tiles" && p < 1 && (
        <div className="absolute inset-0 grid grid-cols-5 grid-rows-4">
          {Array.from({ length: 20 }, (_, i) => (
            <div key={i} className="border border-ink/60 bg-gradient-to-br from-plum-2 to-plum transition-opacity duration-700" style={{ opacity: order.indexOf(i) < shown ? 0 : 1 }} />
          ))}
        </div>
      )}
    </div>
  );
}
