"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GroupCard } from "@/components/group-card";
import { phase } from "@/lib/format";
import type { GroupView } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";
import { t } from "@/lib/i18n";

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
  const [query, setQuery] = useState("");
  const now = useNow();
  // Groups you can still join come first; finished ones stay off Explore.
  const groups = (data?.groups ?? [])
    .filter((g) => ["upcoming", "active"].includes(phase(g, now)))
    .filter((g) => !query.trim() || `${g.title} ${g.task}`.toLowerCase().includes(query.trim().toLowerCase()))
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
        <h1 className="text-2xl font-bold">{t("Explore")}</h1>
        <p className="text-muted">
          {t("Everyone pays the same entry and posts a proof photo every day. Those who keep their word split the pot.")}
        </p>
      </div>

      <form onSubmit={openInvite} className="card flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="invite" className="text-sm font-medium sm:w-36 sm:shrink-0">
          {t("I have an invite link")}
        </label>
        <input
          id="invite"
          className="input"
          value={invite}
          onChange={(e) => setInvite(e.target.value)}
          placeholder={t("Paste the link")}
          autoComplete="off"
        />
        <button type="submit" className="btn-primary sm:shrink-0">
          {t("Open")}
        </button>
        {inviteError && <p role="alert" className="text-sm text-danger">{t("That doesn't look like an invite link")}</p>}
      </form>

      <div className="relative">
        <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted"
          fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Zm10.5 3-5.2-5.2" />
        </svg>
        <input
          type="search"
          className="input pl-10"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search groups (e.g. running, reading)")}
          aria-label={t("Search groups")}
        />
      </div>

      {loading && <p className="text-muted">{t("Loading groups…")}</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      {data && groups.length === 0 && query.trim() && (
        <div className="card text-muted">{t("No groups match “{q}”.", { q: query.trim() })}</div>
      )}
      {data && groups.length === 0 && !query.trim() && (
        <div className="card text-muted">{t("No open groups to join right now. Create the first one!")}</div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((g) => <GroupCard key={g.address} group={g} />)}
      </div>
    </section>
  );
}
