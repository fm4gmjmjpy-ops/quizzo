"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Logo, StageBackground } from "@/components/stage";
import { Button, Field, Input } from "@/components/ui";
import { api } from "@/lib/api";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [reg, setReg] = useState<{ open: boolean; needsCode: boolean } | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", code: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ host: unknown }>("/api/auth/me").then((r) => r.host && router.replace(params.get("next") || "/host")).catch(() => {});
    api<{ open: boolean; needsCode: boolean }>("/api/auth/register")
      .then((r) => {
        setReg(r);
        if (r.open && !r.needsCode) setMode("register");
      })
      .catch(() => {});
  }, [router, params]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") await api("/api/auth/login", { method: "POST", json: { email: form.email, password: form.password } });
      else await api("/api/auth/register", { method: "POST", json: form });
      const next = params.get("next");
      router.replace(next && next.startsWith("/host") ? next : "/host");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <main className="relative grid min-h-[100dvh] place-items-center overflow-hidden bg-ink px-4 py-10 text-white" data-theme="dark">
      <StageBackground intensity={0.7} beams={false} />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo size="lg" />
        </div>
        <form onSubmit={submit} className="rounded-[28px] bg-[#1B1B1B]/90 p-6 ring-1 ring-white/10 backdrop-blur-md sm:p-8">
          <h1 className="font-display text-2xl font-bold">{mode === "login" ? "Inloggen als quizmaster" : "Quizmasteraccount maken"}</h1>
          <p className="mb-6 mt-1 text-sm text-white/60">
            {mode === "login" ? "Beheer je quizzen en start een live spel." : reg?.needsCode ? "Je hebt een registratiecode nodig van de beheerder." : "Het eerste account op deze server. Je krijgt meteen een voorbeeldquiz."}
          </p>
          <div className="space-y-4">
            {mode === "register" && (
              <Field label="Je naam">
                <Input required autoComplete="name" value={form.name} onChange={set("name")} />
              </Field>
            )}
            <Field label="E-mailadres">
              <Input required type="email" autoComplete="email" value={form.email} onChange={set("email")} />
            </Field>
            <Field label="Wachtwoord" hint={mode === "register" ? "Minimaal 8 tekens." : undefined}>
              <Input required type="password" minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={set("password")} />
            </Field>
            {mode === "register" && reg?.needsCode && (
              <Field label="Registratiecode">
                <Input required value={form.code} onChange={set("code")} />
              </Field>
            )}
          </div>
          {error && <p className="mt-4 rounded-xl bg-bad/15 px-3 py-2 text-sm font-medium text-[#ffc7d3]" role="alert">{error}</p>}
          <Button type="submit" variant="primary" size="lg" className="mt-6 w-full" loading={busy}>
            {mode === "login" ? "Inloggen" : "Account maken"}
          </Button>
          {reg?.open && (
            <button type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }} className="mt-4 w-full text-center text-sm text-white/60 hover:text-white">
              {mode === "login" ? "Nog geen account? Account maken" : "Heb je al een account? Inloggen"}
            </button>
          )}
        </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
