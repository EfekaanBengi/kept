import "server-only";
import { createActionHeaders } from "@solana/actions";

/**
 * Headers every Solana Actions endpoint returns: CORS for any blink client, plus
 * the chain (devnet) and spec version the client should expect.
 */
export const ACTION_HEADERS = createActionHeaders({ chainId: "devnet", actionVersion: "2.4" });

export const actionJson = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: ACTION_HEADERS });

/** Actions errors are `{ message }` with a 4xx/5xx status. */
export const actionError = (status: number, message: string) => actionJson({ message }, status);

export const preflight = () => new Response(null, { headers: ACTION_HEADERS });
