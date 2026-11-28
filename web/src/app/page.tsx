"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GroupCard } from "@/components/group-card";
import { phase } from "@/lib/format";
import type { GroupView } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";

/** Accepts a full invite link or just the group address. */
function inviteTarget(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/(?:join|g)\/([1-9A-HJ-NP-Za-km-z]{32,44})$/);
    return match ? `/join/${match[1]}${url.search}` : null;
  } catch {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value) ? `/join/${value}` : null;
  }
}

export default function ExplorePage() {
  const { data, error, loading } = useApi<{ groups: GroupView[] }>("/api/groups?public=true");
  const router = useRouter();
  const [invite, setInvite] = useState("");
  const [inviteError, setInviteError] = useState(false);
  const now = useNow();
  // Groups you can still join come first; finished ones stay off Explore.
  const groups = (data?.groups ?? [])
    .filter((g) => ["upcoming", "active"].includes(phase(g, now)))
    .sort((a, b) => Number(phase(a, now) !== "upcoming") - Number(phase(b, now) !== "upcoming") || a.startTs - b.startTs);

  function openInvite(event: FormEvent) {
    event.preventDefault();
    const target = inviteTarget(invite);
    setInviteError(!target);
    if (target) router.push(target);
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold">Keşfet</h1>
        <p className="text-muted">
          Herkes aynı giriş ücretini yatırır, her gün kanıt fotoğrafı atar. Sözünü tutanlar potu paylaşır.
        </p>
      </div>

      <form onSubmit={openInvite} className="card flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="invite" className="text-sm font-medium sm:w-36 sm:shrink-0">
          Davet linkim var
        </label>
        <input
          id="invite"
          className="input"
          value={invite}
          onChange={(e) => setInvite(e.target.value)}
          placeholder="Linki yapıştır"
          autoComplete="off"
        />
        <button type="submit" className="btn-primary sm:shrink-0">
          Aç
        </button>
        {inviteError && <p role="alert" className="text-sm text-danger">Bu bir davet linkine benzemiyor</p>}
      </form>

      {loading && <p className="text-muted">Gruplar yükleniyor…</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      {data && groups.length === 0 && (
        <div className="card text-muted">Şu an katılınabilecek açık grup yok. İlkini sen oluştur!</div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((g) => <GroupCard key={g.address} group={g} />)}
      </div>
    </section>
  );
}
