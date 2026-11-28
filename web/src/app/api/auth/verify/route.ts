import bs58 from "bs58";
import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import { signInMessage } from "@/lib/auth-message";
import { fail, json, parseWallet, sameOrigin } from "@/lib/http";
import { createSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Geçersiz istek");
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const wallet = parseWallet(body?.wallet);
  const nonce = typeof body?.nonce === "string" ? body.nonce : null;
  const signature = typeof body?.signature === "string" ? body.signature : null;
  const host = request.headers.get("host");
  if (!wallet || !nonce || !signature || !host) return fail(400, "Eksik bilgi");

  // Delete-and-return consumes the nonce, so it can only be used once.
  const { data, error } = await supabase()
    .from("auth_nonces")
    .delete()
    .eq("nonce", nonce)
    .eq("wallet", wallet)
    .gt("expires_at", new Date().toISOString())
    .select("expires_at");
  if (error) return fail(500, "Giriş doğrulanamadı");
  if (!data?.length) return fail(401, "Giriş kodunun süresi doldu, tekrar dene");

  const expiresAt = new Date(data[0].expires_at as string).toISOString();
  const message = new TextEncoder().encode(signInMessage(host, wallet, nonce, expiresAt));
  let valid = false;
  try {
    valid = nacl.sign.detached.verify(
      message,
      bs58.decode(signature),
      new PublicKey(wallet).toBytes()
    );
  } catch {
    valid = false;
  }
  if (!valid) return fail(401, "İmza doğrulanamadı");

  await createSession(wallet);
  return json({ wallet });
}
