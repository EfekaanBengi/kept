import "server-only";
import { createHash } from "node:crypto";
import bs58 from "bs58";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import type { Program } from "@anchor-lang/core";
import type { Kept } from "@/idl/kept";
import { keptProgram } from "./program";
import { supabase } from "./supabase";
import type { GroupView, MemberView } from "./types";
import { CATEGORIES, isCategory } from "./categories";
import type { Task } from "./vision";

let cached: { connection: Connection; program: Program<Kept> } | null = null;

export function chain() {
  if (!cached) {
    const connection = new Connection(
      process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
      "confirmed"
    );
    cached = { connection, program: keptProgram(connection) };
  }
  return cached;
}

export function parseSecretKey(value: string | undefined, name: string): Keypair {
  const text = value?.trim();
  if (!text) throw new Error(`${name} is not set`);
  return Keypair.fromSecretKey(text.startsWith("[") ? Uint8Array.from(JSON.parse(text)) : bs58.decode(text));
}

function requirePubkey(name: string): PublicKey {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return new PublicKey(value);
}

/** The only attestor and moderator this app accepts (SPEC §4 "Trusted groups"). */
export function trusted() {
  return {
    attestor: parseSecretKey(process.env.ATTESTOR_SECRET_KEY, "ATTESTOR_SECRET_KEY").publicKey,
    moderator: requirePubkey("MODERATOR_PUBKEY"),
  };
}

type GroupAccount = Awaited<ReturnType<Program<Kept>["account"]["group"]["fetch"]>>;

export function isTrusted(g: GroupAccount): boolean {
  const t = trusted();
  // Entries are native SOL: the program sets mint to the default key. Older token groups are ignored.
  return g.attestor.equals(t.attestor) && g.moderator.equals(t.moderator) && g.mint.equals(PublicKey.default);
}

/** The group's task from Supabase, only if it matches the hash fixed on-chain. */
export async function groupTask(group: string, onChainHash: number[]): Promise<Task> {
  const { data } = await supabase().from("group_meta").select("task,category,metadata_hash").eq("group_pubkey", group).maybeSingle();
  const valid = !!data && data.metadata_hash === Buffer.from(onChainHash).toString("hex");
  const category = valid && isCategory(data.category) ? data.category : "gym";
  return { text: valid && data.task ? data.task : CATEGORIES[category].task || "Work out every day", category };
}

export const metadataHash = (title: string, task: string, category: string) =>
  createHash("sha256").update(JSON.stringify({ title, task, category })).digest("hex");

type Meta = { group_pubkey: string; title: string; task: string; category: string; metadata_hash: string; is_public: boolean | null };

async function metaFor(addresses: string[]): Promise<Map<string, Meta>> {
  if (!addresses.length) return new Map();
  const { data } = await supabase()
    .from("group_meta")
    .select("group_pubkey,title,task,category,metadata_hash,is_public")
    .in("group_pubkey", addresses);
  return new Map((data ?? []).map((m: Meta) => [m.group_pubkey, m]));
}

function toView(address: PublicKey, g: GroupAccount, meta?: Meta): GroupView {
  // Metadata only counts when its hash matches the one fixed on-chain.
  const onChainHash = Buffer.from(g.metadataHash).toString("hex");
  const valid = meta && meta.metadata_hash === onChainHash;
  return {
    address: address.toBase58(),
    creator: g.creator.toBase58(),
    title: valid ? meta.title : "Untitled group",
    task: valid ? meta.task : "",
    category: valid ? meta.category : "gym",
    entryAmount: Number(g.entryAmount),
    startTs: Number(g.startTs),
    dayLength: Number(g.dayLength),
    totalDays: g.totalDays,
    requiredCheckins: g.requiredCheckins,
    maxMembers: g.maxMembers,
    memberCount: g.memberCount,
    completedCount: g.completedCount,
    totalDeposited: Number(g.totalDeposited),
    isPublic: g.isPublic,
  };
}

async function views(entries: { publicKey: PublicKey; account: GroupAccount }[]) {
  const ok = entries.filter((e) => isTrusted(e.account));
  const meta = await metaFor(ok.map((e) => e.publicKey.toBase58()));
  return ok
    .map((e) => toView(e.publicKey, e.account, meta.get(e.publicKey.toBase58())))
    .sort((a, b) => b.startTs - a.startTs);
}

/**
 * Explore: public groups, minus any unlisted in group_meta (is_public = false), e.g.
 * duplicate demo data. Unlisted groups still open from their link.
 */
export async function publicGroups(): Promise<GroupView[]> {
  const all = (await chain().program.account.group.all()).filter((e) => e.account.isPublic);
  const meta = await metaFor(all.map((e) => e.publicKey.toBase58()));
  return views(all.filter((e) => meta.get(e.publicKey.toBase58())?.is_public !== false));
}

/** Groups the wallet joined or created. Member layout: discriminator, group (8), user (40). */
export async function walletGroups(wallet: PublicKey): Promise<{ groups: GroupView[]; joined: string[] }> {
  const { program } = chain();
  const [members, created] = await Promise.all([
    program.account.member.all([{ memcmp: { offset: 40, bytes: wallet.toBase58() } }]),
    program.account.group.all([{ memcmp: { offset: 8, bytes: wallet.toBase58() } }]),
  ]);
  const joined = members.map((m) => m.account.group);
  const known = new Set(created.map((c) => c.publicKey.toBase58()));
  const extra = joined.filter((g) => !known.has(g.toBase58()));
  const fetched = await program.account.group.fetchMultiple(extra);
  const entries = [
    ...created,
    ...extra.flatMap((publicKey, i) => (fetched[i] ? [{ publicKey, account: fetched[i]! }] : [])),
  ];
  return { groups: await views(entries), joined: joined.map((g) => g.toBase58()) };
}

export async function groupDetail(address: PublicKey): Promise<{ group: GroupView; members: MemberView[] } | null> {
  const { program } = chain();
  const account = await program.account.group.fetchNullable(address);
  if (!account || !isTrusted(account)) return null;
  const [meta, members] = await Promise.all([
    metaFor([address.toBase58()]),
    program.account.member.all([{ memcmp: { offset: 8, bytes: address.toBase58() } }]),
  ]);
  const users = members.map((m) => m.account.user.toBase58());
  const { data: profiles } = users.length
    ? await supabase().from("profiles").select("wallet,nickname").in("wallet", users)
    : { data: [] };
  const nick = new Map((profiles ?? []).map((p: { wallet: string; nickname: string }) => [p.wallet, p.nickname]));
  return {
    group: toView(address, account, meta.get(address.toBase58())),
    members: members
      .map((m) => ({
        user: m.account.user.toBase58(),
        nickname: nick.get(m.account.user.toBase58()) ?? null,
        checkinCount: m.account.checkinCount,
        lastDay: m.account.lastDay === 0xffffffff ? null : m.account.lastDay,
        completed: m.account.completed,
        claimed: m.account.claimed,
      }))
      .sort((a, b) => b.checkinCount - a.checkinCount),
  };
}
