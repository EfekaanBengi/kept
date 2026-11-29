import { Keypair } from "@solana/web3.js";

/**
 * Private groups: the short invite code in the link is turned into a keypair. Only its
 * public key goes on-chain, and joining needs its signature, so the code itself never
 * appears in a transaction. Works in the browser and on the server (Web Crypto).
 */
export async function inviteKeypair(code: string): Promise<Keypair> {
  const data = new TextEncoder().encode(`kept-invite:${code.trim()}`);
  const seed = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Keypair.fromSeed(seed);
}
