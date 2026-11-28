import { AnchorProvider, Program, type Wallet } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";
import idl from "@/idl/kept.json";
import type { Kept } from "@/idl/kept";

export const PROGRAM_ID = new PublicKey(idl.address);

/** Typed client for the Kept program. Without a wallet it can only read. */
export function keptProgram(connection: Connection, wallet?: Wallet): Program<Kept> {
  const readOnly: Wallet = {
    publicKey: PublicKey.default,
    signTransaction: () => Promise.reject(new Error("read-only")),
    signAllTransactions: () => Promise.reject(new Error("read-only")),
  } as unknown as Wallet;
  const provider = new AnchorProvider(connection, wallet ?? readOnly, { commitment: "confirmed" });
  return new Program<Kept>(idl as Kept, provider);
}
