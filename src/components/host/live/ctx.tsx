"use client";

import { createContext, useCallback, useContext, useRef } from "react";
import type { HostView } from "@/server/engine/engine";
import { emitAck } from "@/lib/realtime";
import { useConfirm, useToast } from "@/components/ui";

export type HV = HostView;
export type HostCmd = { type: string; [k: string]: unknown };

interface Ctx {
  v: HV;
  send: (cmd: HostCmd, opts?: { quiet?: boolean; confirm?: { title: string; message?: string; confirmLabel?: string; danger?: boolean } }) => Promise<any>;
}

export const LiveCtx = createContext<Ctx | null>(null);
export function useLive() {
  const c = useContext(LiveCtx);
  if (!c) throw new Error("LiveCtx ontbreekt");
  return c;
}

/** Stuurt commando's naar de server; vraagt bevestiging als de server dat terugmeldt */
export function useSender() {
  const confirm = useConfirm();
  const toast = useToast();
  const busy = useRef(false);
  return useCallback<Ctx["send"]>(
    async (cmd, opts) => {
      if (opts?.confirm) {
        const ok = await confirm(opts.confirm);
        if (!ok) return null;
      }
      if (busy.current && cmd.type === "next") return null; // dubbelklik op 'Volgende' negeren
      busy.current = true;
      try {
        let res = await emitAck("host:cmd", cmd);
        if (!res.ok && res.confirm) {
          const ok = await confirm({ title: res.error ?? "Weet je het zeker?", message: res.confirm, confirmLabel: "Doorgaan" });
          if (!ok) return null;
          res = await emitAck("host:cmd", { ...cmd, force: true });
        }
        if (!res.ok) {
          toast(res.error ?? "Dat lukte niet.", "bad");
          return null;
        }
        return res;
      } finally {
        busy.current = false;
      }
    },
    [confirm, toast],
  );
}
