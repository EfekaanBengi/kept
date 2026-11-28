"use client";

import { Fragment, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { LOCALE_COOKIE, parseLocale, setCurrentLocale, t, type Locale } from "@/lib/i18n";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const readCookie = (): Locale => parseLocale(document.cookie.match(/(?:^|; )kept_lang=(\w+)/)?.[1]);

export function setLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  listeners.forEach((l) => l());
}

/** English on the server and during hydration; then the visitor's saved choice. */
export const useLocale = () => useSyncExternalStore(subscribe, readCookie, (): Locale => "en");

/**
 * Sets the UI language before the app renders. The key remounts the tree on a
 * switch, so every `t()` call (including memoised ones) renders again.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  if (typeof window !== "undefined") setCurrentLocale(locale);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <Fragment key={locale}>{children}</Fragment>;
}

export function LanguageSwitch() {
  const locale = useLocale();
  const next: Locale = locale === "en" ? "tr" : "en";
  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      aria-label={`${t("Language")}: ${next === "tr" ? "Türkçe" : "English"}`}
      className="min-h-9 rounded-lg border border-line px-2 text-xs font-semibold text-muted hover:text-fg"
    >
      {next.toUpperCase()}
    </button>
  );
}
