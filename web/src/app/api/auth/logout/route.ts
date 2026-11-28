import { fail, json, sameOrigin } from "@/lib/http";
import { clearSession } from "@/lib/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Invalid request");
  await clearSession();
  return json({ ok: true });
}
