"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { shortAddress } from "@/components/auth";
import { SignInGate } from "@/components/sign-in-gate";
import { countdown } from "@/lib/format";
import { setNextPending } from "@/lib/phantom-deeplink";
import { postJson, txError, useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";
import { memberPda, pda, useKeptProgram } from "@/lib/use-program";

type Item = {
  checkin: string;
  user: string;
  nickname: string | null;
  day: number;
  instruction: string;
  photoUrl: string | null;
  flagEndsAt: number;
  flagCount: number;
  disputed: boolean;
  resolved: boolean;
  rejected: boolean;
  mine: boolean;
  flaggedByMe: boolean;
};

function Status({ item }: { item: Item }) {
  if (item.rejected) return <span className="text-danger">Moderatör reddetti</span>;
  if (item.resolved) return <span className="text-accent">Moderatör onayladı</span>;
  if (item.disputed) return <span className="text-danger">Moderatör incelemesinde</span>;
  return <span className="text-muted">{item.flagCount} itiraz</span>;
}

function FlagForm({ group, item, onDone }: { group: string; item: Item; onDone: () => void }) {
  const program = useKeptProgram();
  const { publicKey } = useWallet();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function flag() {
    const text = reason.trim();
    if (!text) return setError("Gerekçeni yaz");
    if (!program || !publicKey) return setError("Cüzdanını bağla");
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group);
      const checkin = new PublicKey(item.checkin);
      setNextPending({ kind: "tx", label: "İtiraz", returnPath: `/g/${group}/feed`, flagReason: { checkin: item.checkin, reason: text } });
      await program.methods
        .flagCheckin()
        .accountsPartial({
          flagger: publicKey,
          group: groupKey,
          flaggerMember: memberPda(groupKey, publicKey),
          ownerMember: memberPda(groupKey, new PublicKey(item.user)),
          checkin,
          flag: pda(Buffer.from("flag"), checkin.toBuffer(), publicKey.toBuffer()),
        })
        .rpc();
      await postJson("/api/flags/reason", { checkin: item.checkin, reason: text }).catch(() => undefined);
      onDone();
    } catch (e) {
      setError(txError(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <textarea className="input min-h-20 py-2" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)}
        placeholder="Neden itiraz ediyorsun? (ör. parmak sayısı yanlış, spor salonu değil)" />
      <button type="button" onClick={flag} disabled={busy} className="btn-primary self-start">
        {busy ? "Cüzdan onayı bekleniyor…" : "İtiraz et"}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function Feed({ group }: { group: string }) {
  const { data, error, loading, reload } = useApi<{ items: Item[] }>(`/api/groups/${group}/feed`);
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  if (loading) return <p className="text-muted">Fotoğraflar yükleniyor…</p>;
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!data?.items.length) return <div className="card text-muted">İtiraz süresi açık fotoğraf yok.</div>;
  return (
    <ul className="flex flex-col gap-4">
      {data.items.map((item) => {
        const canFlag = !item.mine && !item.flaggedByMe && !item.disputed && now > 0 && now <= item.flagEndsAt;
        return (
          <li key={item.checkin} className="card flex flex-col gap-3 p-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="font-semibold">{item.nickname ?? shortAddress(item.user)}{item.mine && " (sen)"}</span>
              <span className="text-sm text-muted">{item.day + 1}. gün</span>
            </div>
            {item.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from storage
              <img src={item.photoUrl} alt={`${item.nickname ?? "Üye"} check-in fotoğrafı`} className="w-full rounded-xl object-cover" style={{ maxHeight: "60vh" }} />
            ) : (
              <div className="rounded-xl bg-line p-6 text-center text-sm text-muted">Fotoğraf yüklenemedi</div>
            )}
            <p className="px-1 text-sm"><span className="text-muted">İstenen poz:</span> {item.instruction}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm">
              <Status item={item} />
              {now > 0 && now <= item.flagEndsAt && <span className="text-muted">İtiraz için {countdown(item.flagEndsAt - now)}</span>}
            </div>
            {item.flaggedByMe && <p className="px-1 text-sm text-muted">İtiraz ettin.</p>}
            {canFlag &&
              (open === item.checkin ? (
                <FlagForm group={group} item={item} onDone={() => { setOpen(null); reload(); }} />
              ) : (
                <button type="button" onClick={() => setOpen(item.checkin)} className="min-h-11 self-start rounded-xl border border-danger px-4 text-sm font-semibold text-danger">
                  Bu fotoğrafa itiraz et
                </button>
              ))}
          </li>
        );
      })}
    </ul>
  );
}

export default function FeedPage() {
  const { group } = useParams<{ group: string }>();
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Fotoğraflar</h1>
        <Link href={`/g/${group}`} className="text-sm text-muted underline">Gruba dön</Link>
      </div>
      <p className="text-sm text-muted">
        Kurala uymayan bir fotoğraf görürsen gerekçesiyle itiraz et. Yeterli itiraz gelirse fotoğraf moderatöre gider; kararı o verir.
      </p>
      <SignInGate reason="Fotoğrafları görmek için giriş yap.">
        <Feed group={group} />
      </SignInGate>
    </section>
  );
}
