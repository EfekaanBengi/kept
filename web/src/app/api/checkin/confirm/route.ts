import { PublicKey } from "@solana/web3.js";
import { chain } from "@/lib/chain";
import { checkinAddress, memberAddress } from "@/lib/checkin-tx";
import { fail, json, parseWallet, sameOrigin } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";

/**
 * Marks a check-in row confirmed once the on-chain Checkin exists and its
 * photo_hash equals the row's sha256 (SPEC §4). Safe to call more than once.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Invalid request");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");
  const body = (await request.json().catch(() => null)) as { group?: unknown; day?: unknown } | null;
  const group = parseWallet(body?.group);
  const day = Number(body?.day);
  if (!group || !Number.isInteger(day) || day < 0) return fail(400, "Missing information");

  try {
    const member = memberAddress(new PublicKey(group), new PublicKey(wallet));
    const checkin = await chain().program.account.checkin.fetchNullable(checkinAddress(member, day));
    if (!checkin) return fail(404, "The check-in isn't on-chain yet");
    const sha256 = Buffer.from(checkin.photoHash).toString("hex");
    const { data, error } = await supabase()
      .from("checkins")
      .update({ status: "confirmed" })
      .match({ group_pubkey: group, user_pubkey: wallet, day, sha256 })
      .select("id");
    if (error) throw error;
    return json({ confirmed: (data ?? []).length > 0 });
  } catch (e) {
    console.error("POST /api/checkin/confirm", e);
    return fail(502, "Could not save the confirmation");
  }
}
