import { Logo, StageBackground } from "@/components/stage";
import { CodeEntry } from "@/components/CodeEntry";

export const metadata = { title: "Meespelen" };

export default function JoinPage() {
  return (
    <main className="relative min-h-[100dvh] bg-ink text-white">
      <StageBackground beams={false} />
      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-10 px-5 py-10">
        <Logo size="lg" />
        <div className="w-full rounded-[28px] bg-[#13163d]/85 p-6 ring-1 ring-white/10">
          <h1 className="font-display mb-4 text-2xl font-bold">Doe mee met de quiz</h1>
          <CodeEntry autoFocus />
        </div>
      </div>
    </main>
  );
}
