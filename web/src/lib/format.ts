import type { GroupView } from "./types";

export const TOKEN_DECIMALS = 6;
const UNIT = 10 ** TOKEN_DECIMALS;

export const usdc = (base: number) =>
  `${(base / UNIT).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} USDC`;

export const dateTime = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });

export function duration(seconds: number): string {
  if (seconds % 86400 === 0) return `${seconds / 86400} gün`;
  if (seconds % 3600 === 0) return `${seconds / 3600} saat`;
  if (seconds % 60 === 0) return `${seconds / 60} dakika`;
  return `${seconds} saniye`;
}

export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d} gün ${h} sa`;
  if (h) return `${h} sa ${m} dk`;
  if (m) return `${m} dk ${s % 60} sn`;
  return `${s} sn`;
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
  upcoming: "Başlamadı",
  active: "Devam ediyor",
  reviewing: "İtiraz süresi",
  claimable: "Bitti",
};

export const currentDay = (g: GroupView, now: number) => Math.floor((now - g.startTs) / g.dayLength);
