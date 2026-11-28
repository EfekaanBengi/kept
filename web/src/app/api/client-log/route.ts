import { fail, json, sameOrigin } from "@/lib/http";

/**
 * Diagnostics for the iPhone Phantom deeplink flow, which cannot be watched from
 * a desktop browser. Writes a short line to the server log; clients send only
 * the step, Phantom's error code/message and which query keys arrived.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Invalid request");
  const body = (await request.json().catch(() => null)) as { stage?: unknown; detail?: unknown } | null;
  const stage = String(body?.stage ?? "").slice(0, 40);
  const detail = String(body?.detail ?? "").slice(0, 300);
  console.warn(`[phantom] ${stage} ${detail}`);
  return json({ ok: true });
}
