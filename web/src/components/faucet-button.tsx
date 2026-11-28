"use client";

import { useState } from "react";
import { postJson } from "@/lib/use-api";
import { t } from "@/lib/i18n";

/** Demo only: tops the signed-in wallet up with test USDC and a little devnet SOL. */
export function FaucetButton({ onDone }: { onDone?: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setState("busy");
    setMessage(null);
    try {
      const r = await postJson<{ tokens: boolean; sol: boolean }>("/api/faucet", {});
      setMessage(t(r.tokens && r.sol ? "Sent test USDC and a little devnet SOL" : r.tokens ? "Sent test USDC" : "Sent a little devnet SOL"));
      setState("done");
      onDone?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t("Could not send"));
      setState("idle");
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" onClick={run} disabled={state === "busy"}
        className="min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent disabled:opacity-60">
        {state === "busy" ? t("Sending…") : t("Get test USDC")}
      </button>
      {message && <p className="text-sm text-muted">{message}</p>}
    </div>
  );
}
