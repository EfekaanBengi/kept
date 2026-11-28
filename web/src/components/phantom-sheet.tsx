"use client";

import { useEffect, useState } from "react";
import { cancelPhantomOpen, hasPending, OPEN_EVENT } from "@/lib/phantom-deeplink";

/**
 * iPhone only: after a signature request is prepared, the user taps this link
 * to open Phantom. A tapped link is what iOS needs to open the app instead of
 * loading the page in Safari.
 */
export function PhantomSheet() {
  const [open, setOpen] = useState<{ url: string; label: string } | null>(null);

  useEffect(() => {
    const onOpen = (e: Event) => setOpen((e as CustomEvent<{ url: string; label: string }>).detail);
    // Phantom may return to a new tab. When the user comes back to this one and
    // the request was finished there, reload so this tab shows the result.
    let wentAway = false;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") wentAway = true;
      else if (wentAway && !hasPending()) window.location.reload();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (!open) return null;

  function cancel() {
    setOpen(null);
    cancelPhantomOpen();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="phantom-sheet-title">
      <div className="card flex w-full max-w-sm flex-col gap-3" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
        <h2 id="phantom-sheet-title" className="text-lg font-semibold">{open.label}</h2>
        <p className="text-sm text-muted">Phantom açılacak. Orada onayla, sonra otomatik olarak buraya dönersin.</p>
        <p className="text-xs text-muted">Kept devnet&apos;te çalışır: Phantom&apos;da Testnet Mode açık ve Solana Devnet seçili olmalı.</p>
        <a href={open.url} className="btn-primary" onClick={() => setOpen(null)}>
          Phantom&apos;da onayla
        </a>
        <button type="button" onClick={cancel} className="min-h-11 text-sm text-muted">
          Vazgeç
        </button>
      </div>
    </div>
  );
}
