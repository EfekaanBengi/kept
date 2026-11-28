"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth";
import { GroupCard } from "@/components/group-card";
import { SignInGate } from "@/components/sign-in-gate";
import { phase, type Phase } from "@/lib/format";
import type { GroupView } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";
import { t } from "@/lib/i18n";

const SECTIONS: { title: string; phases: Phase[] }[] = [
  { title: "In progress", phases: ["active", "reviewing"] },
  { title: "Not started", phases: ["upcoming"] },
  { title: "Finished", phases: ["claimable"] },
];

function MyGroups() {
  const { data, error, loading } = useApi<{ groups: GroupView[]; joined: string[] }>("/api/groups?mine=true");
  const now = useNow();
  if (loading) return <p className="text-muted">{t("Loading…")}</p>;
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!data?.groups.length) {
    return (
      <div className="card flex flex-col items-start gap-3">
        <p className="text-muted">{t("You don't have any groups yet.")}</p>
        <Link href="/" className="btn-primary">{t("Browse groups")}</Link>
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
            <h2 className="text-lg font-semibold">{t(title)}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((g) => (
                <div key={g.address} className="flex flex-col gap-1">
                  <GroupCard group={g} />
                  {!joined.has(g.address) && <p className="px-1 text-xs text-muted">{t("You created it but aren't a member")}</p>}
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
      <h1 className="text-2xl font-bold">{t("My groups")}</h1>
      <SignInGate reason={t("Sign in to see your groups.")}>{status === "signedIn" && <MyGroups />}</SignInGate>
    </section>
  );
}
