"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import bs58 from "bs58";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { decryptResponse, saveConnection, takePending } from "@/lib/phantom-deeplink";
import { t } from "@/lib/i18n";
import { postJson } from "@/lib/use-api";
import { saveInvite } from "@/lib/use-program";

/** Phantom deeplink callback: finishes the action that sent the user to Phantom. */
export default function PhantomCallbackPage() {
  const { id } = useParams<{ id: string }>();
  const { connection } = useConnection();
  const [status, setStatus] = useState(() => t("Processing Phantom's response…"));
  const [error, setError] = useState<string | null>(null);
  const [back, setBack] = useState("/");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    let kind = "unknown";
    // Server-side log of the outcome; no secrets (no data, nonce or signature).
    const log = (stage: string, detail: string) =>
      void fetch("/api/client-log", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stage, detail }),
        keepalive: true,
      }).catch(() => undefined);

    async function finish() {
      const params = new URLSearchParams(window.location.search);
      const pending = takePending(id);
      kind = pending?.kind ?? "none";
      log("callback", `${kind} keys=${[...params.keys()].join(",")}`);
      // Phantom sometimes opens the callback twice; the second one has nothing left to do.
      if (!pending) return "/";
      setBack(pending.returnPath);
      const code = params.get("errorCode");
      if (code) {
        const message = params.get("errorMessage") ?? "Phantom hata verdi";
        if (code === "4001") throw new Error("Phantom'da iptal edildi");
        // Seen on a real iPhone: a devnet session while Phantom was not in Testnet Mode.
        if (code === "-32603") {
          throw new Error(
            t("Phantom couldn't sign. In Phantom, go to Settings → Developer Settings → Testnet Mode, pick Solana Devnet, then disconnect and reconnect from the wallet menu here.")
          );
        }
        throw new Error(`${message} (${code})`);
      }
      const nonce = params.get("nonce");
      const data = params.get("data");
      if (!nonce || !data) throw new Error(t("Phantom's response is incomplete"));

      if (pending.kind === "connect") {
        const key = params.get("phantom_encryption_public_key");
        if (!key) throw new Error(t("Phantom's response is incomplete"));
        saveConnection(key, data, nonce);
        // Let the wallet adapter reconnect to this wallet on the next page.
        localStorage.setItem("walletName", JSON.stringify("Phantom"));
        return pending.returnPath;
      }
      if (pending.kind === "signIn") {
        const { signature } = decryptResponse<{ signature: string }>(data, nonce);
        setStatus(t("Signing in…"));
        await postJson("/api/auth/verify", { wallet: pending.wallet, nonce: pending.nonce, signature });
        return pending.returnPath;
      }
      const { transaction } = decryptResponse<{ transaction: string }>(data, nonce);
      setStatus(t("Sending: {label}…", { label: t(pending.label) }));
      const tx = Transaction.from(bs58.decode(transaction));
      const signature = await connection.sendRawTransaction(tx.serialize());
      setStatus("Onay bekleniyor…");
      const latest = await connection.getLatestBlockhash("confirmed");
      const result = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
      if (result.value.err) throw new Error(t("The transaction failed on-chain"));
      if (pending.invite) saveInvite(pending.invite.group, pending.invite.code);
      if (pending.confirmCheckin) await postJson("/api/checkin/confirm", pending.confirmCheckin).catch(() => undefined);
      if (pending.flagReason) await postJson("/api/flags/reason", pending.flagReason).catch(() => undefined);
      return pending.returnPath;
    }

    finish()
      .then((path) => {
        log("ok", kind);
        window.location.replace(path);
      })
      .catch((e: unknown) => {
        const text = e instanceof Error ? e.message : String(e);
        log("error", `${kind} ${text}`);
        setError(/blockhash/i.test(text) ? t("The transaction expired, try again") : text);
      });
  }, [id, connection]);

  return (
    <section className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-xl font-bold">Phantom</h1>
      {error ? (
        <div className="card flex flex-col gap-3">
          <p role="alert" className="text-danger">{error}</p>
          <Link href={back} className="btn-primary self-start">{t("Go back")}</Link>
        </div>
      ) : (
        <p className="text-muted">{status}</p>
      )}
    </section>
  );
}
