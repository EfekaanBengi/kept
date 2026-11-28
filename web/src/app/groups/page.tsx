"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth";
import { GroupCard } from "@/components/group-card";
import { SignInGate } from "@/components/sign-in-gate";
import { phase, type Phase } from "@/lib/format";
import type { GroupView } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";

const SECTIONS: { title: string; phases: Phase[] }[] = [
  { title: "Devam ediyor", phases: ["active", "reviewing"] },
  { title: "Başlamadı", phases: ["upcoming"] },
  { title: "Bitti", phases: ["claimable"] },
];

function MyGroups() {
  const { data, error, loading } = useApi<{ groups: GroupView[]; joined: string[] }>("/api/groups?mine=true");
  const now = useNow();
  if (loading) return <p className="text-muted">Yükleniyor…</p>;
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!data?.groups.length) {
    return (
      <div className="card flex flex-col items-start gap-3">
        <p className="text-muted">Henüz bir grubun yok.</p>
        <Link href="/" className="btn-primary">Gruplara göz at</Link>
      </div>
    );
  }
  const joined = new Set(data.joined);
  return (
    <>
      {SECTIONS.map(({ title, phases }) => {
        const list = data.groups.filter((g) => phases.includes(phase(g, now)));
        if (!list.length) return null;
        return (
          <div key={title} className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((g) => (
                <div key={g.address} className="flex flex-col gap-1">
                  <GroupCard group={g} />
                  {!joined.has(g.address) && <p className="px-1 text-xs text-muted">Oluşturdun, üye değilsin</p>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

export default function MyGroupsPage() {
  const { status } = useAuth();
  return (
    <section className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">Gruplarım</h1>
      <SignInGate reason="Gruplarını görmek için giriş yap.">{status === "signedIn" && <MyGroups />}</SignInGate>
    </section>
  );
}
