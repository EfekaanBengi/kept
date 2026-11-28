import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { chain, parseSecretKey, trusted } from "@/lib/chain";
import { fail, json, sameOrigin } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";

const UNIT = 1_000_000;
const TOP_UP_BELOW = 50 * UNIT;
const TOP_UP_TO = 100 * UNIT;
const SOL_BELOW = 0.01 * LAMPORTS_PER_SOL;
const SOL_GIFT = 0.05 * LAMPORTS_PER_SOL;

/**
 * Demo faucet: tops the signed-in wallet up to 100 test USDC, and to a little
 * devnet SOL for fees. Only wallets below the thresholds get anything.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Geçersiz istek");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Giriş yapılmadı");

  try {
    const { connection } = chain();
    const faucet = parseSecretKey(process.env.FAUCET_SECRET_KEY, "FAUCET_SECRET_KEY");
    const { mint } = trusted();
    const user = new PublicKey(wallet);
    const ata = getAssociatedTokenAddressSync(mint, user);

    const tokens = await getAccount(connection, ata, "confirmed").then(
      (a) => Number(a.amount),
      () => 0
    );
    const sol = await connection.getBalance(user, "confirmed");
    const tx = new Transaction();
    if (tokens < TOP_UP_BELOW) {
      tx.add(createAssociatedTokenAccountIdempotentInstruction(faucet.publicKey, ata, user, mint));
      tx.add(createMintToInstruction(mint, ata, faucet.publicKey, TOP_UP_TO - tokens));
    }
    if (sol < SOL_BELOW) {
      tx.add(SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: user, lamports: SOL_GIFT }));
    }
    if (!tx.instructions.length) return fail(429, "Bakiyen yeterli, şimdilik test parası gerekmiyor");

    const signature = await connection.sendTransaction(tx, [faucet]);
    const latest = await connection.getLatestBlockhash("confirmed");
    await connection.confirmTransaction({ signature, ...latest }, "confirmed");
    return json({ signature, tokens: tokens < TOP_UP_BELOW, sol: sol < SOL_BELOW });
  } catch (e) {
    console.error("POST /api/faucet", e);
    return fail(502, "Test parası gönderilemedi, biraz sonra tekrar dene");
  }
}
