"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, ExternalLink, Keyboard, MonitorPlay, MonitorX, QrCode as QrIcon, Undo2, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { Logo, QrCode, CodeDisplay } from "@/components/stage";
import { Badge, Button, Modal, Spinner, cn, useToast } from "@/components/ui";
import { emitAck, useRealtime, useServerTime } from "@/lib/realtime";
import { LiveCtx, useLive, useSender, type HV } from "@/components/host/live/ctx";
import { StagePanel } from "@/components/host/live/StagePanel";
import { PhaseControls } from "@/components/host/live/PhaseControls";
import { AnswersPanel } from "@/components/host/live/AnswersPanel";
import { SidePanel } from "@/components/host/live/SidePanel";
import { useTheme } from "@/components/host/HostShell";
import { PHASE_LABELS } from "@/shared/game";
import { I18nProvider, useT } from "@/components/i18n";
import { translate, translateMessage, type Lang } from "@/shared/i18n";

export default function LiveApp({ sessionId }: { sessionId: string }) {
  const { state: v, status, error } = useRealtime<HV>(() => emitAck("host:hello", { sessionId }), [sessionId]);
  const lang: Lang = v?.settings.language ?? "nl";
  const tr = useCallback((s: string, vars?: Record<string, string | number>) => translate(lang, s, vars), [lang]);
  const te = useCallback((s: string | null | undefined) => (s ? translateMessage(lang, s) : ""), [lang]);
  const send = useSender(lang);
  const toast = useToast();
  const [linksOpen, setLinksOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  useTheme();

  /* ---------------- sneltoetsen ---------------- */
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (!v) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("[role=dialog]")) return; // modals vangen zelf Esc
      const k = e.key;
      const stopwatch = v.host.question?.type === "challenge" && v.host.question.challenge?.tool === "stopwatch" && v.tool?.startedAt != null;
      if (k === " " && stopwatch) {
        e.preventDefault();
        void send({ type: "tool", op: "stop" });
      } else if (k === " ") {
        e.preventDefault();
        if (v.phase === "QUESTION_PREVIEW") void send({ type: "startTimer" });
        else if (["QUESTION_ACTIVE", "QUESTION_PAUSED"].includes(v.phase)) void send({ type: "toggleTimer" });
      } else if (k === "ArrowRight" || k === "Enter") {
        e.preventDefault();
        void send({ type: "next" });
      } else if (k === "ArrowLeft") {
        e.preventDefault();
        void send({ type: "prev" }, { confirm: { title: tr("Terug naar de vorige vraag?"), message: tr("Antwoorden en beoordelingen blijven bewaard."), confirmLabel: tr("Terug") } });
      } else if (k === "l" || k === "L") {
        void send({ type: "lock", locked: !v.locked });
      } else if (k === "p" || k === "P") {
        if (v.phase === "BREAK") void send({ type: "back" });
        else if (!["QUESTION_ACTIVE", "QUESTION_PAUSED", "COUNTDOWN"].includes(v.phase)) void send({ type: "break", message: v.host.settings.breakMessage, minutes: v.host.settings.breakMinutes });
      } else if (k === "?") {
        setKeysOpen(true);
      } else if (k === "r" || k === "R") {
        if (v.host.question && ["QUESTION_CLOSED", "REVIEW"].includes(v.phase)) void send({ type: "reveal" });
      } else if (k === "s" || k === "S") {
        void send({ type: "leaderboard" });
      } else if (k === "f" || k === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (k === "Escape") {
        if (["LEADERBOARD", "BREAK", "WHEEL"].includes(v.phase)) void send({ type: "back" });
      }
    },
    [v, send],
  );
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  // waarschuw bij sluiten tijdens een vraag
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (v && ["QUESTION_ACTIVE", "COUNTDOWN"].includes(v.phase)) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [v]);

  if (!v) {
    return (
      <div lang={lang} className="grid min-h-[100dvh] place-items-center bg-bg p-6 text-center text-fg">
        {error ? (
          <div className="max-w-sm">
            <p className="font-semibold">{te(error)}</p>
            <div className="mt-4 flex justify-center gap-2">
              <Link href="/host" className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold ring-1 ring-line">
                {tr("Naar het overzicht")}
              </Link>
              {error.includes("Log") && (
                <Link href={`/host/login?next=/host/live/${sessionId}`} className="inline-flex h-10 items-center rounded-xl bg-volt px-4 text-sm font-semibold text-white">
                  {tr("Inloggen")}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-muted">
            <Spinner /> {tr("Verbinden met de quiz…")}
          </div>
        )}
      </div>
    );
  }

  const h = v.host;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const displayUrl = `${origin}/display/${v.code}?k=${h.displayKey}`;
  const joinUrl = v.joinUrl || `${origin}/join/${v.code}`;
  const displayLost = h.displays.count === 0 && h.displays.everConnected;
  const online = v.teams.filter((t) => t.online).length;

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(tr("{x} gekopieerd.", { x: tr(label) }), "good");
    } catch {
      toast(tr("Kopiëren lukte niet. Selecteer de link handmatig."), "bad");
    }
  };

  return (
    <I18nProvider lang={lang} edition={v.settings.edition} scoped>
    <LiveCtx.Provider value={{ v, send }}>
      <div className="min-h-[100dvh] bg-bg pb-28 text-fg lg:pb-8">
        {/* ---------- bovenbalk ---------- */}
        <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-3 sm:px-5">
            <Link href="/host" className="shrink-0" aria-label={tr("Naar het overzicht")}>
              <Logo size="sm" />
            </Link>
            <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
              <span className="truncate text-sm font-semibold">{v.title}</span>
              {h.isTest && <Badge tone="warn">{tr("Testsessie")}</Badge>}
              <Badge tone="volt">{tr(PHASE_LABELS[v.phase])}</Badge>
            </div>
            <div className="flex-1 md:hidden" />
            <button onClick={() => setLinksOpen(true)} className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 ring-line hover:bg-panel" title={tr("Spelcode, QR en links")}>
              <QrIcon className="size-4 text-muted" />
              <CodeDisplay code={v.code} className="text-[15px] text-fg" />
            </button>
            <span className={cn("hidden items-center gap-1.5 text-xs font-medium sm:flex", status === "online" ? "text-good" : "text-bad")} title={status === "online" ? tr("Verbonden met de server") : tr("Geen verbinding")}>
              {status === "online" ? <Wifi className="size-4" /> : <WifiOff className="size-4" />}
              <span className="hidden lg:inline">{online}/{v.teams.length} {tr("online")}</span>
            </span>
            <a
              href={displayUrl}
              target="_blank"
              rel="noreferrer"
              className={cn("flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold ring-1", h.displays.count ? "text-good ring-good/30" : "text-gold ring-gold/40")}
              title={h.displays.count ? tr("Presentatiescherm verbonden ({x})", { x: h.displays.sizes.join(", ") }) : tr("Presentatiescherm openen")}
            >
              {h.displays.count ? <MonitorPlay className="size-4" /> : <MonitorX className="size-4" />}
              <span className="hidden sm:inline">{h.displays.count ? tr("Scherm") : tr("Scherm openen")}</span>
              {h.displays.count > 0 && (h.displays.audio ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5 text-gold" />)}
            </a>
            <Button
              size="sm"
              variant="ghost"
              disabled={!h.undoLabel}
              title={h.undoLabel ? `${tr("Ongedaan maken")}: ${te(h.undoLabel)}` : tr("Niets om ongedaan te maken")}
              aria-label={tr("Laatste actie ongedaan maken")}
              onClick={() => send({ type: "undo" }, { confirm: { title: tr("Laatste actie ongedaan maken?"), message: tr("“{x}” wordt teruggedraaid. Een lopende timer wordt gepauzeerd.", { x: te(h.undoLabel) }), confirmLabel: tr("Ongedaan maken") } })}
            >
              <Undo2 className="size-4" />
            </Button>
            <AvControls />
            <Button size="sm" variant="ghost" title={tr("Sneltoetsen (?)")} aria-label={tr("Sneltoetsen tonen")} onClick={() => setKeysOpen(true)}>
              <Keyboard className="size-4" />
            </Button>
          </div>
          {status !== "online" && (
            <div className="bg-bad/90 px-4 py-1.5 text-center text-sm font-semibold text-white" role="alert">
              {tr("Geen verbinding met de server. We verbinden automatisch opnieuw; de quiz loopt door.")}
            </div>
          )}
          {displayLost && (
            <div className="flex items-center justify-center gap-2 bg-gold px-4 py-1.5 text-center text-sm font-semibold text-ink" role="alert">
              <AlertTriangle className="size-4" /> {tr("Het presentatiescherm is niet meer verbonden.")}
              <a href={displayUrl} target="_blank" rel="noreferrer" className="underline">
                {tr("Opnieuw openen")}
              </a>
            </div>
          )}
        </header>

        <div className="mx-auto grid max-w-[1600px] gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_400px]">
          <main className="min-w-0 space-y-4">
            <StagePanel />
            <PhaseControls />
            <AnswersPanel />
          </main>
          <SidePanel />
        </div>
      </div>

      <Modal open={keysOpen} onClose={() => setKeysOpen(false)} title={tr("Sneltoetsen")}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {([
            ["Spatie", "Timer starten / pauzeren (bij de stopwatch-challenge: stopwatch stoppen)"],
            ["→ of Enter", "Volgende stap"],
            ["←", "Vorige vraag"],
            ["R", "Antwoord onthullen"],
            ["S", "Tussenstand"],
            ["L", "Aanmelden open/dicht"],
            ["P", "Pauze aan/uit"],
            ["F", "Volledig scherm"],
            ["Esc", "Terug uit tussenstand of pauze"],
            ["?", "Dit overzicht"],
          ] as const).map(([k, d]) => (
            <div key={k} className="contents">
              <dt>
                <kbd className="rounded-md bg-panel-2 px-2 py-0.5 font-semibold ring-1 ring-line">{tr(k)}</kbd>
              </dt>
              <dd className="text-fg/85">{tr(d)}</dd>
            </div>
          ))}
        </dl>
      </Modal>
      <Modal open={linksOpen} onClose={() => setLinksOpen(false)} title={tr("Meespelen en presenteren")} wide>
        <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
          <div>
            <QrCode text={joinUrl} size="100%" className="aspect-square" />
            <p className="mt-2 text-center text-sm text-muted">
              {tr("Spelcode")} <CodeDisplay code={v.code} className="text-fg" />
            </p>
          </div>
          <div className="space-y-4 text-sm">
            <LinkRow label={tr("Link voor spelers")} url={joinUrl} onCopy={() => copy(joinUrl, "Spelerslink")} />
            <LinkRow label={tr("Presentatiescherm (niet delen met spelers)")} url={displayUrl} onCopy={() => copy(displayUrl, "Presentatielink")} secret />
            <LinkRow label={tr("Regiepaneel (bijv. op je telefoon, je moet ingelogd zijn)")} url={`${origin}/host/live/${h.sessionId}`} onCopy={() => copy(`${origin}/host/live/${h.sessionId}`, "Regielink")} />
            <p className="text-xs text-muted">{tr("Open het presentatiescherm op de laptop of computer die aan de tv of beamer hangt, en klik daar één keer om geluid en volledig scherm aan te zetten.")}</p>
          </div>
        </div>
      </Modal>
    </LiveCtx.Provider>
    </I18nProvider>
  );
}

function LinkRow({ label, url, onCopy, secret }: { label: string; url: string; onCopy: () => void; secret?: boolean }) {
  const tr = useT();
  return (
    <div>
      <span className="mb-1 block font-medium">{label}</span>
      <div className="flex gap-2">
        <input readOnly value={secret ? url.replace(/k=.*/, "k=••••••") : url} className="h-10 min-w-0 flex-1 rounded-xl bg-panel-2 px-3 text-muted ring-1 ring-line" onFocus={(e) => e.target.select()} />
        <Button size="md" onClick={onCopy} aria-label={`${label} kopiëren`} icon={<Copy className="size-4" />} />
        <a href={url} target="_blank" rel="noreferrer" className="grid size-10 place-items-center rounded-xl ring-1 ring-line hover:bg-panel-2" aria-label={tr("Openen")}>
          <ExternalLink className="size-4" />
        </a>
      </div>
    </div>
  );
}

export function useNow(active: boolean) {
  return useServerTime(active, 4);
}

function AvControls() {
  const tr = useT();
  const { v, send } = useLive();
  const muted = v.volume === 0;
  return (
    <div className="hidden items-center gap-1.5 md:flex">
      <Button size="sm" variant="ghost" aria-label={muted ? tr("Geluid aan") : tr("Geluid dempen")} title={muted ? tr("Geluid aan") : tr("Geluid dempen")} onClick={() => send({ type: "av", muted: !muted })}>
        {muted ? <VolumeX className="size-4 text-gold" /> : <Volume2 className="size-4" />}
      </Button>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        defaultValue={v.volume || v.host.settings.volume}
        aria-label={tr("Volume presentatiescherm")}
        className="w-20 accent-[#E60026]"
        onChange={(e) => send({ type: "av", volume: Number(e.target.value), muted: false }, { quiet: true })}
      />
      <select
        value={v.motion}
        onChange={(e) => send({ type: "av", motion: e.target.value })}
        aria-label={tr("Animaties op het scherm")}
        className="h-8 rounded-lg bg-panel-2 px-2 text-xs ring-1 ring-line"
      >
        <option value="full">{tr("Animaties: vol")}</option>
        <option value="reduced">{tr("Animaties: beperkt")}</option>
        <option value="off">{tr("Animaties: uit")}</option>
      </select>
    </div>
  );
}
