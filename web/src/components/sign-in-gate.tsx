"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import type { ReactNode } from "react";
import { useAuth } from "./auth";
import { t } from "@/lib/i18n";

/** Renders children only for signed-in users; otherwise shows the next sign-in step. */
export function SignInGate({ children, reason }: { children: ReactNode; reason: string }) {
  const { connected } = useWallet();
  const { status, busy, error, signIn } = useAuth();

  if (status === "loading") return <p className="text-muted">{t("Loading…")}</p>;
  if (status === "signedIn") return <>{children}</>;

  return (
    <div className="card flex flex-col items-start gap-4">
      <p>{reason}</p>
      {connected ? (
        <button type="button" onClick={signIn} disabled={busy} className="btn-primary">
          {busy ? t("Waiting for signature…") : t("Sign in")}
        </button>
      ) : (
        <WalletMultiButton>{t("Connect wallet")}</WalletMultiButton>
      )}
      <p className="text-sm text-muted">{t("To sign in, you sign a message with your wallet. No fee.")}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
