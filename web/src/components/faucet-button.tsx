"use client";

import { useState } from "react";
import { postJson } from "@/lib/use-api";

/** Demo only: tops the signed-in wallet up with test USDC and a little devnet SOL. */
export function FaucetButton({ onDone }: { onDone?: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setState("busy");
    setMessage(null);
    try {
      const r = await postJson<{ tokens: boolean; sol: boolean }>("/api/faucet", {});
      setMessage([r.tokens && "Test USDC", r.sol && "biraz devnet SOL"].filter(Boolean).join(" ve ") + " gönderildi");
      setState("done");
      onDone?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Gönderilemedi");
      setState("idle");
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" onClick={run} disabled={state === "busy"}
        className="min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent disabled:opacity-60">
        {state === "busy" ? "Gönderiliyor…" : "Test USDC al"}
      </button>
      {message && <p className="text-sm text-muted">{message}</p>}
    </div>
  );
}
