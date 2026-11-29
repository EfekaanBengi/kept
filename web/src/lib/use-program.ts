"use client";

import type { Wallet } from "@anchor-lang/core";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useMemo } from "react";
import { keptProgram, PROGRAM_ID } from "./program";

/** Program client signed by the connected wallet, or null when no wallet is connected. */
export function useKeptProgram() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  return useMemo(
    () => (wallet ? keptProgram(connection, wallet as unknown as Wallet) : null),
    [connection, wallet]
  );
}

export const pda = (...seeds: Buffer[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];

export const memberPda = (group: PublicKey, user: PublicKey) =>
  pda(Buffer.from("member"), group.toBuffer(), user.toBuffer());

export const vaultPda = (group: PublicKey) => pda(Buffer.from("vault"), group.toBuffer());

export const MODERATOR = process.env.NEXT_PUBLIC_MODERATOR_PUBKEY ?? "";
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export async function sha256(text: string): Promise<number[]> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)];
}

export const checkinPda = (member: PublicKey, day: number) => {
  const d = Buffer.alloc(4);
  d.writeUInt32LE(day);
  return pda(Buffer.from("checkin"), member.toBuffer(), d);
};

export const hexToBytes = (hex: string) => hex.match(/../g)!.map((b) => parseInt(b, 16));

/** Invite codes are shared, so keep them easy to read and type (12 chars, ~59 bits). */
export function newInviteCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

const inviteKey = (group: string) => `kept:invite:${group}`;
export function saveInvite(group: string, code: string) {
  try {
    localStorage.setItem(inviteKey(group), code);
  } catch {}
}
export function loadInvite(group: string): string | null {
  try {
    return localStorage.getItem(inviteKey(group));
  } catch {
    return null;
  }
}
