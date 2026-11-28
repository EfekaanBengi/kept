"use client";

import { useCallback, useEffect, useState } from "react";
import { t } from "./i18n";

/** Fetches JSON from an API route; `reload` refetches. A null url skips the request. */
export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(url !== null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!live) return;
        if (res.ok) {
          setData(body as T);
          setError(null);
        } else {
          setError(body?.error ?? t("Something went wrong"));
        }
      })
      .catch(() => live && setError(t("Connection error")))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload };
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? t("Something went wrong"));
  return data as T;
}

/** Turns wallet and program errors into short messages in the UI language. */
export function txError(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  if (/reject|declin|cancel/i.test(text)) return t("Transaction cancelled");
  if (/insufficient lamports|0x1\b|debit an account/i.test(text)) return t("Not enough SOL or USDC");
  const known: Record<string, string> = {
    GroupAlreadyStarted: "The group has started; joining is closed",
    GroupFull: "The group is full",
    InvalidInviteCode: "Wrong invite code",
    ModeratorCannotJoin: "The moderator wallet can't join groups",
    InvalidParams: "Invalid group settings",
  };
  for (const [code, message] of Object.entries(known)) if (text.includes(code)) return t(message);
  if (/already in use/i.test(text)) return t("You already joined this group");
  return t("Transaction failed");
}
