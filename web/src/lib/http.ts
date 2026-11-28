import "server-only";
import { PublicKey } from "@solana/web3.js";
import { t } from "./i18n";
import { requestLocale } from "./i18n-server";

export const json = (body: unknown, status = 200) => Response.json(body, { status });
/** An error response in the visitor's language; `error` is an English `t()` key. */
export async function fail(status: number, error: string, vars?: Record<string, string | number>) {
  return json({ error: t(error, vars, await requestLocale()) }, status);
}

/** Rejects cross-site POSTs: the Origin header must match the request host. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function parseWallet(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 32 || value.length > 44) return null;
  try {
    return new PublicKey(value).toBase58() === value ? value : null;
  } catch {
    return null;
  }
}
