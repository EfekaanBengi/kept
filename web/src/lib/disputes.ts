import "server-only";
import { PublicKey } from "@solana/web3.js";
import { chain, groupTask, isTrusted, trusted } from "./chain";
import { chainNow, checkinAddress, memberAddress } from "./checkin-tx";
import { dailyCode } from "./daily-code";
import type { Locale } from "./i18n";
import { PROGRAM_ID } from "./program";
import { supabase } from "./supabase";
import { adviseDispute, type DisputeAdvice } from "./vision";

const PHOTO_URL_SECONDS = 600;

export const flagAddress = (checkin: PublicKey, flagger: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("flag"), checkin.toBuffer(), flagger.toBuffer()], PROGRAM_ID)[0];

type Row = { id: number; user_pubkey: string; day: number; photo_path: string; sha256: string; status: string; ai_review: DisputeAdvice | null };

async function nicknames(wallets: string[]): Promise<Map<string, string>> {
  if (!wallets.length) return new Map();
  const { data } = await supabase().from("profiles").select("wallet,nickname").in("wallet", wallets);
  return new Map((data ?? []).map((p: { wallet: string; nickname: string }) => [p.wallet, p.nickname]));
}

async function signedUrl(path: string): Promise<string | null> {
  const { data } = await supabase().storage.from("checkins").createSignedUrl(path, PHOTO_URL_SECONDS);
  return data?.signedUrl ?? null;
}

export type FeedItem = {
  checkin: string;
  user: string;
  nickname: string | null;
  day: number;
  instruction: string;
  photoUrl: string | null;
  submittedTs: number;
  flagEndsAt: number;
  flagCount: number;
  disputed: boolean;
  resolved: boolean;
  rejected: boolean;
  mine: boolean;
  flaggedByMe: boolean;
};

/**
 * Check-ins of a group whose flag window is still open (SPEC §4/§5). Only rows whose
 * on-chain Checkin carries the same photo hash are shown, and pending rows that
 * match are marked confirmed here, so skipping /api/checkin/confirm hides nothing.
 */
export async function groupFeed(groupAddress: string, viewer: string, locale: Locale = "en"): Promise<{ items: FeedItem[] } | { error: string; status: number }> {
  const { program, connection } = chain();
  const group = new PublicKey(groupAddress);
  const g = await program.account.group.fetchNullable(group);
  if (!g || !isTrusted(g)) return { error: "Group not found", status: 404 };
  const viewerKey = new PublicKey(viewer);
  if (!(await connection.getAccountInfo(memberAddress(group, viewerKey)))) {
    return { error: "Only group members can see the photos", status: 403 };
  }

  const db = supabase();
  const { data } = await db
    .from("checkins")
    .select("id,user_pubkey,day,photo_path,sha256,status,ai_review")
    .eq("group_pubkey", groupAddress)
    .order("id", { ascending: false })
    .limit(500);
  const rows = (data ?? []) as Row[];
  const addresses = rows.map((r) => checkinAddress(memberAddress(group, new PublicKey(r.user_pubkey)), r.day));
  const accounts = await program.account.checkin.fetchMultiple(addresses);
  const now = await chainNow();
  const dayLength = Number(g.dayLength);

  const live: { row: Row; address: PublicKey; account: NonNullable<(typeof accounts)[number]> }[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const account = accounts[i];
    if (!account || Buffer.from(account.photoHash).toString("hex") !== row.sha256) return;
    const key = addresses[i].toBase58();
    if (seen.has(key)) return;
    seen.add(key);
    live.push({ row, address: addresses[i], account });
  });
  const toConfirm = live.filter((x) => x.row.status === "pending").map((x) => x.row.id);
  if (toConfirm.length) await db.from("checkins").update({ status: "confirmed" }).in("id", toConfirm);

  const open = live.filter((x) => Number(x.account.submittedTs) + dayLength >= now);
  const flags = await connection.getMultipleAccountsInfo(open.map((x) => flagAddress(x.address, viewerKey)));
  const names = await nicknames([...new Set(open.map((x) => x.row.user_pubkey))]);
  const items = await Promise.all(
    open.map(async (x, i) => ({
      checkin: x.address.toBase58(),
      user: x.row.user_pubkey,
      nickname: names.get(x.row.user_pubkey) ?? null,
      day: x.row.day,
      instruction: dailyCode(groupAddress, x.row.day, x.row.user_pubkey, locale).instruction,
      photoUrl: await signedUrl(x.row.photo_path),
      submittedTs: Number(x.account.submittedTs),
      flagEndsAt: Number(x.account.submittedTs) + dayLength,
      flagCount: x.account.flagCount,
      disputed: x.account.disputed,
      resolved: x.account.resolved,
      rejected: x.account.rejected,
      mine: x.row.user_pubkey === viewer,
      flaggedByMe: !!flags[i],
    }))
  );
  return { items: items.sort((a, b) => b.submittedTs - a.submittedTs) };
}

export type ReviewItem = {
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
  advice: DisputeAdvice | null;
};

/** Disputed, unresolved check-ins whose moderator deadline has not passed. */
export async function openDisputes(locale: Locale = "en"): Promise<ReviewItem[]> {
  const { program } = chain();
  const now = await chainNow();
  const all = await program.account.checkin.all();
  const disputed = all.filter((c) => c.account.disputed && !c.account.resolved);
  if (!disputed.length) return [];

  const members = await program.account.member.fetchMultiple(disputed.map((c) => c.account.member));
  const groupKeys = [...new Set(members.filter(Boolean).map((m) => m!.group.toBase58()))].map((k) => new PublicKey(k));
  const groups = await program.account.group.fetchMultiple(groupKeys);
  const groupByKey = new Map(groupKeys.map((k, i) => [k.toBase58(), groups[i]]));
  const { data: metas } = await supabase().from("group_meta").select("group_pubkey,title").in("group_pubkey", [...groupByKey.keys()]);
  const titles = new Map((metas ?? []).map((m: { group_pubkey: string; title: string }) => [m.group_pubkey, m.title]));

  const items: ReviewItem[] = [];
  for (const [i, c] of disputed.entries()) {
    const m = members[i];
    const g = m ? groupByKey.get(m.group.toBase58()) : null;
    if (!m || !g || !isTrusted(g)) continue;
    const decideBy = Number(c.account.submittedTs) + 2 * Number(g.dayLength);
    if (now >= decideBy) continue;
    const groupAddress = m.group.toBase58();
    const user = m.user.toBase58();
    const sha = Buffer.from(c.account.photoHash).toString("hex");
    const { data: row } = await supabase()
      .from("checkins")
      .select("id,photo_path,ai_review")
      .match({ group_pubkey: groupAddress, user_pubkey: user, day: c.account.day, sha256: sha })
      .maybeSingle();
    const { data: reasons } = await supabase().from("flag_reasons").select("reason").eq("checkin_pubkey", c.publicKey.toBase58());
    const code = dailyCode(groupAddress, c.account.day, user, locale);
    let advice = (row?.ai_review as DisputeAdvice | null) ?? null;
    if (!advice && row?.photo_path) {
      const task = await groupTask(groupAddress, g.metadataHash);
      advice = await adviceFor(row.id, row.photo_path, code.fingerCount, code.handPosition, (reasons ?? []).map((r) => r.reason), task);
    }
    items.push({
      checkin: c.publicKey.toBase58(),
      group: groupAddress,
      groupTitle: titles.get(groupAddress) ?? "Grup",
      ownerMember: c.account.member.toBase58(),
      user,
      nickname: null,
      day: c.account.day,
      instruction: code.instruction,
      photoUrl: row?.photo_path ? await signedUrl(row.photo_path) : null,
      decideBy,
      flagCount: c.account.flagCount,
      reasons: (reasons ?? []).map((r) => r.reason),
      advice,
    });
  }
  const names = await nicknames([...new Set(items.map((x) => x.user))]);
  return items.map((x) => ({ ...x, nickname: names.get(x.user) ?? null })).sort((a, b) => a.decideBy - b.decideBy);
}

/** Computes and caches the model's advice. Failure leaves it empty; the page works without it. */
async function adviceFor(
  rowId: number,
  path: string,
  fingerCount: number,
  position: Parameters<typeof adviseDispute>[2],
  reasons: string[],
  task: Parameters<typeof adviseDispute>[4]
): Promise<DisputeAdvice | null> {
  try {
    const { data } = await supabase().storage.from("checkins").download(path);
    if (!data) return null;
    const advice = await adviseDispute(Buffer.from(await data.arrayBuffer()), fingerCount, position, reasons, task);
    await supabase().from("checkins").update({ ai_review: advice }).eq("id", rowId);
    return advice;
  } catch (e) {
    console.warn("dispute advice failed", e instanceof Error ? e.message : e);
    return null;
  }
}

export const isModerator = (wallet: string) => trusted().moderator.toBase58() === wallet;
