"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { t } from "@/lib/i18n";

/** Invite landing: forwards to the group page with the code kept in the URL. */
export default function JoinPage() {
  const { group } = useParams<{ group: string }>();
  const router = useRouter();
  useEffect(() => {
    router.replace(`/g/${group}${window.location.search}`);
  }, [group, router]);
  return <p className="text-muted">{t("Opening invite…")}</p>;
}
