"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { StageBackground } from "@/components/stage";
import { cn } from "@/components/ui";

/** Een 16:9-venster dat het presentatiescherm op schaal nabootst */
export function StagePreview({ children, accent, background, className }: { children: (em: number) => ReactNode; accent?: string; background?: string | null; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [em, setEm] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setEm(e.contentRect.width * 0.0105));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("relative aspect-video w-full overflow-hidden rounded-xl bg-ink text-white ring-1 ring-line", className)} style={{ fontSize: em || 8 }} data-theme="dark">
      <StageBackground accent={accent} image={background} intensity={0.8} beams={false} />
      <div className="absolute inset-0">{em > 0 && children(em)}</div>
    </div>
  );
}
