import { NICKNAME_PATTERN } from "@/lib/auth-message";
import { fail, json, sameOrigin } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";

const UNIQUE_VIOLATION = "23505";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Geçersiz istek");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Giriş yapılmadı");

  const body = (await request.json().catch(() => null)) as { nickname?: unknown } | null;
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim().toLowerCase() : "";
  if (!NICKNAME_PATTERN.test(nickname)) {
    return fail(400, "3-20 karakter; küçük harf, rakam ve _ kullan");
  }

  const db = supabase();
  const { data: existing } = await db
    .from("profiles")
    .select("nickname")
    .eq("wallet", wallet)
    .maybeSingle();
  if (existing) return fail(409, "Bu cüzdanın zaten bir takma adı var");

  const { error } = await db.from("profiles").insert({ wallet, nickname });
  if (error?.code === UNIQUE_VIOLATION) return fail(409, "Bu takma ad alınmış");
  if (error) return fail(500, "Takma ad kaydedilemedi");
  return json({ wallet, nickname });
}
