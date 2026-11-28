import { isModerator, openDisputes } from "@/lib/disputes";
import { fail, json } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";

export const maxDuration = 60;

/** Disputed check-ins waiting for the moderator, with reasons and AI advice. */
export async function GET() {
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Giriş yapılmadı");
  if (!isModerator(wallet)) return fail(403, "Bu sayfa sadece moderatör içindir");
  try {
    return json({ items: await openDisputes() });
  } catch (e) {
    console.error("review", e);
    return fail(502, "İtirazlar okunamadı, tekrar dene");
  }
}
