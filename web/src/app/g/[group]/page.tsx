"use client";

import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { shortAddress, useAuth } from "@/components/auth";
import { FaucetButton } from "@/components/faucet-button";
import { SignInGate } from "@/components/sign-in-gate";
import { setNextPending } from "@/lib/phantom-deeplink";
import { countdown, currentDay, dateTime, duration, phase, PHASE_LABEL, usdc } from "@/lib/format";
import type { GroupView, MemberView } from "@/lib/types";
import { txError, useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";
import { loadInvite, memberPda, MINT, MODERATOR, useKeptProgram, vaultPda } from "@/lib/use-program";
import { useBalances } from "@/lib/use-token-balance";

type Detail = { group: GroupView; members: MemberView[] };

export default function GroupPage() {
  const { group: address } = useParams<{ group: string }>();
  const { data, error, loading, reload } = useApi<Detail>(`/api/groups/${address}`);
  const now = useNow();

  if (loading) return <p className="text-muted">Grup yükleniyor…</p>;
  if (error || !data) return <p role="alert" className="text-danger">{error ?? "Grup bulunamadı"}</p>;

  const { group, members } = data;
  const p = now ? phase(group, now) : "upcoming";
  const end = group.startTs + group.totalDays * group.dayLength;
  const day = now ? currentDay(group, now) : 0;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="self-start rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
          {PHASE_LABEL[p]}{p === "active" && ` · ${day + 1}. gün`}
        </span>
        <h1 className="text-2xl font-bold">{group.title}</h1>
        <p className="text-muted">{group.task}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Pot" value={usdc(group.totalDeposited)} strong />
        <Stat label="Giriş ücreti" value={usdc(group.entryAmount)} />
        <Stat label="Üyeler" value={`${group.memberCount}/${group.maxMembers}`} />
        <Stat label="Hedef" value={`${group.requiredCheckins}/${group.totalDays} gün`} />
      </dl>

      <div className="card flex flex-col gap-1 text-sm">
        <p>
          <span className="text-muted">Başlangıç:</span> {dateTime(group.startTs)}
          {p === "upcoming" && now > 0 && <> · {countdown(group.startTs - now)} kaldı</>}
        </p>
        <p><span className="text-muted">Bitiş:</span> {dateTime(end)} · bir gün {duration(group.dayLength)}</p>
        <p className="text-muted">Ödemeler bitişten {duration(2 * group.dayLength)} sonra açılır (itiraz ve moderatör süresi).</p>
      </div>

      {(p === "reviewing" || p === "claimable") && <ResultsCard group={group} members={members} />}
      <JoinPanel group={group} members={members} open={p === "upcoming"} onJoined={reload} />
      <InvitePanel group={group} />

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Üyeler</h2>
        {members.length === 0 && <p className="text-muted">Henüz kimse katılmadı.</p>}
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.user} className="card flex flex-col gap-2 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{m.nickname ?? shortAddress(m.user)}</span>
                <span className="text-sm text-muted">
                  {m.checkinCount}/{group.requiredCheckins}{m.completed && " ✓"}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar"
                aria-valuemin={0} aria-valuemax={group.requiredCheckins} aria-valuenow={m.checkinCount}>
                <div className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.min(100, (m.checkinCount / group.requiredCheckins) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted">
        <a className="underline" target="_blank" rel="noreferrer"
          href={`https://explorer.solana.com/address/${group.address}?cluster=devnet`}>
          Grubu Solana Explorer&apos;da gör
        </a>
      </p>
    </section>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="card px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={strong ? "text-xl font-bold text-accent" : "text-lg font-semibold"}>{value}</dd>
    </div>
  );
}

function JoinPanel({ group, members, open, onJoined }: {
  group: GroupView; members: MemberView[]; open: boolean; onJoined: () => void;
}) {
  const { publicKey } = useWallet();
  const { me } = useAuth();
  const program = useKeptProgram();
  const { balances, reload: reloadBalances } = useBalances();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("code");
    // The invite code arrives in the URL after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fromUrl) setCode(fromUrl);
  }, []);

  const wallet = publicKey?.toBase58();
  const membership = wallet ? members.find((m) => m.user === wallet) : undefined;
  if (membership) return <MemberPanel group={group} member={membership} />;
  if (!open) return null;
  if (group.memberCount >= group.maxMembers) return <div className="card text-muted">Grup dolu.</div>;

  const isModerator = wallet === MODERATOR;
  const lowUsdc = balances !== null && balances.usdc < group.entryAmount;
  const lowSol = balances !== null && balances.sol < 5_000_000;

  async function join() {
    if (!program || !publicKey) return;
    if (!group.isPublic && !code.trim()) return setError("Davet kodunu gir");
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group.address);
      const userToken = getAssociatedTokenAddressSync(MINT, publicKey);
      setNextPending({ kind: "tx", label: "Katılma", returnPath: location.pathname });
      await program.methods
        .joinGroup(group.isPublic ? null : code.trim())
        .accountsPartial({
          user: publicKey,
          group: groupKey,
          member: memberPda(groupKey, publicKey),
          userToken,
          vault: vaultPda(groupKey),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions([createAssociatedTokenAccountIdempotentInstruction(publicKey, userToken, publicKey, MINT)])
        .rpc();
      reloadBalances();
      onJoined();
    } catch (e) {
      setError(txError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SignInGate reason="Katılmak için giriş yap.">
      <div className="card flex flex-col gap-3">
        <p>
          Katılınca <strong>{usdc(group.entryAmount)}</strong> kasaya kilitlenir. Görevi tamamlayanlar potu paylaşır;
          kimse tamamlamazsa herkes parasını geri alır.
        </p>
        {!group.isPublic && (
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)}
            placeholder="Davet kodu" autoCapitalize="none" autoComplete="off" />
        )}
        {isModerator ? (
          <p className="text-sm text-danger">
            Bu cüzdan moderatör, gruplara katılamaz. Katılmak için Phantom&apos;da başka bir hesaba geç.
          </p>
        ) : (
          <>
            {(lowUsdc || lowSol) && (
              <div className="flex flex-col gap-2 rounded-xl bg-accent-soft p-3 text-sm">
                <p>{lowUsdc ? "Cüzdanında yeterli test USDC yok." : "İşlem ücreti için biraz devnet SOL gerekiyor."}</p>
                <FaucetButton onDone={reloadBalances} />
              </div>
            )}
            <button type="button" onClick={join} disabled={busy || !me || lowUsdc} className="btn-primary">
              {busy ? "Cüzdan onayı bekleniyor…" : `Katıl · ${usdc(group.entryAmount)}`}
            </button>
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </SignInGate>
  );
}

/** A member's view: check-in while it runs, the photo feed, then the claim. */
function MemberPanel({ group, member }: { group: GroupView; member: MemberView }) {
  const now = useNow();
  const p = now ? phase(group, now) : "upcoming";
  const day = now ? currentDay(group, now) : 0;
  const feed = (
    <Link href={`/g/${group.address}/feed`} className="min-h-11 rounded-xl border border-line px-4 py-3 text-center text-sm font-semibold">
      🖼️ Fotoğraflar ve itiraz
    </Link>
  );
  if (p === "upcoming") {
    return <div className="card font-medium text-accent">Bu gruptasın ✓ Grup başlayınca her gün buradan fotoğraf atacaksın.</div>;
  }
  if (p === "claimable") return <ClaimPanel group={group} member={member} />;
  if (p === "reviewing") {
    return (
      <div className="flex flex-col gap-3">
        <div className="card text-sm">
          Meydan okuma bitti. Son fotoğraflar için itiraz ve moderatör süresi sürüyor; ödemeler{" "}
          {countdown(group.startTs + (group.totalDays + 2) * group.dayLength - now)} sonra açılacak.
        </div>
        {feed}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {member.lastDay === day ? (
        <div className="card font-medium text-accent">Bugünkü check-in tamam ✓ ({member.checkinCount}/{group.requiredCheckins})</div>
      ) : (
        <Link href={`/g/${group.address}/checkin`} className="btn-primary min-h-14 text-base">
          📸 Bugünün fotoğrafını çek
        </Link>
      )}
      {feed}
    </div>
  );
}

/** Payout per the program: completers split the pot; if nobody completed, everyone gets the entry back. */
function payout(group: GroupView) {
  return group.completedCount > 0 ? Math.floor(group.totalDeposited / group.completedCount) : group.entryAmount;
}

function ResultsCard({ group, members }: { group: GroupView; members: MemberView[] }) {
  const winners = members.filter((m) => m.completed);
  return (
    <div className="card flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Sonuçlar</h2>
      {group.completedCount > 0 ? (
        <>
          <p>
            <strong>{group.completedCount}</strong> kişi sözünü tuttu. Kişi başı <strong className="text-accent">{usdc(payout(group))}</strong>.
          </p>
          <p className="text-sm text-muted">Kazananlar: {winners.map((m) => m.nickname ?? shortAddress(m.user)).join(", ")}</p>
        </>
      ) : (
        <p>Kimse hedefe ulaşmadı; herkes giriş ücretini ({usdc(group.entryAmount)}) geri alır.</p>
      )}
    </div>
  );
}

function ClaimPanel({ group, member }: { group: GroupView; member: MemberView }) {
  const program = useKeptProgram();
  const { publicKey } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const eligible = group.completedCount === 0 || member.completed;

  if (member.claimed || signature) {
    return (
      <div className="card flex flex-col gap-1 font-medium text-accent">
        Payını aldın ✓
        {signature && (
          <a className="text-sm underline" target="_blank" rel="noreferrer" href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`}>
            İşlemi Solana Explorer&apos;da gör
          </a>
        )}
      </div>
    );
  }
  if (!eligible) return <div className="card text-muted">Bu sefer hedefe ulaşamadın; ödeme alamıyorsun.</div>;

  async function claim() {
    if (!program || !publicKey) return setError("Cüzdanını bağla");
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group.address);
      const userToken = getAssociatedTokenAddressSync(MINT, publicKey);
      setNextPending({ kind: "tx", label: "Payımı al", returnPath: location.pathname });
      const sig = await program.methods
        .claim()
        .accountsPartial({
          user: publicKey,
          group: groupKey,
          member: memberPda(groupKey, publicKey),
          userToken,
          vault: vaultPda(groupKey),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions([createAssociatedTokenAccountIdempotentInstruction(publicKey, userToken, publicKey, MINT)])
        .rpc();
      setSignature(sig);
    } catch (e) {
      setError(txError(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={claim} disabled={busy} className="btn-primary min-h-14 text-base">
        {busy ? "Cüzdan onayı bekleniyor…" : `💰 Payımı al · ${usdc(payout(group))}`}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Invite links before the start. Private groups: only the creator's browser knows the code. */
function InvitePanel({ group }: { group: GroupView }) {
  const [copied, setCopied] = useState<"link" | "blink" | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const now = useNow();

  useEffect(() => {
    // localStorage is only readable after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(loadInvite(group.address));
  }, [group.address]);

  // Invites only make sense before the start; private ones need the creator's saved code.
  if (!now || phase(group, now) !== "upcoming") return null;
  if (!group.isPublic && !code) return null;

  const query = code ? `?code=${encodeURIComponent(code)}` : "";
  const link = `${window.location.origin}/join/${group.address}${query}`;
  // The invite link is also a Blink: actions.json maps /join/* to the Actions API, so
  // blink-aware wallets and X extensions unfurl it as a join card. The raw action URL
  // is for blink inspectors and other Actions clients.
  const action = `${window.location.origin}/api/actions/join/${group.address}${query}`;
  const blink = `solana-action:${action}`;
  async function copy(kind: "link" | "blink") {
    await navigator.clipboard.writeText(kind === "link" ? link : blink);
    setCopied(kind);
  }

  return (
    <div className="card flex flex-col gap-2">
      <p className="font-medium">Davet et</p>
      {!group.isPublic && (
        <p className="text-sm text-muted">
          Davet kodu <strong className="font-mono text-fg">{code}</strong>. Sadece bu tarayıcıda saklı; linki şimdi paylaş.
        </p>
      )}
      <p className="break-all rounded-lg bg-bg p-2 font-mono text-xs">{link}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => copy("link")} className="btn-primary">
          {copied === "link" ? "Kopyalandı ✓" : "Linki kopyala"}
        </button>
        <button type="button" onClick={() => copy("blink")} className="min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent">
          {copied === "blink" ? "Action adresi kopyalandı ✓" : "Solana Action adresini kopyala"}
        </button>
      </div>
      <p className="text-xs text-muted">Davet linki aynı zamanda bir Blink: Blink destekleyen cüzdanlarda ve X&apos;te &quot;Katıl&quot; kartı olarak açılır.</p>
    </div>
  );
}
