"use client";

import { useCallback, useEffect, useState } from "react";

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
          setError(body?.error ?? "Bir şeyler ters gitti");
        }
      })
      .catch(() => live && setError("Bağlantı hatası"))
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
  if (!res.ok) throw new Error(data?.error ?? "Bir şeyler ters gitti");
  return data as T;
}

/** Turns wallet and program errors into short Turkish messages. */
export function txError(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  if (/reject|declin|cancel/i.test(text)) return "İşlem iptal edildi";
  if (/insufficient lamports|0x1\b|debit an account/i.test(text)) return "Yetersiz SOL veya USDC bakiyesi";
  const known: Record<string, string> = {
    GroupAlreadyStarted: "Grup başladı, artık katılınamaz",
    GroupFull: "Grup dolu",
    InvalidInviteCode: "Davet kodu yanlış",
    ModeratorCannotJoin: "Moderatör cüzdanı gruplara katılamaz",
    InvalidParams: "Grup ayarları geçersiz",
  };
  for (const [code, message] of Object.entries(known)) if (text.includes(code)) return message;
  if (/already in use/i.test(text)) return "Bu gruba zaten katıldın";
  return "İşlem başarısız oldu";
}
