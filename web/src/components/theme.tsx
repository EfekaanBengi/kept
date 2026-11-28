"use client";

import { useSyncExternalStore } from "react";
import { t } from "@/lib/i18n";

export type ThemeChoice = "system" | "light" | "dark";
const KEY = "kept_theme";

/**
 * Runs in <head> before the page paints: resolves the saved choice (or the
 * device setting) to data-theme on <html>, so there is no light flash.
 */
export const THEME_SCRIPT = `(function(){try{var k="${KEY}",m=window.matchMedia("(prefers-color-scheme: dark)");
function apply(){var c=localStorage.getItem(k)||"system";var d=c==="dark"||(c==="system"&&m.matches);
document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}
apply();m.addEventListener("change",apply);window.__keptTheme=apply;}catch(e){}})();`;

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = (): ThemeChoice => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
};

function setTheme(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {}
  (window as unknown as { __keptTheme?: () => void }).__keptTheme?.();
  listeners.forEach((l) => l());
}

export const useTheme = () => useSyncExternalStore(subscribe, read, (): ThemeChoice => "system");

const OPTIONS: { value: ThemeChoice; label: string; icon: string }[] = [
  { value: "system", label: "System", icon: "M4 5h16v11H4zM8 20h8M12 16v4" },
  { value: "light", label: "Light", icon: "M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" },
  { value: "dark", label: "Dark", icon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5Z" },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** System / Light / Dark segmented control. */
export function ThemeSwitch() {
  const theme = useTheme();
  return (
    <div role="radiogroup" aria-label={t("Theme")} className="inline-flex rounded-xl border border-line bg-bg p-1">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={theme === o.value}
          onClick={() => setTheme(o.value)}
          className={`flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ${
            theme === o.value ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
          }`}
        >
          <Icon d={o.icon} />
          {t(o.label)}
        </button>
      ))}
    </div>
  );
}

/** Compact header button that cycles system → light → dark. Desktop only; phones use Profile. */
export function ThemeToggle() {
  const theme = useTheme();
  const i = OPTIONS.findIndex((o) => o.value === theme);
  const next = OPTIONS[(i + 1) % OPTIONS.length];
  return (
    <button
      type="button"
      onClick={() => setTheme(next.value)}
      aria-label={`${t("Theme")}: ${t(OPTIONS[i].label)}`}
      title={`${t("Theme")}: ${t(OPTIONS[i].label)}`}
      className="hidden min-h-9 items-center rounded-lg border border-line px-2 text-muted hover:text-fg md:flex"
    >
      <Icon d={OPTIONS[i].icon} />
    </button>
  );
}
