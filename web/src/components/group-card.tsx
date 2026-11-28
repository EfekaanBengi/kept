"use client";

import Link from "next/link";
import { countdown, phase, PHASE_LABEL, usdc } from "@/lib/format";
import type { GroupView } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { t } from "@/lib/i18n";

export function GroupCard({ group }: { group: GroupView }) {
  const now = useNow();
  const p = phase(group, now);
  return (
    <Link href={`/g/${group.address}`} className="card flex flex-col gap-3 transition hover:border-accent">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{group.title}</h2>
          <p className="line-clamp-2 text-sm text-muted">{group.task}</p>
        </div>
        <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
          {t(PHASE_LABEL[p])}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-muted">{t("Entry")}</dt>
          <dd className="font-semibold">{usdc(group.entryAmount)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t("Pot")}</dt>
          <dd className="font-semibold">{usdc(group.totalDeposited)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t("Members")}</dt>
          <dd className="font-semibold">
            {group.memberCount}/{group.maxMembers}
          </dd>
        </div>
      </dl>
      {p === "upcoming" && now > 0 && (
        <p className="text-sm text-muted">{t("Starts in {time}", { time: countdown(group.startTs - now) })}</p>
      )}
    </Link>
  );
}
