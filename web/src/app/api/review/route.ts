import { isModerator, openDisputes } from "@/lib/disputes";
import { fail, json } from "@/lib/http";
import { requestLocale } from "@/lib/i18n-server";
import { getSessionWallet } from "@/lib/session";

export const maxDuration = 60;

/** Disputed check-ins waiting for the moderator, with reasons and AI advice. */
export async function GET() {
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");
  if (!isModerator(wallet)) return fail(403, "This page is only for the moderator");
  try {
    return json({ items: await openDisputes(await requestLocale()) });
  } catch (e) {
    console.error("review", e);
    return fail(502, "Could not load disputes, try again");
  }
}
