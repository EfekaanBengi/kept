import { currentLocale, intlLocale, t } from "./i18n";
import type { GroupView } from "./types";

/** Entries and payouts are native SOL; amounts are lamports. */
export const LAMPORTS = 1_000_000_000;

export const sol = (lamports: number) =>
  `${(lamports / LAMPORTS).toLocaleString(intlLocale(currentLocale()), { maximumFractionDigits: 4 })} SOL`;

export const dateTime = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toLocaleString(intlLocale(currentLocale()), { dateStyle: "medium", timeStyle: "short" });

const count = (n: number, one: string, many: string) => t(n === 1 ? one : many, { n });

export function duration(seconds: number): string {
  if (seconds % 86400 === 0) return count(seconds / 86400, "{n} day", "{n} days");
  if (seconds % 3600 === 0) return count(seconds / 3600, "{n} hour", "{n} hours");
  if (seconds % 60 === 0) return count(seconds / 60, "{n} minute", "{n} minutes");
  return count(seconds, "{n} second", "{n} seconds");
}

export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return t("{d}d {h}h", { d, h });
  if (h) return t("{h}h {m}m", { h, m });
  if (m) return t("{m}m {s}s", { m, s: s % 60 });
  return t("{s}s", { s });
}

export type Phase = "upcoming" | "active" | "reviewing" | "claimable";

/** Mirrors the program: claims open two day lengths after the end (flag + moderator windows). */
export function phase(g: GroupView, now: number): Phase {
  const end = g.startTs + g.totalDays * g.dayLength;
  if (now < g.startTs) return "upcoming";
  if (now < end) return "active";
  if (now < end + 2 * g.dayLength) return "reviewing";
  return "claimable";
}

export const PHASE_LABEL: Record<Phase, string> = {
  upcoming: "Not started",
  active: "In progress",
  reviewing: "Review period",
  claimable: "Finished",
};

export const currentDay = (g: GroupView, now: number) => Math.floor((now - g.startTs) / g.dayLength);
