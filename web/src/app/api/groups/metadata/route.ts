import { BN } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { chain, metadataHash, trusted } from "@/lib/chain";
import { fail, json, sameOrigin } from "@/lib/http";
import { PROGRAM_ID } from "@/lib/program";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";

const CATEGORIES = new Set(["gym"]);
const text = (v: unknown, min: number, max: number) =>
  typeof v === "string" && v.trim().length >= min && v.trim().length <= max ? v.trim() : null;

/**
 * Stores a new group's title and task before the group is created on-chain and
 * returns the hash the creator puts into create_group, plus the trusted keys.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Geçersiz istek");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Giriş yapılmadı");

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = text(body?.title, 3, 60);
  const task = text(body?.task, 3, 200);
  const category = typeof body?.category === "string" ? body.category : "gym";
  const groupId = typeof body?.groupId === "string" && /^\d{1,20}$/.test(body.groupId) ? body.groupId : null;
  if (!title || !task || !groupId || !CATEGORIES.has(category) || typeof body?.isPublic !== "boolean") {
    return fail(400, "Başlık 3-60, görev 3-200 karakter olmalı");
  }

  const id = new BN(groupId);
  if (id.bitLength() > 64) return fail(400, "Geçersiz grup numarası");
  const creator = new PublicKey(wallet);
  const [group] = PublicKey.findProgramAddressSync(
    [Buffer.from("group"), creator.toBuffer(), id.toArrayLike(Buffer, "le", 8)],
    PROGRAM_ID
  );
  if (await chain().connection.getAccountInfo(group)) return fail(409, "Bu grup zaten oluşturulmuş");

  const db = supabase();
  const address = group.toBase58();
  const { data: existing } = await db.from("group_meta").select("creator").eq("group_pubkey", address).maybeSingle();
  if (existing && existing.creator !== wallet) return fail(409, "Bu grup başka birine ait");

  const hash = metadataHash(title, task, category);
  const { error } = await db.from("group_meta").upsert({
    group_pubkey: address,
    title,
    task,
    category,
    is_public: body.isPublic,
    creator: wallet,
    metadata_hash: hash,
  });
  if (error) return fail(500, "Grup bilgisi kaydedilemedi");

  const t = trusted();
  return json({
    group: address,
    metadataHash: hash,
    attestor: t.attestor.toBase58(),
    moderator: t.moderator.toBase58(),
    mint: t.mint.toBase58(),
  });
}
