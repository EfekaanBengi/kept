import "server-only";
import { PublicKey, SYSVAR_CLOCK_PUBKEY, Transaction } from "@solana/web3.js";
import { chain, parseSecretKey } from "./chain";
import { PROGRAM_ID } from "./program";

const pda = (...seeds: Buffer[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
export const memberAddress = (group: PublicKey, user: PublicKey) =>
  pda(Buffer.from("member"), group.toBuffer(), user.toBuffer());
export const checkinAddress = (member: PublicKey, day: number) => {
  const d = Buffer.alloc(4);
  d.writeUInt32LE(day);
  return pda(Buffer.from("checkin"), member.toBuffer(), d);
};

/** Unix time from the cluster clock, which is what the program compares against. */
export async function chainNow(): Promise<number> {
  const info = await chain().connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY, "confirmed");
  if (!info) throw new Error("clock unavailable");
  return Number(info.data.readBigInt64LE(32));
}

/**
 * Builds submit_checkin with the user as fee payer and signs it as the attestor.
 * The user's wallet adds the last signature and the client sends it.
 */
export async function buildCheckinTx(group: PublicKey, user: PublicKey, day: number, sha256Hex: string): Promise<string> {
  const { connection, program } = chain();
  const attestor = parseSecretKey(process.env.ATTESTOR_SECRET_KEY, "ATTESTOR_SECRET_KEY");
  const member = memberAddress(group, user);
  const ix = await program.methods
    .submitCheckin(day, [...Buffer.from(sha256Hex, "hex")])
    .accountsPartial({
      user,
      attestor: attestor.publicKey,
      group,
      member,
      checkin: checkinAddress(member, day),
    })
    .instruction();
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: user, blockhash, lastValidBlockHeight }).add(ix);
  tx.partialSign(attestor);
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}
