"use client";

import { PublicKey } from "@solana/web3.js";
import { useState } from "react";
import { shortAddress, useAuth } from "@/components/auth";
import { SignInGate } from "@/components/sign-in-gate";
import { countdown } from "@/lib/format";
import { setNextPending } from "@/lib/phantom-deeplink";
import { txError, useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";
import { MODERATOR, useKeptProgram } from "@/lib/use-program";

type Item = {
  checkin: string;
  group: string;
  groupTitle: string;
  ownerMember: string;
  user: string;
  nickname: string | null;
  day: number;
  instruction: string;
  photoUrl: string | null;
  decideBy: number;
  flagCount: number;
  reasons: string[];
  advice: { suggestion: "valid" | "invalid" | "unsure"; explanation: string } | null;
};

const ADVICE_LABEL = { valid: "Geçerli görünüyor", invalid: "Geçersiz görünüyor", unsure: "Emin değil" } as const;

function Dispute({ item, onDone }: { item: Item; onDone: () => void }) {
  const program = useKeptProgram();
  const now = useNow();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function rule(reject: boolean) {
    if (!program) return setError("Cüzdanını bağla");
    setBusy(reject ? "reject" : "approve");
    setError(null);
    try {
      setNextPending({ kind: "tx", label: reject ? "Geçersiz kararı" : "Geçerli kararı", returnPath: "/review" });
      await program.methods
        .resolveDispute(reject)
        .accountsPartial({
          moderator: program.provider.publicKey!,
          group: new PublicKey(item.group),
          ownerMember: new PublicKey(item.ownerMember),
          checkin: new PublicKey(item.checkin),
        })
        .rpc();
      onDone();
    } catch (e) {
      setError(txError(e));
      setBusy(null);
    }
  }

  return (
    <li className="card flex flex-col gap-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-semibold">{item.nickname ?? shortAddress(item.user)} · {item.day + 1}. gün</span>
        <span className="text-sm text-muted">{item.groupTitle}</span>
      </div>
      {item.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from storage
        <img src={item.photoUrl} alt="İtiraz edilen fotoğraf" className="w-full rounded-xl object-cover" style={{ maxHeight: "60vh" }} />
      )}
      <p className="px-1 text-sm"><span className="text-muted">İstenen poz:</span> {item.instruction}</p>
      <div className="px-1">
        <p className="text-sm font-medium">İtiraz gerekçeleri ({item.flagCount} itiraz)</p>
        {item.reasons.length ? (
          <ul className="mt-1 list-disc pl-5 text-sm">{item.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
        ) : (
          <p className="text-sm text-muted">Gerekçe yazılmamış.</p>
        )}
      </div>
      <div className="rounded-xl bg-accent-soft p-3 text-sm">
        <p className="font-medium">Yapay zekâ önerisi{item.advice ? `: ${ADVICE_LABEL[item.advice.suggestion]}` : ""}</p>
        <p className="text-muted">{item.advice ? item.advice.explanation : "Öneri alınamadı; fotoğrafa ve gerekçelere bakarak karar ver."}</p>
        <p className="mt-1 text-xs text-muted">Bu sadece bir öneri. Karar senin.</p>
      </div>
      {now > 0 && <p className="px-1 text-sm text-muted">Karar için {countdown(item.decideBy - now)}. Karar verilmezse fotoğraf geçerli sayılır.</p>}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={!!busy} onClick={() => rule(false)} className="btn-primary">
          {busy === "approve" ? "Onay bekleniyor…" : "Geçerli"}
        </button>
        <button type="button" disabled={!!busy} onClick={() => rule(true)}
          className="min-h-11 rounded-xl bg-danger px-4 text-sm font-semibold text-white disabled:opacity-60">
          {busy === "reject" ? "Onay bekleniyor…" : "Geçersiz"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </li>
  );
}

function Review() {
  const { me } = useAuth();
  const isModerator = me?.wallet === MODERATOR;
  const { data, error, loading, reload } = useApi<{ items: Item[] }>(isModerator ? "/api/review" : null);
  if (!isModerator) return <div className="card text-muted">Bu sayfa sadece moderatör cüzdanı içindir.</div>;
  if (loading) return <p className="text-muted">İtirazlar yükleniyor (yapay zekâ önerileri hazırlanıyor)…</p>;
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!data?.items.length) return <div className="card text-muted">Bekleyen itiraz yok. 🎉</div>;
  return <ul className="flex flex-col gap-4">{data.items.map((i) => <Dispute key={i.checkin} item={i} onDone={reload} />)}</ul>;
}

export default function ReviewPage() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">İnceleme</h1>
      <SignInGate reason="İtirazları görmek için moderatör cüzdanıyla giriş yap.">
        <Review />
      </SignInGate>
    </section>
  );
}
