"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Invite landing: forwards to the group page with the code kept in the URL. */
export default function JoinPage() {
  const { group } = useParams<{ group: string }>();
  const router = useRouter();
  useEffect(() => {
    router.replace(`/g/${group}${window.location.search}`);
  }, [group, router]);
  return <p className="text-muted">Davet açılıyor…</p>;
}
