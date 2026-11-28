import { fail, json } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export async function GET() {
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");
  const { data, error } = await supabase()
    .from("profiles")
    .select("nickname")
    .eq("wallet", wallet)
    .maybeSingle();
  if (error) return fail(500, "Could not load the profile");
  return json({ wallet, nickname: data?.nickname ?? null });
}
