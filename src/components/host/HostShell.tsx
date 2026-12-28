"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LogOut, Moon, Sun } from "lucide-react";
import { Logo } from "@/components/stage";
import { Button, cn } from "@/components/ui";
import { api } from "@/lib/api";

export function useTheme() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as "dark" | "light") ?? "dark");
  }, []);
  const toggle = () => {
    const t = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("qz-theme", t);
    } catch {}
    setTheme(t);
  };
  return { theme, toggle };
}

export function useServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
}

export function HostShell({ children, title, actions, back, wide }: { children: ReactNode; title?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; wide?: boolean }) {
  const { theme, toggle } = useTheme();
  const router = useRouter();
  useServiceWorker();
  return (
    <div className="min-h-[100dvh] bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className={cn("mx-auto flex h-14 items-center gap-3 px-4 sm:px-6", wide ? "max-w-[1600px]" : "max-w-6xl")}>
          <Link href="/host" className="shrink-0" aria-label="Naar het overzicht">
            <Logo size="sm" />
          </Link>
          {back && (
            <Link href={back.href} className="hidden truncate text-sm text-muted hover:text-fg sm:block">
              / {back.label}
            </Link>
          )}
          <div className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</div>
          <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            {actions}
            <Button variant="ghost" size="sm" onClick={toggle} aria-label={theme === "dark" ? "Licht thema" : "Donker thema"} title="Thema wisselen">
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              title="Uitloggen"
              aria-label="Uitloggen"
              onClick={async () => {
                await api("/api/auth/logout", { method: "POST" }).catch(() => {});
                router.push("/host/login");
              }}
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className={cn("mx-auto px-4 py-6 sm:px-6", wide ? "max-w-[1600px]" : "max-w-6xl")}>{children}</main>
    </div>
  );
}
