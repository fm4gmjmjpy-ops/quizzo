"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/components/ui";

export function CodeEntry({ autoFocus, className }: { autoFocus?: boolean; className?: string }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const valid = /^\d{6}$/.test(code);
  const go = () => {
    if (!valid) return ref.current?.focus();
    setBusy(true);
    router.push(`/join/${code}`);
  };
  return (
    <form
      className={cn("w-full", className)}
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <label htmlFor="code" className="mb-2 block text-sm font-medium text-white/70">
        Spelcode
      </label>
      <div className="relative">
        <input
          id="code"
          ref={ref}
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={7}
          placeholder="000 000"
          value={code.length > 3 ? code.slice(0, 3) + " " + code.slice(3) : code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="font-display tabular h-[72px] w-full rounded-2xl bg-white/[0.07] px-5 text-center text-[34px] font-extrabold tracking-[0.18em] text-white ring-1 ring-white/15 placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-cyan"
          aria-describedby="code-help"
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        className={cn(
          "mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-bold transition-all active:scale-[0.98]",
          valid ? "bg-cyan text-ink shadow-[0_12px_40px_-12px_#20DBFF]" : "bg-white/10 text-white/50",
        )}
      >
        Meespelen <ArrowRight className="size-5" />
      </button>
      <p id="code-help" className="mt-2 text-center text-xs text-white/45">
        De zescijferige code staat op het grote scherm.
      </p>
    </form>
  );
}
