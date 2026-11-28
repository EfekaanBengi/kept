import { PublicKey } from "@solana/web3.js";
import { chain } from "@/lib/chain";
import { flagAddress } from "@/lib/disputes";
import { fail, json, parseWallet, sameOrigin } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";

/** Stores why a member flagged a check-in; accepted only once their Flag exists on-chain. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Invalid request");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");
  const body = (await request.json().catch(() => null)) as { checkin?: unknown; reason?: unknown } | null;
  const checkin = parseWallet(body?.checkin);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!checkin || reason.length < 1 || reason.length > 200) return fail(400, "The reason must be 1-200 characters");
  try {
    const flag = flagAddress(new PublicKey(checkin), new PublicKey(wallet));
    if (!(await chain().connection.getAccountInfo(flag, "confirmed"))) return fail(404, "The flag isn't on-chain yet");
    const { error } = await supabase()
      .from("flag_reasons")
      .upsert({ checkin_pubkey: checkin, flagger_pubkey: wallet, reason }, { onConflict: "checkin_pubkey,flagger_pubkey" });
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    console.error("flag reason", e);
    return fail(502, "Could not save the reason");
  }
}
