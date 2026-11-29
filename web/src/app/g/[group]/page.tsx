"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { shortAddress, useAuth } from "@/components/auth";
import { FaucetButton } from "@/components/faucet-button";
import { SignInGate } from "@/components/sign-in-gate";
import { setNextPending } from "@/lib/phantom-deeplink";
import { countdown, currentDay, dateTime, duration, phase, PHASE_LABEL, sol } from "@/lib/format";
import type { GroupView, MemberView } from "@/lib/types";
import { txError, useApi } from "@/lib/use-api";
import { useNow } from "@/lib/use-now";
import { inviteKeypair } from "@/lib/invite";
import { checkinPda, loadInvite, memberPda, MODERATOR, useKeptProgram, vaultPda } from "@/lib/use-program";
import { useBalances } from "@/lib/use-token-balance";
import { t } from "@/lib/i18n";

type Detail = { group: GroupView; members: MemberView[] };

export default function GroupPage() {
  const { group: address } = useParams<{ group: string }>();
  const { data, error, loading, reload } = useApi<Detail>(`/api/groups/${address}`);
  const now = useNow();

  if (loading) return <p className="text-muted">{t("Loading group…")}</p>;
  if (error || !data) return <p role="alert" className="text-danger">{error ?? t("Group not found")}</p>;

  const { group, members } = data;
  const p = now ? phase(group, now) : "upcoming";
  // cancel_group marks a group with required_checkins = 0.
  const cancelled = group.requiredCheckins === 0;
  const end = group.startTs + group.totalDays * group.dayLength;
  const day = now ? currentDay(group, now) : 0;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="self-start rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
          {cancelled ? t("Cancelled") : t(PHASE_LABEL[p])}{p === "active" && ` · ${t("Day {n}", { n: day + 1 })}`}
          {p === "upcoming" && group.memberCount >= group.maxMembers && ` · ${t("Full")}`}
        </span>
        <h1 className="text-2xl font-bold">{group.title}</h1>
        <p className="text-muted">{group.task}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t("Pot")} value={sol(group.totalDeposited)} strong />
        <Stat label={t("Entry fee")} value={sol(group.entryAmount)} />
        <Stat label={t("Members")} value={`${group.memberCount}/${group.maxMembers}`} />
        <Stat label={t("Goal")} value={t("{a}/{b} days", { a: group.requiredCheckins, b: group.totalDays })} />
      </dl>

      <div className="card flex flex-col gap-1 text-sm">
        <p>
          <span className="text-muted">{t("Start:")}</span> {dateTime(group.startTs)}
          {p === "upcoming" && now > 0 && <> · {t("{time} left", { time: countdown(group.startTs - now) })}</>}
        </p>
        <p><span className="text-muted">{t("End:")}</span> {dateTime(end)}
          {group.dayLength !== 86400 && <> · {t("demo speed: 1 day = {d}", { d: duration(group.dayLength) })}</>}
        </p>
        <p className="text-muted">{t("Payouts open {d} after the end (time for disputes and the moderator).", { d: duration(2 * group.dayLength) })}</p>
      </div>

      {cancelled ? (
        <div className="card text-sm">{t("The creator cancelled this group. Every member can take their entry back.")}</div>
      ) : (
        (p === "reviewing" || p === "claimable") && <ResultsCard group={group} members={members} />
      )}
      <JoinPanel group={group} members={members} open={p === "upcoming"} onJoined={reload} />
      <InvitePanel group={group} />
      <CreatorPanel group={group} upcoming={p === "upcoming"} closable={p === "claimable" && group.memberCount === 0} onDone={reload} />

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("Members")}</h2>
        {members.length === 0 && <p className="text-muted">{t("Nobody has joined yet.")}</p>}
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
          {t("View the group on Solana Explorer")}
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
  if (membership) return <MemberPanel group={group} member={membership} members={members} />;
  if (!open) return null;
  if (group.memberCount >= group.maxMembers) return <div className="card text-muted">{t("The group is full.")}</div>;

  const isModerator = wallet === MODERATOR;
  // The entry plus the member account's rent and fees.
  const lowSol = balances !== null && balances.sol < group.entryAmount + 3_000_000;

  async function join() {
    if (!program || !publicKey) return;
    if (!group.isPublic && !code.trim()) return setError(t("Enter the invite code"));
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group.address);
      const invite = group.isPublic ? null : await inviteKeypair(code);
      setNextPending({ kind: "tx", label: "Join", returnPath: location.pathname });
      await program.methods
        .joinGroup()
        .accountsPartial({
          user: publicKey,
          group: groupKey,
          member: memberPda(groupKey, publicKey),
          vault: vaultPda(groupKey),
          invite: invite ? invite.publicKey : null,
        })
        .signers(invite ? [invite] : [])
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
    <SignInGate reason={t("Sign in to join.")}>
      <div className="card flex flex-col gap-3">
        <p>
          {t("Joining locks {amount} in the vault. Those who finish split the pot; if nobody finishes, everyone gets their money back.", { amount: sol(group.entryAmount) })}
        </p>
        {!group.isPublic && (
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)}
            placeholder={t("Invite code")} autoCapitalize="none" autoComplete="off" />
        )}
        {isModerator ? (
          <p className="text-sm text-danger">
            {t("This wallet is the moderator and can't join groups. Switch to another account in Phantom to join.")}
          </p>
        ) : (
          <>
            {lowSol && (
              <div className="flex flex-col gap-2 rounded-xl bg-accent-soft p-3 text-sm">
                <p>{t("Your wallet doesn't have enough devnet SOL for the entry.")}</p>
                <FaucetButton onDone={reloadBalances} />
              </div>
            )}
            <button type="button" onClick={join} disabled={busy || !me || lowSol} className="btn-primary">
              {busy ? t("Waiting for wallet approval…") : t("Join · {amount}", { amount: sol(group.entryAmount) })}
            </button>
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </SignInGate>
  );
}

/** A member's view: check-in while it runs, the photo feed, then the claim. */
function MemberPanel({ group, member, members }: { group: GroupView; member: MemberView; members: MemberView[] }) {
  const now = useNow();
  const p = now ? phase(group, now) : "upcoming";
  const day = now ? currentDay(group, now) : 0;
  const feed = (
    <Link href={`/g/${group.address}/feed`} className="min-h-11 rounded-xl border border-line px-4 py-3 text-center text-sm font-semibold">
      🖼️ {t("Photos and disputes")}
    </Link>
  );
  if (p === "upcoming") {
    return <div className="card font-medium text-accent">{t("You're in ✓ Once the group starts, post your photo here every day.")}</div>;
  }
  if (p === "claimable") return <ClaimPanel group={group} member={member} members={members} />;
  if (p === "reviewing") {
    return (
      <div className="flex flex-col gap-3">
        <div className="card text-sm">
          {t("The challenge is over. The last photos can still be disputed; payouts open in {time}.", {
            time: countdown(group.startTs + (group.totalDays + 2) * group.dayLength - now),
          })}
        </div>
        {feed}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {member.lastDay === day ? (
        <div className="card font-medium text-accent">{t("Today's check-in is done ✓")} ({member.checkinCount}/{group.requiredCheckins})</div>
      ) : (
        <Link href={`/g/${group.address}/checkin`} className="btn-primary min-h-14 text-base">
          📸 {t("Take today's photo")}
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
      <h2 className="text-lg font-semibold">{t("Results")}</h2>
      {group.completedCount > 0 ? (
        <>
          <p>
            {t("{n} kept their word. {amount} each.", { n: group.completedCount, amount: sol(payout(group)) })}
          </p>
          <p className="text-sm text-muted">{t("Winners:")} {winners.map((m) => m.nickname ?? shortAddress(m.user)).join(", ")}</p>
        </>
      ) : (
        <p>{t("Nobody reached the goal; everyone gets the entry fee ({amount}) back.", { amount: sol(group.entryAmount) })}</p>
      )}
    </div>
  );
}

/** Closes the member's records (member + check-ins) and returns their rent. */
function DepositPanel({ group, members }: { group: GroupView; members: MemberView[] }) {
  const program = useKeptProgram();
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (done) return <p className="text-sm font-medium text-accent">{t("Deposit returned ✓")}</p>;

  async function close() {
    if (!program || !publicKey) return setError(t("Connect your wallet"));
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group.address);
      const member = memberPda(groupKey, publicKey);
      const days = Array.from({ length: group.totalDays }, (_, d) => checkinPda(member, d));
      const infos = await connection.getMultipleAccountsInfo(days, "confirmed");
      // A transaction fits only so many accounts; very long groups leave the rest open.
      const checkins = days.filter((_, i) => infos[i]).slice(0, 20);
      // Flags this wallet raised in this group: match each flag's check-in to (owner, day).
      const flags = await program.account.flag.all([{ memcmp: { offset: 8 + 32, bytes: publicKey.toBase58() } }]);
      const owners = new Map<string, { owner: PublicKey; day: number }>();
      for (const m of members) {
        const owner = new PublicKey(m.user);
        for (let d = 0; d < group.totalDays; d++) owners.set(checkinPda(memberPda(groupKey, owner), d).toBase58(), { owner, day: d });
      }
      const closeFlags = await Promise.all(
        flags
          .filter((f) => owners.has(f.account.checkin.toBase58()))
          .slice(0, 8)
          .map((f) => {
            const { owner, day } = owners.get(f.account.checkin.toBase58())!;
            return program.methods.closeFlag(owner, day).accountsPartial({ flagger: publicKey, group: groupKey, flag: f.publicKey }).instruction();
          })
      );
      setNextPending({ kind: "tx", label: "Get my deposit back", returnPath: location.pathname });
      await program.methods
        .closeMember()
        .accountsPartial({ user: publicKey, group: groupKey, member })
        .remainingAccounts(checkins.map((pubkey) => ({ pubkey, isSigner: false, isWritable: true })))
        .postInstructions(closeFlags)
        .rpc();
      setDone(true);
    } catch (e) {
      setError(txError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={close} disabled={busy} className="min-h-11 self-start rounded-xl border border-accent px-4 text-sm font-semibold text-accent disabled:opacity-60">
        {busy ? t("Waiting for wallet approval…") : t("Get my deposit back")}
      </button>
      <p className="text-xs text-muted">{t("Closes your member, check-in and flag records and returns their rent.")}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Creator: cancel before the start; close the group once everyone is settled. */
function CreatorPanel({ group, upcoming, closable, onDone }: { group: GroupView; upcoming: boolean; closable: boolean; onDone: () => void }) {
  const program = useKeptProgram();
  const { publicKey } = useWallet();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!publicKey || publicKey.toBase58() !== group.creator) return null;
  if (!(upcoming && group.requiredCheckins > 0) && !closable) return null;

  async function run(kind: "cancel" | "close") {
    if (!program || !publicKey) return;
    if (kind === "cancel" && !window.confirm(t("Cancel this group? Everyone who joined gets their entry back."))) return;
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group.address);
      setNextPending({ kind: "tx", label: kind === "cancel" ? "Cancel group" : "Close group", returnPath: kind === "cancel" ? location.pathname : "/groups" });
      if (kind === "cancel") {
        await program.methods.cancelGroup().accountsPartial({ creator: publicKey, group: groupKey }).rpc();
        onDone();
      } else {
        await program.methods.closeGroup().accountsPartial({ creator: publicKey, group: groupKey, vault: vaultPda(groupKey) }).rpc();
        router.push("/groups");
      }
    } catch (e) {
      setError(txError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card flex flex-col items-start gap-2">
      <p className="font-medium">{t("Creator")}</p>
      {upcoming && group.requiredCheckins > 0 ? (
        <button type="button" onClick={() => run("cancel")} disabled={busy} className="min-h-11 rounded-xl border border-danger px-4 text-sm font-semibold text-danger disabled:opacity-60">
          {busy ? t("Waiting for wallet approval…") : t("Cancel group")}
        </button>
      ) : (
        <button type="button" onClick={() => run("close")} disabled={busy} className="min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent disabled:opacity-60">
          {busy ? t("Waiting for wallet approval…") : t("Close group · get the deposit back")}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function ClaimPanel({ group, member, members }: { group: GroupView; member: MemberView; members: MemberView[] }) {
  const program = useKeptProgram();
  const { publicKey } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const eligible = group.completedCount === 0 || member.completed;

  if (member.claimed || signature) {
    return (
      <div className="card flex flex-col gap-3">
        <div className="flex flex-col gap-1 font-medium text-accent">
          {t("You claimed your share ✓")}
          {signature && (
            <a className="text-sm underline" target="_blank" rel="noreferrer" href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`}>
              {t("View the transaction on Solana Explorer")}
            </a>
          )}
        </div>
        <DepositPanel group={group} members={members} />
      </div>
    );
  }
  if (!eligible) {
    return (
      <div className="card flex flex-col gap-3">
        <p className="text-muted">{t("You didn't reach the goal this time, so there's no payout for you.")}</p>
        <DepositPanel group={group} members={members} />
      </div>
    );
  }

  async function claim() {
    if (!program || !publicKey) return setError(t("Connect your wallet"));
    setBusy(true);
    setError(null);
    try {
      const groupKey = new PublicKey(group.address);
      setNextPending({ kind: "tx", label: "Claim my share", returnPath: location.pathname });
      const sig = await program.methods
        .claim()
        .accountsPartial({
          user: publicKey,
          group: groupKey,
          member: memberPda(groupKey, publicKey),
          vault: vaultPda(groupKey),
        })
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
        {busy ? t("Waiting for wallet approval…") : t("💰 Claim my share · {amount}", { amount: sol(payout(group)) })}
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
      <p className="font-medium">{t("Invite")}</p>
      {!group.isPublic && (
        <p className="text-sm text-muted">
          {t("Invite code")} <strong className="font-mono text-fg">{code}</strong>. {t("It's only stored in this browser; share the link now.")}
        </p>
      )}
      <p className="break-all rounded-lg bg-bg p-2 font-mono text-xs">{link}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => copy("link")} className="btn-primary">
          {copied === "link" ? t("Copied ✓") : t("Copy link")}
        </button>
        <button type="button" onClick={() => copy("blink")} className="min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent">
          {copied === "blink" ? t("Action URL copied ✓") : t("Copy Solana Action URL")}
        </button>
      </div>
      <p className="text-xs text-muted">{t("The invite link is also a Blink: it opens as a “Join” card in Blink-aware wallets and on X.")}</p>
    </div>
  );
}
