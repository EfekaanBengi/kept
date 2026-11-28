import { NICKNAME_PATTERN } from "@/lib/auth-message";
import { fail, json, sameOrigin } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";

const UNIQUE_VIOLATION = "23505";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Invalid request");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");

  const body = (await request.json().catch(() => null)) as { nickname?: unknown } | null;
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim().toLowerCase() : "";
  if (!NICKNAME_PATTERN.test(nickname)) {
    return fail(400, "Use 3-20 characters: lowercase letters, digits and _");
  }

  const db = supabase();
  const { data: existing } = await db
    .from("profiles")
    .select("nickname")
    .eq("wallet", wallet)
    .maybeSingle();
  if (existing) return fail(409, "This wallet already has a nickname");

  const { error } = await db.from("profiles").insert({ wallet, nickname });
  if (error?.code === UNIQUE_VIOLATION) return fail(409, "That nickname is taken");
  if (error) return fail(500, "Could not save the nickname");
  return json({ wallet, nickname });
}
