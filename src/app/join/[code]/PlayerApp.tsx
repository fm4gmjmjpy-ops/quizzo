"use client";

import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, ChevronRight, CircleCheck, CircleX, Clock, Coffee, Crown, Hand, KeyRound, ListChecks, Loader2, Monitor, RefreshCw, Sparkles, Trophy, WifiOff, X, Zap } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerView, PublicQuestion } from "@/shared/game";
import { AVATARS, REACTIONS } from "@/shared/quiz";
import { EINDHOVEN_AVATARS } from "@/components/stage/eindhoven";
import { emitAck, elapsedActive, getSocket, remainingOf, useRealtime, useServerTime } from "@/lib/realtime";
import { AnswerInput } from "@/components/player/AnswerInputs";
import { AnimatedNumber, fireConfetti, Logo, StageBackground, TeamAvatar, TimeBar } from "@/components/stage";
import { EffectImage } from "@/components/stage/media";
import { cn } from "@/components/ui";
import { quip, type Edition } from "@/shared/quips";
import type { Lang } from "@/shared/i18n";
import { AVATARS_BOLOGNA, AVATARS_PSMR } from "@/shared/quiz";
import { avatarLabel } from "@/components/stage";
import { adjeFree, adjeTasks } from "@/shared/game";
import { I18nProvider, useEdition, useLang, useT, useTE } from "@/components/i18n";

const storeKey = (code: string) => `qz:team:${code}`;

interface Saved {
  token: string;
  teamId: string;
}

function loadSaved(code: string): Saved | null {
  try {
    const v = localStorage.getItem(storeKey(code));
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

export default function PlayerApp({ code, initial }: { code: string; initial?: { lang: Lang; edition: Edition } }) {
  return (
    <I18nProvider lang={initial?.lang} edition={initial?.edition}>
      <PlayerRoot code={code} />
    </I18nProvider>
  );
}

function PlayerRoot({ code }: { code: string }) {
  const [saved, setSaved] = useState<Saved | null | undefined>(undefined);
  useEffect(() => setSaved(loadSaved(code)), [code]);
  if (saved === undefined) return <Shell><Centered><Loader2 className="size-8 animate-spin text-white/60" /></Centered></Shell>;
  if (!saved)
    return (
      <JoinFlow
        code={code}
        onJoined={(s) => {
          localStorage.setItem(storeKey(code), JSON.stringify(s));
          setSaved(s);
        }}
      />
    );
  return (
    <Game
      code={code}
      saved={saved}
      onLost={() => {
        localStorage.removeItem(storeKey(code));
        setSaved(null);
      }}
    />
  );
}

function Shell({ children, accent }: { children: React.ReactNode; accent?: string }) {
  const t = useT();
  const te = useTE();
  return (
    <main data-edition={useEdition()} className="relative min-h-[100dvh] overflow-hidden bg-ink text-white">
      <StageBackground beams={false} accent={accent} intensity={0.7} />
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-[max(env(safe-area-inset-top),12px)]">{children}</div>
    </main>
  );
}

function Centered({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-1 flex-col items-center justify-center text-center", className)}>{children}</div>;
}

/* ================================================================== */
/* Aanmelden                                                           */
/* ================================================================== */

function JoinFlow({ code, onJoined }: { code: string; onJoined: (s: Saved) => void }) {
  const t = useT();
  const te = useTE();
  const [info, setInfo] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const bo = useEdition() === "bologna";
  const avatarList: readonly string[] = bo ? AVATARS_BOLOGNA : AVATARS_PSMR;
  const [avatar, setAvatar] = useState<string>(() => avatarList[Math.floor(Math.random() * avatarList.length)]);
  const [busy, setBusy] = useState(false);
  const [recover, setRecover] = useState(false);
  const [rc, setRc] = useState("");

  useEffect(() => {
    let alive = true;
    const run = async () => {
      const res = await emitAck("player:lookup", { code });
      if (!alive) return;
      if (res.ok) setInfo(res);
      else if (res.error?.includes("Geen verbinding")) setTimeout(run, 1200);
      else setError(te(res.error ?? "Er ging iets mis."));
    };
    const t = setTimeout(run, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [code]);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await emitAck("player:join", { code, name, avatar });
    setBusy(false);
    if (res.ok) onJoined({ token: res.token, teamId: res.teamId });
    else setError(te(res.error ?? "Deelnemen mislukt."));
  };
  const doRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await emitAck("player:recover", { code, recoveryCode: rc });
    setBusy(false);
    if (res.ok) onJoined({ token: res.token, teamId: res.teamId });
    else setError(te(res.error ?? "Herstellen mislukt."));
  };

  if (!info && !error)
    return (
      <Shell>
        <Centered>
          <Loader2 className="size-8 animate-spin text-white/60" />
          <p className="mt-3 text-white/60">{t("Quiz zoeken…")}</p>
        </Centered>
      </Shell>
    );
  if (!info)
    return (
      <Shell>
        <Centered className="gap-5">
          <Logo size="md" />
          <p className="max-w-xs text-lg text-white/80">{error}</p>
          <Link href="/join" className="rounded-2xl bg-white/10 px-5 py-3 font-semibold">
            {t("Andere code invoeren")}
          </Link>
        </Centered>
      </Shell>
    );
  const team = info.playMode === "teams";
  const closed = info.finished || info.locked || (info.started && !info.lateJoin);
  return (
    <Shell>
      <header className="flex items-center justify-between py-2">
        <Logo size="sm" />
        <span className="font-display tabular rounded-full bg-white/10 px-3 py-1 text-sm font-bold">{code.slice(0, 3)} {code.slice(3)}</span>
      </header>
      <div className="mt-4 flex-1">
        <p className="text-sm font-medium text-cyan">{t("Je doet mee aan")}</p>
        <h1 className="font-display mt-1 text-balance text-3xl font-extrabold leading-tight">{info.title}</h1>
        {closed && !recover ? (
          <div className="mt-8 rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10">
            <p className="text-lg font-semibold">{info.finished ? t("Deze quiz is al afgelopen.") : info.locked ? t("Deelnemen is op dit moment gesloten.") : t("De quiz is al begonnen.")}</p>
            <p className="mt-1 text-white/60">{t("Was je al aangemeld? Gebruik de herstelcode van je team.")}</p>
            <button onClick={() => setRecover(true)} className="mt-4 flex items-center gap-2 font-semibold text-cyan">
              <KeyRound className="size-4" /> {t("Team herstellen")}
            </button>
          </div>
        ) : recover ? (
          <form onSubmit={doRecover} className="mt-8 flex flex-col gap-4">
            <label className="block">
              <span className="mb-2 block font-semibold">{t("Herstelcode van je team")}</span>
              <input
                value={rc}
                onChange={(e) => setRc(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="ABC-123"
                autoCapitalize="characters"
                className="font-display h-16 w-full rounded-2xl bg-white/[0.08] px-5 text-center text-3xl font-bold tracking-[0.15em] ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan"
              />
              <span className="mt-2 block text-sm text-white/55">{t("Deze code staat op het scherm van het andere apparaat van je team, of vraag hem aan de quizmaster.")}</span>
            </label>
            {error && <p className="rounded-xl bg-bad/15 px-4 py-3 text-sm font-medium text-[#ffc0c8]">{error}</p>}
            <button disabled={busy || rc.replace(/[^A-Z0-9]/g, "").length < 6} className="h-14 rounded-2xl bg-cyan text-lg font-bold text-ink disabled:opacity-40">
              {busy ? t("Bezig…") : t("Herstellen")}
            </button>
            <button type="button" onClick={() => setRecover(false)} className="text-white/60">
              {t("Terug")}
            </button>
          </form>
        ) : (
          <form onSubmit={join} className="mt-7 flex flex-col gap-6">
            <label className="block">
              <span className="mb-2 block font-semibold">{team ? t("Teamnaam") : t("Je naam")}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 28))}
                placeholder={team ? (bo ? "E.g. The Spritz Scholars" : "Bijv. De Kenners") : bo ? "E.g. Giulia" : "Bijv. Sanne"}
                autoComplete="off"
                enterKeyHint="go"
                className="h-16 w-full rounded-2xl bg-white/[0.08] px-5 text-xl font-semibold ring-1 ring-white/15 placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan"
              />
            </label>
            <fieldset>
              <legend className="mb-3 font-semibold">{t("Kies een avatar")}</legend>
              <p className="-mt-2 mb-2 text-xs text-white/55">{avatarLabel(avatar) !== avatar ? avatarLabel(avatar) : t("Eigen foto kun je na het aanmelden uploaden")}</p>
              <div className="grid grid-cols-5 gap-2.5">
                {avatarList.map((a) => (
                  <button
                    type="button"
                    key={a}
                    onClick={() => setAvatar(a)}
                    aria-pressed={avatar === a}
                    aria-label={avatarLabel(a)}
                    title={avatarLabel(a)}
                    className={cn("grid place-items-center rounded-2xl p-1 transition-all", avatar === a ? "scale-110 bg-white/15 ring-2 ring-cyan" : "opacity-75")}
                  >
                    <TeamAvatar avatar={a} name="" size={44} />
                  </button>
                ))}
              </div>
            </fieldset>
            {error && <p className="rounded-xl bg-bad/15 px-4 py-3 text-sm font-medium text-[#ffc0c8]">{error}</p>}
            <div className="sticky bottom-3 flex flex-col gap-3 pb-2">
              <button disabled={busy || !name.trim()} className="flex h-16 items-center justify-center gap-2 rounded-2xl bg-cyan text-xl font-bold text-ink shadow-[0_14px_40px_-14px_#F7F5F0] transition-transform active:scale-[0.98] disabled:opacity-40">
                {busy ? <Loader2 className="size-5 animate-spin" /> : null} {t("Deelnemen")}
              </button>
              <button type="button" onClick={() => setRecover(true)} className="text-sm text-white/55">
                {t("Al aangemeld op een ander apparaat?")} <span className="font-semibold text-white/80">{t("Team herstellen")}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </Shell>
  );
}

/* ================================================================== */
/* Spel                                                                */
/* ================================================================== */

function Game({ code, saved, onLost }: { code: string; saved: Saved; onLost: () => void }) {
  const t = useT();
  const te = useTE();
  const { state: v, status, error, helloResult } = useRealtime<PlayerView>(() => emitAck("player:hello", { code, token: saved.token }), [code, saved.token]);
  const [kicked, setKicked] = useState<string | null>(null);

  useEffect(() => {
    if (helloResult && !helloResult.ok && helloResult.unknown) onLost();
  }, [helloResult, onLost]);

  useEffect(() => {
    const sock = getSocket();
    const onKick = (m: { message: string }) => setKicked(m.message);
    sock.on("kicked", onKick);
    return () => {
      sock.off("kicked", onKick);
    };
  }, []);

  if (kicked)
    return (
      <Shell>
        <Centered className="gap-4">
          <CircleX className="size-14 text-bad" />
          <p className="text-xl font-semibold">{te(kicked)}</p>
          <button onClick={onLost} className="rounded-2xl bg-white/10 px-5 py-3 font-semibold">
            {t("Opnieuw deelnemen")}
          </button>
        </Centered>
      </Shell>
    );
  if (!v)
    return (
      <Shell>
        <Centered className="gap-3">
          {status === "offline" ? <WifiOff className="size-9 text-white/60" /> : <Loader2 className="size-8 animate-spin text-white/60" />}
          <p className="text-white/70">{error ? te(error) : status === "offline" ? t("Geen verbinding. We proberen het opnieuw…") : t("Verbinden…")}</p>
        </Centered>
      </Shell>
    );
  return <GameView v={v} status={status} />;
}

function TopBar({ v, status }: { v: PlayerView; status: string }) {
  const t = useT();
  const te = useTE();
  return (
    <header className="flex items-center gap-3 py-2">
      <TeamAvatar avatar={v.me.avatar} photo={v.me.photo} name={v.me.name} size={38} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold leading-tight">{v.me.name}</p>
        <p className="text-xs text-white/55">
          {v.round && !["LOBBY", "QUIZ_INTRO", "TEAMS_PARADE"].includes(v.phase) ? `${t("Ronde {n}", { n: v.round.number })} · ${v.round.title}` : v.title}
        </p>
      </div>
      {v.me.total !== null && (
        <div className="text-right">
          <p className="font-display tabular text-lg font-extrabold leading-none">
            <AnimatedNumber value={v.me.total} />
          </p>
          <p className="text-[11px] text-white/55">{v.me.rank ? t("plek {n}", { n: v.me.rank }) : t("punten")}</p>
        </div>
      )}
      {status !== "online" && (
        <span className="flex items-center gap-1 rounded-full bg-bad/20 px-2 py-1 text-xs font-semibold text-[#ffb3bf]">
          <WifiOff className="size-3.5" /> offline
        </span>
      )}
    </header>
  );
}

function GameView({ v, status }: { v: PlayerView; status: string }) {
  const t = useT();
  const te = useTE();
  const accent = v.round?.color;
  const qPhase = !!v.question && ["QUESTION_PREVIEW", "COUNTDOWN", "QUESTION_ACTIVE", "QUESTION_PAUSED", "QUESTION_CLOSED", "REVIEW", "ANSWER_REVEAL", "ANSWER_DISTRIBUTION"].includes(v.phase);
  const [cardOpen, setCardOpen] = useState(false);
  return (
    <Shell accent={accent}>
      <TopBar v={v} status={status} />
      <AnimatePresence mode="wait">
        <motion.div
          key={v.phase + (v.question?.id ?? "") + (v.question?.attempt ?? "")}
          className="flex min-h-0 flex-1 flex-col"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22 }}
        >
          {qPhase ? <QuestionScreen v={v} /> : <PhaseScreen v={v} />}
        </motion.div>
      </AnimatePresence>
      {v.answerCard.length > 0 && !["QUESTION_ACTIVE", "COUNTDOWN"].includes(v.phase) && (
        <button onClick={() => setCardOpen(true)} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/[0.08] font-semibold ring-1 ring-white/10">
          <ListChecks className="size-5" /> {t("Mijn antwoordkaart")}
        </button>
      )}
      {v.reactionsEnabled && !["QUESTION_ACTIVE"].includes(v.phase) && <Reactions />}
      <AnswerCard v={v} open={cardOpen} onClose={() => setCardOpen(false)} />
    </Shell>
  );
}

/* ---------------- fases buiten een vraag ---------------- */

function PhaseScreen({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  const now = useServerTime(v.phase === "BREAK" || v.phase === "ROUND_END", 2);
  switch (v.phase) {
    case "LOBBY":
      return (
        <Centered className="gap-6">
          <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}>
            <TeamAvatar avatar={v.me.avatar} photo={v.me.photo} name={v.me.name} size={132} ring="rgba(230,0,38,.5)" />
          </motion.div>
          <div>
            <p className="font-display text-3xl font-extrabold">{v.me.name}</p>
            <p className="mt-3 flex items-center justify-center gap-2 text-lg font-semibold text-good">
              <CircleCheck className="size-5" /> {t("Je bent verbonden!")}
            </p>
            <p className="mt-1 text-white/65">{t("Wacht tot de quiz begint.")}</p>
          </div>
          <TeamExtras v={v} />
        </Centered>
      );
    case "QUIZ_INTRO":
    case "TEAMS_PARADE":
      return (
        <Centered className="gap-4">
          <Sparkles className="size-12 text-gold" />
          <p className="font-display text-3xl font-extrabold">{t("De quiz begint!")}</p>
          <p className="text-white/65">{t("Kijk naar het grote scherm.")}</p>
        </Centered>
      );
    case "ROUND_INTRO":
      return (
        <Centered className="gap-4">
          <p className="font-display text-lg font-bold" style={{ color: v.round?.color }}>
            {v.round?.tiebreak ? t("Beslissing") : t("Ronde {n}", { n: v.round?.number ?? "" })}
          </p>
          <p className="font-display text-balance text-4xl font-extrabold leading-tight">{v.round?.title}</p>
          {v.round?.description && <p className="max-w-sm text-white/65">{v.round.description}</p>}
          {v.round?.tiebreak && !v.me.eligible && <p className="rounded-xl bg-white/10 px-4 py-2 text-sm">{t("Alleen de teams die gelijk staan spelen deze vraag.")}</p>}
          <TeamExtras v={v} />
        </Centered>
      );
    case "ROUND_END": {
      const left = v.roundCloseAt ? Math.max(0, Math.ceil((v.roundCloseAt - now) / 1000)) : null;
      return (
        <Centered className="gap-4">
          <Check className="size-12 text-good" />
          <p className="font-display text-3xl font-extrabold">{t("Einde van de ronde")}</p>
          {left !== null ? (
            <p className="text-lg text-gold">{t("Je kunt je antwoorden nog {n} seconden aanpassen.", { n: left })}</p>
          ) : v.settings.revealMode !== "question" && !v.reviewing ? (
            <p className="text-white/65">{t("De antwoorden worden zo onthuld op het grote scherm.")}</p>
          ) : (
            <p className="text-white/65">{t("Kijk naar het grote scherm.")}</p>
          )}
        </Centered>
      );
    }
    case "ADJES":
      return <AdjesPhone v={v} />;
    case "LEADERBOARD":
      return (
        <Centered className="gap-3">
          <Trophy className="size-12 text-gold" />
          <p className="font-display text-3xl font-extrabold">{t("Tussenstand")}</p>
          {v.me.rank ? (
            <p className="text-xl">
              {t("Jullie staan op plek")} <span className="font-display font-extrabold text-gold">{v.me.rank}</span> {t("met {n} punten", { n: v.me.total ?? 0 })}
            </p>
          ) : (
            <p className="text-white/65">{v.leaderboardHidden ? t("De stand blijft geheim tot de finale!") : t("Kijk naar het grote scherm.")}</p>
          )}
        </Centered>
      );
    case "BREAK": {
      const left = v.breakInfo?.endsAt ? Math.max(0, v.breakInfo.endsAt - now) : null;
      return (
        <Centered className="gap-4">
          <Coffee className="size-12 text-cyan" />
          <p className="font-display text-3xl font-extrabold">{t("Pauze")}</p>
          <p className="max-w-xs text-lg text-white/75">{v.breakInfo?.message}</p>
          {left !== null && (
            <p className="font-display tabular text-5xl font-extrabold">
              {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}
            </p>
          )}
        </Centered>
      );
    }
    case "WHEEL":
      return (
        <Centered className="gap-4">
          <RefreshCw className="size-12 animate-spin text-gold" style={{ animationDuration: "2s" }} />
          <p className="font-display text-3xl font-extrabold">{t("Het rad draait…")}</p>
          <p className="text-white/65">{t("Kijk naar het grote scherm.")}</p>
        </Centered>
      );
    case "FINAL_INTRO":
    case "FINAL_PODIUM":
      return v.me.winner ? <Winner v={v} /> : (
        <Centered className="gap-4">
          <Monitor className="size-12 text-gold" />
          <p className="font-display text-3xl font-extrabold">{t("De einduitslag")}</p>
          <p className="text-white/65">{t("Alle ogen op het grote scherm…")}</p>
        </Centered>
      );
    case "FINISHED":
    case "WRAPPED":
      return v.me.winner ? <Winner v={v} /> : (
        <Centered className="gap-3">
          <p className="text-white/60">{t("Jullie eindigden op")}</p>
          <p className="font-display text-7xl font-extrabold">{v.me.rank ?? "–"}</p>
          <p className="text-lg">{t("met {n} punten", { n: v.me.total ?? 0 })}</p>
          <p className="mt-4 text-white/60">{t("Bedankt voor het meespelen!")}</p>
        </Centered>
      );
    default:
      return <Centered>{t("Kijk naar het grote scherm.")}</Centered>;
  }
}

function Winner({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  useEffect(() => {
    void fireConfetti("phone");
    const t = setInterval(() => void fireConfetti("phone"), 6000);
    return () => clearInterval(t);
  }, []);
  return (
    <Centered className="relative z-10 gap-5">
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 12 }} className="relative">
        <div className="absolute inset-0 -z-10 animate-pulse rounded-full bg-gold/30 blur-3xl" />
        <Crown className="size-28 fill-gold/30 text-gold drop-shadow-[0_0_30px_#F5C542]" />
      </motion.div>
      <p className="font-display gold-text text-balance text-[2.6rem] font-extrabold leading-tight drop-shadow-[0_4px_20px_rgba(0,0,0,.6)]">{useEdition() === "bologna" ? "You won! Bellissimo!" : t("Jullie hebben gewonnen!")}</p>
      <p className="text-xl">{v.me.name} · {v.me.total} {t("punten")}</p>
    </Centered>
  );
}

/* joker, teamfoto en herstelcode */
function TeamExtras({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rounds = v.rounds.filter((r) => !r.tiebreak);
  const upcoming = rounds.filter((r) => (v.round ? r.number > v.round.number || (r.number === v.round.number && v.phase === "ROUND_INTRO") : true) && v.phase !== "FINISHED");
  const photo = async (f: File) => {
    setBusy(true);
    setErr(null);
    try {
      const dataUrl = await resizeImage(f, 480);
      const res = await emitAck("player:photo", { dataUrl }, 20000);
      if (!res.ok) setErr(te(res.error ?? "Uploaden mislukt."));
    } catch {
      setErr(t("Deze foto kon niet worden gelezen."));
    }
    setBusy(false);
  };
  return (
    <div className="flex w-full flex-col gap-3">
      {v.settings.mechanics.joker && (
        <div className="rounded-3xl bg-white/[0.06] p-4 text-left ring-1 ring-white/10">
          <p className="flex items-center gap-2 font-semibold">
            <Zap className="size-4 text-gold" /> {t("Joker: dubbele punten in één ronde")}
          </p>
          {v.me.jokerRoundId ? (
            <p className="mt-1 text-sm text-white/65">{t("Ingezet op:")} {v.rounds.find((r) => r.id === v.me.jokerRoundId)?.title}</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {upcoming.map((r) => (
                <button
                  key={r.id}
                  onClick={async () => {
                    const res = await emitAck("player:joker", { roundId: r.id });
                    if (!res.ok) setErr(te(res.error ?? "Mislukt"));
                  }}
                  className="rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold ring-1 ring-white/15 active:scale-95"
                >
                  {r.number}. {r.title}
                </button>
              ))}
              {!upcoming.length && <p className="text-sm text-white/55">{t("Geen rondes meer beschikbaar.")}</p>}
            </div>
          )}
        </div>
      )}
      {v.settings.mechanics.teamPhotos && v.phase === "LOBBY" && (
        <>
          <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => e.target.files?.[0] && photo(e.target.files[0])} />
          <button onClick={() => fileRef.current?.click()} disabled={busy} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/[0.08] font-semibold ring-1 ring-white/10">
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />} {v.me.photo ? t("Andere teamfoto") : t("Teamfoto maken")}
          </button>
        </>
      )}
      {err && <p className="text-sm text-[#ffb3bf]">{err}</p>}
      <p className="text-xs text-white/45">
        {t("Herstelcode van je team:")} <span className="font-display font-bold tracking-wider text-white/75">{v.me.recoveryCode}</span>
      </p>
    </div>
  );
}

async function resizeImage(file: File, max: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------------- vraag ---------------- */

function useAnswer(v: PlayerView) {
  const t = useT();
  const te = useTE();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<{ qid: string; payload: any } | null>(null);
  const q = v.question!;
  useEffect(() => {
    setErr(null);
    setOptimistic(null);
  }, [q.id, q.attempt]);
  const submit = useCallback(
    async (payload: any, wager?: number) => {
      setBusy(true);
      setErr(null);
      setOptimistic({ qid: q.id, payload });
      const res = await emitAck("player:answer", { questionId: q.id, attempt: q.attempt, payload, wager });
      setBusy(false);
      if (!res.ok) {
        setOptimistic(null);
        setErr(te(res.error ?? "Insturen mislukt. Probeer het opnieuw."));
      } else if (navigator.vibrate) navigator.vibrate(30);
    },
    [q.id, q.attempt, te],
  );
  const current = v.myAnswer?.questionId === q.id ? v.myAnswer.payload : optimistic?.qid === q.id ? optimistic.payload : null;
  return { busy, err, submit, current };
}

function QuestionScreen({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  const q = v.question!;
  const active = v.phase === "QUESTION_ACTIVE";
  const now = useServerTime(active || v.phase === "COUNTDOWN", 8);
  const remaining = remainingOf(v.timer, now);
  const { busy, err, submit, current } = useAnswer(v);
  const [wager, setWager] = useState<number>(v.me.wager ?? 0);
  useEffect(() => setWager(v.me.wager ?? 0), [v.me.wager, q.id]);

  const header = (
    <div className="mb-3">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-white/60">
        <span>
          {t("Vraag")} {q.number}/{q.total}
          {q.special === "bomb" && <span className="ml-2 rounded-full bg-pink/25 px-2 py-0.5 text-pink">{t("Bomvraag ×2")}</span>}
          {q.special === "bonus" && <span className="ml-2 rounded-full bg-gold/25 px-2 py-0.5 text-gold">{t("Bonusvraag")}</span>}
          {q.special === "wager" && <span className="ml-2 rounded-full bg-gold/25 px-2 py-0.5 text-gold">{t("Alles of niets")}</span>}
          {v.me.jokerRoundId === v.round?.id && <span className="ml-2 rounded-full bg-gold/25 px-2 py-0.5 text-gold">Joker ×2</span>}
        </span>
        {remaining !== null && active && <span className="font-display tabular text-base text-white">{Math.ceil(remaining / 1000)}s</span>}
      </div>
      {(active || v.phase === "QUESTION_PAUSED") && <TimeBar remainingMs={remaining} durationMs={v.timer.durationMs} />}
    </div>
  );

  if (!v.me.eligible && ["QUESTION_PREVIEW", "COUNTDOWN", "QUESTION_ACTIVE", "QUESTION_PAUSED"].includes(v.phase))
    return (
      <Centered className="gap-3">
        <Hand className="size-12 text-white/50" />
        <p className="text-xl font-semibold">{t("Deze vraag is voor andere teams")}</p>
        <p className="text-white/60">{t("Kijk mee op het grote scherm.")}</p>
      </Centered>
    );

  if (v.phase === "COUNTDOWN") {
    const n = v.countdownEndsAt ? Math.max(1, Math.ceil((v.countdownEndsAt - now) / 1000)) : 3;
    return (
      <Centered>
        <p className="mb-4 text-white/65">{t("Maak je klaar…")}</p>
        <motion.p key={n} initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-[9rem] font-extrabold leading-none">
          {Math.min(3, n)}
        </motion.p>
      </Centered>
    );
  }

  if (v.phase === "QUESTION_PREVIEW")
    return (
      <div className="flex flex-1 flex-col">
        {header}
        {q.special === "wager" ? (
          <WagerBox v={v} wager={wager} setWager={setWager} />
        ) : (
          <>
            <QuestionText q={q} />
            <QuestionMediaPhone v={v} now={now} />
            <Centered className="gap-2">
              <Clock className="size-8 text-white/45" />
              <p className="text-white/65">{t("Luister naar de quizmaster. De tijd start zo.")}</p>
            </Centered>
          </>
        )}
      </div>
    );

  if (["ANSWER_REVEAL", "ANSWER_DISTRIBUTION"].includes(v.phase)) return <ResultScreen v={v} />;

  const closed = ["QUESTION_CLOSED", "REVIEW"].includes(v.phase);
  if (q.type === "buzzer") return <BuzzerScreen v={v} header={header} closed={closed} />;

  const submitted = !!current;
  const canEdit = v.me.canAnswer && (!submitted || v.settings.allowChange);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {header}
      <QuestionText q={q} small={["mc", "order", "list", "match"].includes(q.type)} />
      <QuestionMediaPhone v={v} now={now} />
      {q.hints.length > 0 && (
        <div className="mb-3 flex flex-col gap-1.5">
          {q.hints.map((h, i) => (
            <motion.p key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="rounded-xl bg-white/[0.07] px-3 py-2 text-sm">
              <span className="mr-2 font-bold text-gold">{t("Hint {n}", { n: i + 1 })}</span>
              {h}
            </motion.p>
          ))}
        </div>
      )}
      {q.special === "wager" && <p className="mb-2 text-center text-sm text-gold">{t("Je inzet: {n} punten", { n: v.me.wager ?? 0 })}</p>}
      {closed ? (
        <Centered className="gap-3">
          <Clock className="size-12 text-pink" />
          <p className="font-display text-3xl font-extrabold">{t("Tijd is om!")}</p>
          {current ? (
            <p className="text-white/75">
              {t("Jouw antwoord:")} <span className="font-semibold text-white">{v.myAnswer?.display ?? t("verzonden")}</span>
            </p>
          ) : (
            <p className="text-white/60">{t("Je hebt geen antwoord ingestuurd.")}</p>
          )}
          {v.settings.revealMode !== "question" && !v.round?.tiebreak && <p className="text-sm text-white/50">{v.settings.revealMode === "round" ? t("Het juiste antwoord volgt aan het einde van de ronde.") : t("Het juiste antwoord volgt aan het einde van de quiz.")}</p>}
        </Centered>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col">
          {v.phase === "QUESTION_PAUSED" && (
            <div className="absolute inset-0 z-10 grid place-items-center rounded-3xl bg-ink/70 backdrop-blur-sm">
              <p className="font-display text-2xl font-bold">{t("De tijd staat even stil")}</p>
            </div>
          )}
          {submitted && !canEdit ? (
            <SubmittedCard v={v} />
          ) : (
            <>
              <AnswerInput key={q.id + q.attempt} q={q} initial={current} disabled={!v.me.canAnswer} busy={busy} hidden={v.me.fiftyHidden} onSubmit={(p) => submit(p, q.special === "wager" ? wager : undefined)} />
              {submitted && <motion.p key={JSON.stringify(current)} initial={{ scale: 1.15, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-3 text-center text-sm font-semibold text-good">{t("Antwoord ontvangen! Je kunt het nog wijzigen zolang de tijd loopt.")}</motion.p>}
            </>
          )}
          {q.type === "mc" && !q.multi && v.me.fiftyLeft > 0 && !submitted && q.options.length >= 3 && v.me.fiftyHidden.length === 0 && (
            <button onClick={async () => void (await emitAck("player:fifty", { questionId: q.id }))} className="mt-3 h-11 rounded-xl bg-white/10 text-sm font-semibold ring-1 ring-white/15">
              {t("50/50 gebruiken ({n} over)", { n: v.me.fiftyLeft })}
            </button>
          )}
        </div>
      )}
      {err && <p className="mt-3 rounded-xl bg-bad/15 px-4 py-3 text-center text-sm font-semibold text-[#ffc0c8]">{err}</p>}
    </div>
  );
}

function SubmittedCard({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  return (
    <Centered className="gap-4">
      <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 15 }} className="grid size-24 place-items-center rounded-full bg-good/20 ring-4 ring-good/40">
        <Check className="size-12 text-good" strokeWidth={3} />
      </motion.div>
      <p className="font-display text-3xl font-extrabold">{useEdition() === "bologna" ? "Ricevuto! 🤌" : t("Antwoord ontvangen!")}</p>
      <p className="max-w-xs text-white/70">
        {t("Jouw antwoord:")} <span className="font-semibold text-white">{v.myAnswer?.display}</span>
      </p>
    </Centered>
  );
}

function QuestionText({ q, small }: { q: PublicQuestion; small?: boolean }) {
  if (!q.text) return null;
  return <h1 className={cn("font-display mb-3 text-balance font-bold leading-snug [overflow-wrap:anywhere]", small ? "text-xl" : "text-2xl")}>{q.text}</h1>;
}

function QuestionMediaPhone({ v, now }: { v: PlayerView; now: number }) {
  const t = useT();
  const te = useTE();
  const q = v.question!;
  const progress = q.imageEffect === "none" ? 1 : v.phase === "QUESTION_PREVIEW" ? 0 : ["QUESTION_CLOSED", "REVIEW", "ANSWER_REVEAL", "ANSWER_DISTRIBUTION"].includes(v.phase) ? 1 : elapsedActive(v.timer, now) / 1000 / q.imageEffectSeconds;
  return (
    <>
      {q.image && <EffectImage src={q.image} effect={q.imageEffect} progress={progress} seed={q.id} className="mb-3 max-h-[28vh] rounded-2xl bg-black/30" imgClassName="max-h-[28vh] mx-auto" />}
      {q.gallery.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          {q.gallery.map((g) => (
            <img key={g} src={g} alt="" className="aspect-square w-full rounded-xl object-cover" />
          ))}
        </div>
      )}
      {(q.video || q.audio) && (
        <p className="mb-3 flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2 text-sm text-white/75">
          <Monitor className="size-4" /> {q.video ? t("Kijk naar het fragment op het grote scherm.") : t("Luister naar het fragment via het grote scherm.")}
        </p>
      )}
    </>
  );
}

function WagerBox({ v, wager, setWager }: { v: PlayerView; wager: number; setWager: (n: number) => void }) {
  const t = useT();
  const te = useTE();
  const max = Math.max(0, v.me.total ?? 0);
  const [saved, setSaved] = useState<number | null>(v.me.wager);
  return (
    <Centered className="gap-5">
      <Sparkles className="size-10 text-gold" />
      <p className="font-display text-3xl font-extrabold">{t("Alles of niets")}</p>
      <p className="max-w-xs text-white/70">{t("Hoeveel punten zet je in? Goed = punten erbij, fout = punten eraf. De vraag verschijnt zo.")}</p>
      <p className="font-display tabular text-6xl font-extrabold text-gold">{wager}</p>
      <input type="range" min={0} max={max} value={wager} onChange={(e) => setWager(Number(e.target.value))} className="w-full accent-[#F5C542]" aria-label={t("Inzet")} />
      <p className="text-sm text-white/50">{t("Maximaal {n} punten", { n: max })}</p>
      <button
        onClick={async () => {
          const r = await emitAck("player:wager", { questionId: v.question!.id, amount: wager });
          if (r.ok) setSaved(r.wager);
        }}
        className="h-14 w-full rounded-2xl bg-gold text-lg font-bold text-ink"
      >
        {saved === wager ? t("Inzet vastgelegd") : t("Inzet vastleggen")}
      </button>
    </Centered>
  );
}

function BuzzerScreen({ v, header, closed }: { v: PlayerView; header: React.ReactNode; closed: boolean }) {
  const t = useT();
  const te = useTE();
  const [pos, setPos] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const mine = v.buzzer.order.findIndex((b) => b.teamId === v.me.teamId);
  const position = mine >= 0 ? mine + 1 : pos;
  const can = v.phase === "QUESTION_ACTIVE" && v.buzzer.open && position === null;
  const buzz = async () => {
    if (navigator.vibrate) navigator.vibrate(60);
    const r = await emitAck("player:buzz", {});
    if (r.ok) setPos(r.position);
    else setErr(te(r.error ?? "Mislukt"));
  };
  const result = v.buzzer.order[mine]?.result;
  return (
    <div className="flex flex-1 flex-col">
      {header}
      <QuestionText q={v.question!} />
      <Centered className="gap-5">
        {position ? (
          <>
            <p className="font-display text-6xl font-extrabold">{position === 1 ? t("Eerste!") : `#${position}`}</p>
            <p className="text-lg text-white/75">{result === "correct" ? t("Goed! Punt voor jullie.") : result === "incorrect" ? t("Helaas, niet goed.") : position === 1 ? t("Geef je antwoord aan de quizmaster!") : t("Je staat in de rij.")}</p>
          </>
        ) : (
          <motion.button
            whileTap={{ scale: 0.92 }}
            disabled={!can}
            onClick={buzz}
            className="font-display grid size-64 place-items-center rounded-full text-4xl font-extrabold text-white disabled:opacity-35"
            style={{ background: "radial-gradient(circle at 35% 30%, #ff8ab0, #FF3D5A 45%, #a40d45)", boxShadow: "0 24px 60px -16px #FF3D5A, inset 0 -10px 30px rgba(0,0,0,.3), inset 0 6px 16px rgba(255,255,255,.35)" }}
          >
            {closed ? t("Gesloten") : "BUZZ"}
          </motion.button>
        )}
        {err && <p className="text-sm text-[#ffb3bf]">{err}</p>}
      </Centered>
    </div>
  );
}

/* ---------------- uitslag ---------------- */

function ResultScreen({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  const edition = useEdition();
  const r = v.myResult;
  useEffect(() => {
    if (r?.status === "correct") void fireConfetti("small");
    if (navigator.vibrate) navigator.vibrate(r?.status === "correct" ? [40, 60, 40] : 80);
  }, [r?.status]);
  if (!v.me.eligible && !r?.ownText)
    return (
      <Centered className="gap-2">
        <p className="text-white/60">{t("Het juiste antwoord")}</p>
        <p className="font-display text-3xl font-extrabold">{v.reveal?.answerText}</p>
      </Centered>
    );
  const status = r?.status ?? "none";
  const good = status === "correct";
  const partial = status === "partial";
  const review = status === "review";
  const invalid = v.reveal?.invalidated;
  return (
    <Centered className="gap-5">
      <motion.div
        initial={{ scale: 0.3, rotate: good ? -20 : 0 }}
        animate={good ? { scale: 1, rotate: 0 } : { scale: 1, x: review || invalid ? 0 : [0, -10, 10, -6, 6, 0] }}
        transition={good ? { type: "spring", stiffness: 260, damping: 12 } : { duration: 0.5 }}
        className={cn("grid size-28 place-items-center rounded-full ring-4", good ? "bg-good/25 ring-good/60" : partial ? "bg-gold/20 ring-gold/50" : review || invalid ? "bg-white/10 ring-white/20" : "bg-bad/15 ring-bad/40")}
      >
        {good ? <Check className="size-14 text-good" strokeWidth={3} /> : partial ? <Sparkles className="size-12 text-gold" /> : review ? <Loader2 className="size-12 animate-spin text-white/70" /> : invalid ? <X className="size-12 text-white/50" /> : <X className="size-14 text-bad" strokeWidth={3} />}
      </motion.div>
      <p className={cn("font-display text-4xl font-extrabold", good ? "text-good" : partial ? "text-gold" : review || invalid ? "text-white" : "text-[#ff8a96]")}>
        {invalid ? t("Vraag vervallen") : good ? t("Goed!") : partial ? t("Deels goed") : review ? t("Je antwoord wordt beoordeeld") : r?.ownText ? t("Helaas, fout") : t("Geen antwoord")}
      </p>
      {r?.ownText && (
        <div className="w-full rounded-2xl bg-white/[0.06] p-4 text-left ring-1 ring-white/10">
          <p className="text-xs text-white/55">{t("Jouw antwoord")}</p>
          <p className="font-semibold">{r.ownText}</p>
        </div>
      )}
      <div className="w-full rounded-2xl bg-good/10 p-4 text-left ring-1 ring-good/25">
        <p className="text-xs text-good/80">{t("Juiste antwoord")}</p>
        <p className="font-semibold">{v.reveal?.answerText}</p>
        {v.reveal?.explanation && <p className="mt-2 text-sm text-white/65">{v.reveal.explanation}</p>}
      </div>
      {!review && !invalid && (
        <p className="font-display text-2xl font-bold">
          {(r?.points ?? 0) > 0 ? "+" : ""}
          {new Intl.NumberFormat("nl-NL").format(r?.points ?? 0)} {Math.abs(r?.points ?? 0) === 1 ? t("punt") : t("punten")}
        </p>
      )}
      {v.me.streak >= 5 && good && <p className="rounded-full bg-gold/20 px-4 py-1.5 text-sm font-bold text-gold">{t("{n} goed op rij!", { n: v.me.streak })}</p>}
      {!review && !invalid && (r?.ownText || good) && <p className={cn("-rotate-2 px-3 py-1 text-lg font-extrabold uppercase", good ? "bg-good text-anthracite" : "bg-red text-offwhite")}>{quip(good ? "correct" : "wrong", (v.question?.id ?? "") + v.me.teamId, edition)}</p>}
    </Centered>
  );
}

/* ---------------- De Adjes-afrekening ---------------- */

function AdjesPhone({ v }: { v: PlayerView }) {
  const t = useT();
  const te = useTE();
  const lang = useLang();
  const bo = useEdition() === "bologna";
  const a = v.adjes;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const received = a ? a.assignments.filter((x) => x.to === v.me.teamId && !x.cancelled) : [];
  const shownReceived = a && a.step >= 1 ? received.filter((x) => x.from !== null || a.step >= 1) : [];
  useEffect(() => {
    if (shownReceived.length && navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }, [shownReceived.length]);
  if (!a) return null;
  const me = v.me.teamId;
  const isWinner = a.winners.includes(me);
  const isLoser = a.losers.includes(me);
  const myPick = a.assignments.find((x) => x.from === me);
  const name = (id: string | null) => v.teams.find((t) => t.id === id)?.name ?? "?";
  const pick = async (to: string) => {
    setBusy(true);
    setErr(null);
    const r = await emitAck("player:adjesPick", { to });
    if (!r.ok) setErr(te(r.error ?? "Dat lukte niet."));
    setBusy(false);
  };
  const tasks = adjeTasks(lang);
  const task = (n: number | null) => (n === null ? adjeFree(lang) : tasks[n] ?? adjeFree(lang));
  return (
    <div className="flex flex-1 flex-col gap-4 py-4">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold">{t("Na ronde {n}", { n: a.roundNumber })}</p>
        <p className="font-display mt-1 -skew-x-6 bg-red px-3 py-1 text-3xl font-extrabold uppercase">{bo ? "🍹 The Aperitivo Ceremony" : "De Adjes-afrekening"}</p>
      </div>
      {a.step === 0 && <p className="text-center text-white/75">{bo ? "Watch the big screen… who is getting an Aperitivo?" : "Kijk naar het grote scherm… wie krijgt er een Adje?"}</p>}
      {a.step === 1 && isWinner && (
        <div className="rounded-2xl bg-gold/10 p-4 text-center ring-1 ring-gold/40">
          <Crown className="mx-auto size-8 text-gold" />
          <p className="font-display text-xl font-extrabold text-gold">{bo ? "The Italian Royalty!" : "Rondewinnaar!"}</p>
          <p className="text-sm text-white/70">{bo ? "In a moment you get to hand out an Aperitivo here." : "Zo meteen mogen jullie hier een Adje uitdelen."}</p>
        </div>
      )}
      {a.step >= 2 && isWinner && !myPick && (
        <div className="rounded-2xl bg-gold/10 p-4 ring-1 ring-gold/40">
          <p className="flex items-center gap-2 font-display text-xl font-extrabold text-gold">
            <Crown className="size-5" /> {bo ? "Time for revenge: hand out an Aperitivo!" : "Jullie mogen een Adje uitdelen!"}
          </p>
          <p className="mt-1 text-sm text-white/70">{t("Kies het team dat de feestopdracht krijgt.")}</p>
          <div className="mt-3 grid gap-2">
            {v.teams
              .filter((t) => t.id !== me)
              .map((t) => (
                <button key={t.id} disabled={busy} onClick={() => void pick(t.id)} className="flex items-center gap-3 rounded-xl bg-white/[0.07] px-3 py-3 text-left font-semibold ring-1 ring-white/10 active:scale-[0.98] disabled:opacity-50">
                  <TeamAvatar avatar={t.avatar} name={t.name} photo={t.photo} size="2.2rem" />
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <ChevronRight className="size-5 text-white/40" />
                </button>
              ))}
          </div>
          {err && <p className="mt-2 text-sm text-[#ff8a96]">{err}</p>}
        </div>
      )}
      {myPick && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-2xl bg-gold/10 p-4 text-center ring-1 ring-gold/40">
          <p className="text-white/70">{t("Jullie hebben gekozen voor")}</p>
          <p className="font-display text-3xl font-extrabold text-gold">{name(myPick.to)}</p>
        </motion.div>
      )}
      {a.step >= 1 && isLoser && (
        <motion.div initial={{ scale: 1.4, rotate: -6, opacity: 0 }} animate={{ scale: 1, rotate: -2, opacity: 1 }} className="rounded-2xl bg-red/20 p-4 text-center ring-2 ring-red">
          <p className="font-display text-2xl font-extrabold uppercase">{bo ? "The Erasmus Disasters!" : "Rondeverliezer!"}</p>
          <p className="text-sm text-white/75">{quip("challengeFail", a.roundId + me, bo ? "bologna" : "psmr")}</p>
        </motion.div>
      )}
      {shownReceived.length > 0 && (
        <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
          <p className="font-display text-xl font-extrabold">{bo ? `You get ${shownReceived.length === 1 ? "an Aperitivo" : `${shownReceived.length} Aperitivi`}! 🍹` : `Jullie krijgen ${shownReceived.length === 1 ? "een Adje" : `${shownReceived.length} Adjes`}!`}</p>
          <ul className="mt-2 space-y-2 text-sm">
            {shownReceived.map((x) => (
              <li key={x.id} className="rounded-xl bg-black/30 p-3">
                <p className="text-white/60">{x.from ? t("Uitgedeeld door {name}", { name: name(x.from) }) : t("Omdat jullie laagst scoorden deze ronde")}</p>
                <p className="font-semibold">{task(x.task)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-white/55">{t("Helemaal vrijwillig: neem een slok, iets alcoholvrijs of doe een alternatieve opdracht. Niemand hoeft een glas leeg te drinken.")}</p>
        </div>
      )}
      {a.step >= 1 && !isWinner && !isLoser && !shownReceived.length && <p className="text-center text-white/70">{t("Jullie ontspringen de dans… voorlopig.")}</p>}
    </div>
  );
}

/* ---------------- antwoordkaart ---------------- */

function AnswerCard({ v, open, onClose }: { v: PlayerView; open: boolean; onClose: () => void }) {
  const t = useT();
  const te = useTE();
  const [edit, setEdit] = useState<string | null>(null);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex flex-col bg-ink/95 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col overflow-hidden px-4 pb-4 pt-[max(env(safe-area-inset-top),16px)]">
            <header className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold">{t("Antwoordkaart")}</h2>
              <button onClick={onClose} className="rounded-full bg-white/10 p-2" aria-label={t("Sluiten")}>
                <X className="size-5" />
              </button>
            </header>
            <div className="flex-1 space-y-6 overflow-y-auto pb-6">
              {v.answerCard.map((r) => (
                <section key={r.roundTitle}>
                  <h3 className="mb-2 font-semibold text-cyan">{r.roundTitle}</h3>
                  <ol className="space-y-2">
                    {r.items.map((it) => (
                      <li key={it.questionId} className="rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10">
                        <div className="flex items-start gap-3">
                          <span className="font-display w-6 text-lg font-bold text-white/50">{it.number}</span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-white/65">{it.text}</p>
                            <p className="mt-0.5 font-semibold">{it.answer || <span className="text-white/40">{t("Geen antwoord")}</span>}</p>
                            {it.result && (
                              <p className={cn("mt-1 text-sm font-semibold", it.result.status === "correct" ? "text-good" : it.result.status === "partial" ? "text-gold" : "text-[#ff8a96]")}>
                                {it.result.status === "correct" ? t("Goed") : it.result.status === "partial" ? t("Deels goed") : it.result.status === "review" ? t("Wordt beoordeeld") : t("Fout")} · {it.result.correctText}
                              </p>
                            )}
                          </div>
                          {it.canEdit && (
                            <button onClick={() => setEdit(edit === it.questionId ? null : it.questionId)} className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-sm font-semibold">
                              {t("Wijzig")} <ChevronRight className="size-4" />
                            </button>
                          )}
                        </div>
                        {edit === it.questionId && <CardEditor v={v} questionId={it.questionId} onDone={() => setEdit(null)} />}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Wijzigen van een eerder antwoord (ronde/eind-modus). Vraaggegevens worden opnieuw opgehaald via de kaart. */
function CardEditor({ v, questionId, onDone }: { v: PlayerView; questionId: string; onDone: () => void }) {
  const t = useT();
  const te = useTE();
  const [q, setQ] = useState<PublicQuestion | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    void emitAck("player:cardQuestion", { questionId }).then((r) => (r.ok ? setQ(r.question) : setErr(te(r.error ?? "Niet beschikbaar"))));
  }, [questionId]);
  if (err) return <p className="mt-2 text-sm text-[#ffb3bf]">{err}</p>;
  if (!q) return <Loader2 className="mt-2 size-5 animate-spin" />;
  return (
    <div className="mt-3 border-t border-white/10 pt-3">
      <AnswerInput
        q={q}
        initial={(q as any).myPayload}
        onSubmit={async (payload) => {
          const r = await emitAck("player:answer", { questionId, attempt: q.attempt, payload });
          if (r.ok) onDone();
          else setErr(te(r.error ?? "Mislukt"));
        }}
      />
    </div>
  );
}

/* ---------------- reacties ---------------- */

function Reactions() {
  const t = useT();
  const te = useTE();
  const [cool, setCool] = useState<string | null>(null);
  return (
    <div className="mt-3 flex items-center justify-center gap-2">
      {REACTIONS.map((e) => (
        <motion.button
          key={e}
          whileTap={{ scale: 1.4 }}
          onClick={async () => {
            const r = await emitAck("player:react", { emoji: e });
            if (!r.ok) {
              setCool(r.error ? te(r.error) : null);
              setTimeout(() => setCool(null), 2500);
            }
          }}
          className="grid size-11 place-items-center rounded-full bg-white/[0.07] text-xl ring-1 ring-white/10"
          aria-label={t("Reageer met {e}", { e })}
        >
          {e}
        </motion.button>
      ))}
      {cool && <span className="absolute -translate-y-12 rounded-lg bg-plum px-3 py-1 text-xs">{cool}</span>}
    </div>
  );
}
