"use client";
import { createContext, useCallback, useContext, useEffect, type ReactNode } from "react";
import { translate, translateMessage, type Lang } from "@/shared/i18n";
import type { Edition } from "@/shared/quips";

const Ctx = createContext<{ lang: Lang; edition: Edition }>({ lang: "nl", edition: "psmr" });

export function I18nProvider({ lang, edition, scoped, children }: { lang?: Lang; edition?: Edition; scoped?: boolean; children: ReactNode }) {
  useEffect(() => {
    if (scoped) return; // regiepaneel: geen editie-thema op de hele pagina
    const el = document.documentElement;
    const prev = { lang: el.lang, edition: el.dataset.edition };
    el.lang = lang ?? "nl";
    if (edition === "bologna") el.dataset.edition = "bologna";
    else delete el.dataset.edition;
    return () => {
      el.lang = prev.lang;
      if (prev.edition) el.dataset.edition = prev.edition;
      else delete el.dataset.edition;
    };
  }, [lang, edition, scoped]);
  return <Ctx.Provider value={{ lang: lang ?? "nl", edition: edition ?? "psmr" }}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx).lang;
}
export function useEdition() {
  return useContext(Ctx).edition;
}

/** t("Nederlandse tekst", {vars}) → vertaalde tekst in de taal van de quiz */
export function useT() {
  const { lang } = useContext(Ctx);
  return useCallback((s: string, vars?: Record<string, string | number>) => translate(lang, s, vars), [lang]);
}

/** vertaalt (server)meldingen, ook met namen en getallen erin */
export function useTE() {
  const { lang } = useContext(Ctx);
  return useCallback((s: string | null | undefined) => (s ? translateMessage(lang, s) : (s ?? "")), [lang]);
}
