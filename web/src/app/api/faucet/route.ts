import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { chain, parseSecretKey } from "@/lib/chain";
import { fail, json, sameOrigin } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";

const SOL_BELOW = 0.1 * LAMPORTS_PER_SOL;
const SOL_GIFT = 0.2 * LAMPORTS_PER_SOL;

/**
 * Demo faucet: sends devnet SOL (enough for a few entries and fees) to a signed-in
 * wallet that is below the threshold. Paid from the faucet key, never the deploy wallet.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Invalid request");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");

  try {
    const { connection } = chain();
    const faucet = parseSecretKey(process.env.FAUCET_SECRET_KEY, "FAUCET_SECRET_KEY");
    const user = new PublicKey(wallet);
    const sol = await connection.getBalance(user, "confirmed");
    if (sol >= SOL_BELOW) return fail(429, "Your balance is fine; no test funds needed for now");

    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: user, lamports: SOL_GIFT }));
    const signature = await connection.sendTransaction(tx, [faucet]);
    const latest = await connection.getLatestBlockhash("confirmed");
    await connection.confirmTransaction({ signature, ...latest }, "confirmed");
    return json({ signature, sol: true });
  } catch (e) {
    console.error("POST /api/faucet", e);
    return fail(502, "Could not send test funds, try again shortly");
  }
}
