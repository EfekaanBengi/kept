"use client";

import Link from "next/link";
import { countdown, phase, PHASE_LABEL, sol } from "@/lib/format";
import type { GroupView } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { t } from "@/lib/i18n";

export function GroupCard({ group }: { group: GroupView }) {
  const now = useNow();
  const p = phase(group, now);
  const full = group.memberCount >= group.maxMembers;
  const spots = group.maxMembers - group.memberCount;
  return (
    <Link href={`/g/${group.address}`} className="card flex flex-col gap-3 transition hover:border-accent">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{group.title}</h2>
          <p className="line-clamp-2 text-sm text-muted">{group.task}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
            p === "upcoming" && full ? "bg-line text-muted" : "bg-accent-soft text-accent"
          }`}
        >
          {group.requiredCheckins === 0 ? t("Cancelled") : p === "upcoming" && full ? t("Full") : t(PHASE_LABEL[p])}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-muted">{t("Entry")}</dt>
          <dd className="font-semibold">{sol(group.entryAmount)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t("Pot")}</dt>
          <dd className="font-semibold">{sol(group.totalDeposited)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t("Members")}</dt>
          <dd className="font-semibold">
            {group.memberCount}/{group.maxMembers}
          </dd>
        </div>
      </dl>
      {p === "upcoming" && now > 0 && (
        <p className="flex justify-between gap-2 text-sm text-muted">
          <span>{t("Starts in {time}", { time: countdown(group.startTs - now) })}</span>
          <span className={full ? "" : "font-medium text-accent"}>
            {full ? t("No spots left") : spots === 1 ? t("1 spot left") : t("{n} spots left", { n: spots })}
          </span>
        </p>
      )}
      {p === "active" && <p className="text-sm text-muted">{t("Joining closed · the challenge is on")}</p>}
    </Link>
  );
}
