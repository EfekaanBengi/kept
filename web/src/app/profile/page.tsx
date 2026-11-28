"use client";

import { useAuth } from "@/components/auth";
import { SignInGate } from "@/components/sign-in-gate";

export default function ProfilePage() {
  const { me, signOut } = useAuth();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Profil</h1>
      <SignInGate reason="Profilini görmek için giriş yap.">
        {me && (
          <div className="card flex flex-col gap-4">
            <div>
              <p className="text-sm text-muted">Takma ad</p>
              <p className="text-lg font-semibold">{me.nickname ?? "—"}</p>
            </div>
            <div>
              <p className="text-sm text-muted">Cüzdan</p>
              <p className="font-mono text-sm break-all">{me.wallet}</p>
            </div>
            <button type="button" onClick={signOut} className="btn-primary self-start">
              Çıkış yap
            </button>
          </div>
        )}
      </SignInGate>
    </section>
  );
}
