import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { signInMessage } from "@/lib/auth-message";
import { fail, json, parseWallet } from "@/lib/http";
import { supabase } from "@/lib/supabase";

const NONCE_TTL_MS = 5 * 60 * 1000;

export async function GET(request: NextRequest) {
  const wallet = parseWallet(request.nextUrl.searchParams.get("wallet"));
  const host = request.headers.get("host");
  if (!wallet || !host) return fail(400, "Invalid wallet address");

  const nonce = randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + NONCE_TTL_MS).toISOString();
  const db = supabase();
  await db.from("auth_nonces").delete().lt("expires_at", new Date().toISOString());
  const { error } = await db.from("auth_nonces").insert({ nonce, wallet, expires_at: expiresAt });
  if (error) return fail(500, "Could not create a sign-in code");

  return json({ nonce, message: signInMessage(host, wallet, nonce, expiresAt) });
}
