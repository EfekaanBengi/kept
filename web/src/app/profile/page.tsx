"use client";

import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import Link from "next/link";
import { useAuth } from "@/components/auth";
import { FaucetButton } from "@/components/faucet-button";
import { SignInGate } from "@/components/sign-in-gate";
import { LanguageSwitch } from "@/components/locale";
import { ThemeSwitch } from "@/components/theme";
import { usdc } from "@/lib/format";
import { currentLocale, intlLocale, t } from "@/lib/i18n";
import { DEMO_MODE, MODERATOR } from "@/lib/use-program";
import { useBalances } from "@/lib/use-token-balance";

export default function ProfilePage() {
  const { me, signOut } = useAuth();
  const { balances, reload } = useBalances();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("Profile")}</h1>
      <div className="card flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">{t("Theme")}</span>
          <ThemeSwitch />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">{t("Language")}</span>
          <LanguageSwitch />
        </div>
      </div>
      <SignInGate reason={t("Sign in to see your profile.")}>
        {me && (
          <div className="card flex flex-col gap-4">
            <div>
              <p className="text-sm text-muted">{t("Nickname")}</p>
              <p className="text-lg font-semibold">{me.nickname ?? "—"}</p>
              {me.wallet === MODERATOR && (
                <p className="text-sm text-accent">
                  {t("Moderator wallet (can't join groups)")} · <Link href="/review" className="underline">{t("Review page")}</Link>
                </p>
              )}
            </div>
            <div>
              <p className="text-sm text-muted">{t("Wallet")}</p>
              <p className="font-mono text-sm break-all">{me.wallet}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-sm text-muted">Test USDC</dt>
                <dd className="text-lg font-semibold">{balances ? usdc(balances.usdc) : "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Devnet SOL</dt>
                <dd className="text-lg font-semibold">
                  {balances ? (balances.sol / LAMPORTS_PER_SOL).toLocaleString(intlLocale(currentLocale()), { maximumFractionDigits: 3 }) : "—"}
                </dd>
              </div>
            </dl>
            {DEMO_MODE && <FaucetButton onDone={reload} />}
            <button type="button" onClick={signOut} className="btn-primary self-start">
              {t("Sign out")}
            </button>
          </div>
        )}
      </SignInGate>
    </section>
  );
}
