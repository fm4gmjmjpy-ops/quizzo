import Link from "next/link";
import { Mic } from "lucide-react";
import { Logo, StageBackground } from "@/components/stage";
import { CodeEntry } from "@/components/CodeEntry";
import { brand } from "@/config/brand";

export default function Home() {
  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-ink text-white">
      <StageBackground />
      <div className="relative mx-auto flex min-h-[100dvh] max-w-6xl flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),24px)] sm:px-8">
        <header className="flex items-center justify-between py-2">
          <Logo size="sm" />
          <Link href="/host" className="rounded-full px-4 py-2 text-sm font-semibold text-white/75 ring-1 ring-white/15 transition-colors hover:bg-white/10 hover:text-white">
            Inloggen quizmaster
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
          <section>
            <h1 className="sr-only">{brand.name}</h1>
            <Logo size="hero" className="drop-shadow-[0_20px_60px_rgba(120,71,255,.45)]" />
            <p className="mt-6 max-w-xl text-pretty text-xl leading-relaxed text-white/75 sm:text-2xl">
              {brand.tagline}. Scan de code, kies je teamnaam en speel mee op je eigen telefoon.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <div className="rounded-[28px] bg-[#13163d]/80 p-6 ring-1 ring-white/10 backdrop-blur-md sm:p-7">
              <h2 className="font-display text-2xl font-bold">Meespelen</h2>
              <p className="mb-5 mt-1 text-white/60">Geen app of account nodig.</p>
              <CodeEntry />
            </div>
            <Link
              href="/host"
              className="group flex items-center gap-4 rounded-[28px] bg-gradient-to-br from-volt to-[#5a2ee6] p-6 shadow-[0_20px_60px_-25px_#7847FF] ring-1 ring-white/15 transition-transform active:scale-[0.99] sm:p-7"
            >
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15">
                <Mic className="size-7" />
              </span>
              <span className="min-w-0">
                <span className="font-display block text-2xl font-bold">Quiz organiseren</span>
                <span className="block text-white/75">Maak vragen, start een spel en presenteer op het grote scherm.</span>
              </span>
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}
