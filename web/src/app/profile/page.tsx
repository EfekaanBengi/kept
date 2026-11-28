"use client";

import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import Link from "next/link";
import { useAuth } from "@/components/auth";
import { FaucetButton } from "@/components/faucet-button";
import { SignInGate } from "@/components/sign-in-gate";
import { usdc } from "@/lib/format";
import { DEMO_MODE, MODERATOR } from "@/lib/use-program";
import { useBalances } from "@/lib/use-token-balance";

export default function ProfilePage() {
  const { me, signOut } = useAuth();
  const { balances, reload } = useBalances();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Profil</h1>
      <SignInGate reason="Profilini görmek için giriş yap.">
        {me && (
          <div className="card flex flex-col gap-4">
            <div>
              <p className="text-sm text-muted">Takma ad</p>
              <p className="text-lg font-semibold">{me.nickname ?? "—"}</p>
              {me.wallet === MODERATOR && (
                <p className="text-sm text-accent">
                  Moderatör cüzdanı (gruplara katılamaz) · <Link href="/review" className="underline">İnceleme sayfası</Link>
                </p>
              )}
            </div>
            <div>
              <p className="text-sm text-muted">Cüzdan</p>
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
                  {balances ? (balances.sol / LAMPORTS_PER_SOL).toLocaleString("tr-TR", { maximumFractionDigits: 3 }) : "—"}
                </dd>
              </div>
            </dl>
            {DEMO_MODE && <FaucetButton onDone={reload} />}
            <button type="button" onClick={signOut} className="btn-primary self-start">
              Çıkış yap
            </button>
          </div>
        )}
      </SignInGate>
    </section>
  );
}
