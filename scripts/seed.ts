/**
 * Demo data (SPEC §6): mock USDC, three demo wallets, a results group and a live group.
 *
 *   npx tsx scripts/seed.ts              both groups
 *   npx tsx scripts/seed.ts --live-only  a fresh live group only
 */
import * as anchor from "@anchor-lang/core";
import { BN, Program } from "@anchor-lang/core";
import {
  AuthorityType,
  createMint,
  setAuthority,
  getAccount,
  getMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  sendAndConfirmTransaction,
  SystemProgram,
  SYSVAR_CLOCK_PUBKEY,
  Transaction,
} from "@solana/web3.js";
import { createHash, randomBytes } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { homedir } from "os";
import { parseEnv } from "util";
import { join } from "path";
import idl from "../target/idl/kept.json";
import type { Kept } from "../target/types/kept";

const ROOT = join(__dirname, "..");
const KEYS = join(ROOT, "keys");
const COMMITMENT = "confirmed" as const;
const OPTIONS = { commitment: COMMITMENT, preflightCommitment: COMMITMENT };

const DECIMALS = 6;
const UNIT = 10 ** DECIMALS;
const ENTRY = 5 * UNIT;
const DEMO_TOKENS = 100 * UNIT;
const MIN_SOL = 0.02 * LAMPORTS_PER_SOL;
const TARGET_SOL = 0.05 * LAMPORTS_PER_SOL;
const FAUCET_MIN_SOL = 0.2 * LAMPORTS_PER_SOL;
const FAUCET_TARGET_SOL = 0.5 * LAMPORTS_PER_SOL;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parseSecret(text: string): Keypair {
  const value = text.trim();
  const bytes = value.startsWith("[")
    ? Uint8Array.from(JSON.parse(value))
    : anchor.utils.bytes.bs58.decode(value);
  return Keypair.fromSecretKey(bytes);
}

const readKeypair = (path: string) => parseSecret(readFileSync(path, "utf8"));

/** Reuses keys/<name>.json so reruns keep the same addresses. */
function localKeypair(name: string): Keypair {
  const path = join(KEYS, `${name}.json`);
  if (existsSync(path)) return readKeypair(path);
  mkdirSync(KEYS, { recursive: true });
  const kp = Keypair.generate();
  writeFileSync(path, JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
  return kp;
}

/** Stores a group's title in Supabase so the web app can show it (skipped without credentials). */
async function saveMeta(row: Record<string, string | boolean>) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.warn("  SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY not set; the group will show without a title");
    return;
  }
  const res = await fetch(`${url}/rest/v1/group_meta`, {
    method: "POST",
    headers: {
      apikey: key,
      "content-type": "application/json",
      prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`saving group metadata failed: ${res.status} ${await res.text()}`);
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set (see .env.example)`);
  return value;
}

async function main() {
  const envFile = join(ROOT, ".env");
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  // Supabase credentials live with the web app.
  const webEnv = join(ROOT, "web", ".env.local");
  if (existsSync(webEnv)) {
    for (const [k, v] of Object.entries(parseEnv(readFileSync(webEnv, "utf8")))) {
      if (k.startsWith("SUPABASE_") && !process.env[k]) process.env[k] = v;
    }
  }

  const liveOnly = process.argv.includes("--live-only");
  const rpc = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
  const payer = readKeypair(
    process.env.ANCHOR_WALLET || join(homedir(), ".config", "solana", "id.json")
  );
  const attestor = parseSecret(requireEnv("ATTESTOR_SECRET_KEY"));
  const moderator = new PublicKey(requireEnv("MODERATOR_PUBKEY"));

  const connection = new Connection(rpc, {
    commitment: COMMITMENT,
    // Confirm over HTTP polling at a calm pace instead of many websocket retries.
    confirmTransactionInitialTimeout: 90_000,
  });
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(payer), OPTIONS);
  const program = new Program<Kept>(idl as Kept, provider);

  const deployed = await connection.getAccountInfo(program.programId);
  if (!deployed?.executable) throw new Error(`program ${program.programId} is not deployed on ${rpc}`);

  const wallets = [1, 2, 3].map((n) => localKeypair(`demo-${n}`));
  if (wallets.some((w) => w.publicKey.equals(moderator))) {
    throw new Error("the moderator cannot be one of the demo wallets");
  }

  // SOL for fees and account rent, sent from the deploy wallet (faucets are rate limited).
  for (const w of wallets) {
    const have = await connection.getBalance(w.publicKey);
    if (have >= MIN_SOL) continue;
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: payer.publicKey,
        toPubkey: w.publicKey,
        lamports: TARGET_SOL - have,
      })
    );
    await sendAndConfirmTransaction(connection, tx, [payer], OPTIONS);
  }

  // The faucet key holds the mint authority, so the web app can hand out test
  // USDC without ever seeing the deploy wallet (the program upgrade authority).
  const faucet = localKeypair("faucet");
  const mintKey = localKeypair("mint");
  if (!(await connection.getAccountInfo(mintKey.publicKey))) {
    await createMint(connection, payer, faucet.publicKey, null, DECIMALS, mintKey, OPTIONS);
  }
  const mintInfo = await getMint(connection, mintKey.publicKey, COMMITMENT);
  const mint = mintInfo.address;
  if (mintInfo.mintAuthority?.equals(payer.publicKey)) {
    await setAuthority(
      connection, payer, mint, payer, AuthorityType.MintTokens, faucet.publicKey, [], OPTIONS
    );
  } else if (!mintInfo.mintAuthority?.equals(faucet.publicKey)) {
    throw new Error("mint authority is neither the deploy wallet nor keys/faucet.json");
  }
  // The faucet pays fees for the test-token handouts in the web app.
  const faucetSol = await connection.getBalance(faucet.publicKey);
  if (faucetSol < FAUCET_MIN_SOL) {
    await sendAndConfirmTransaction(
      connection,
      new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: faucet.publicKey,
          lamports: FAUCET_TARGET_SOL - faucetSol,
        })
      ),
      [payer],
      OPTIONS
    );
  }

  const tokens: PublicKey[] = [];
  for (const w of wallets) {
    const ata = await getOrCreateAssociatedTokenAccount(
      connection, payer, mint, w.publicKey, false, COMMITMENT, OPTIONS
    );
    const have = Number((await getAccount(connection, ata.address, COMMITMENT)).amount);
    if (have < DEMO_TOKENS) {
      await mintTo(connection, payer, mint, ata.address, faucet, DEMO_TOKENS - have, [], OPTIONS);
    }
    tokens.push(ata.address);
  }

  const chainNow = async () => {
    const clock = await connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY, COMMITMENT);
    return Number(clock!.data.readBigInt64LE(32));
  };
  // Sleep for the remaining time instead of polling every second; the public
  // devnet RPC rate-limits busy clients (HTTP 429).
  const waitForChain = async (ts: number) => {
    for (let now = await chainNow(); now < ts; now = await chainNow()) {
      await sleep(Math.max(ts - now, 1) * 1000 + 500);
    }
  };
  const pda = (...seeds: Buffer[]) =>
    PublicKey.findProgramAddressSync(seeds, program.programId)[0];
  const memberOf = (group: PublicKey, user: PublicKey) =>
    pda(Buffer.from("member"), group.toBuffer(), user.toBuffer());

  let nextId = Date.now();
  async function createGroup(title: string, dayLength: number, startIn: number) {
    const id = new BN(nextId++);
    const group = pda(
      Buffer.from("group"), payer.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)
    );
    const vault = pda(Buffer.from("vault"), group.toBuffer());
    const startTs = (await chainNow()) + startIn;
    const task = "Her gün spor fotoğrafı";
    // Same JSON shape the web API hashes, so the stored title matches on-chain.
    const metadata = JSON.stringify({ title, task, category: "gym" });
    await saveMeta({
      group_pubkey: group.toBase58(), title, task, category: "gym", is_public: true,
      creator: payer.publicKey.toBase58(),
      metadata_hash: createHash("sha256").update(metadata).digest("hex"),
    });
    await program.methods
      .createGroup(
        id, new BN(ENTRY), new BN(startTs), new BN(dayLength),
        1, 1, 20, true, new Array(32).fill(0),
        attestor.publicKey, moderator,
        [...createHash("sha256").update(metadata).digest()]
      )
      .accountsPartial({
        creator: payer.publicKey, group, mint, vault, tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    return { group, vault, startTs, dayLength, metadata };
  }

  console.log(`RPC:        ${rpc}`);
  console.log(`Program:    ${program.programId}`);
  console.log(`Mock USDC:  ${mint}`);
  console.log(`Faucet:     ${faucet.publicKey}`);
  console.log(`Attestor:   ${attestor.publicKey}`);
  console.log(`Moderator:  ${moderator}`);
  wallets.forEach((w, i) => console.log(`Demo ${i + 1}:     ${w.publicKey}`));

  if (!liveOnly) {
    const results = await createGroup("Sonuç grubu", 60, 30);
    console.log(`\nResults group: ${results.group}`);
    for (const [i, w] of wallets.entries()) {
      if (i > 0) await sleep(400);
      await program.methods
        .joinGroup(null)
        .accountsPartial({
          user: w.publicKey, group: results.group,
          member: memberOf(results.group, w.publicKey),
          userToken: tokens[i], vault: results.vault, tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([w])
        .rpc();
    }
    console.log("  3 wallets joined; waiting for the start");
    await waitForChain(results.startTs);

    for (const w of wallets.slice(0, 2)) {
      const member = memberOf(results.group, w.publicKey);
      const day = Buffer.alloc(4);
      await program.methods
        .submitCheckin(0, [...randomBytes(32)])
        .accountsPartial({
          user: w.publicKey, attestor: attestor.publicKey, group: results.group, member,
          checkin: pda(Buffer.from("checkin"), member.toBuffer(), day),
        })
        .signers([w, attestor])
        .rpc();
    }
    const state = await program.account.group.fetch(results.group);
    const opens = results.startTs + 3 * results.dayLength;
    console.log(`  completed: ${state.completedCount} of ${state.memberCount}`);
    console.log(`  claim opens in ${opens - (await chainNow())} s (${new Date(opens * 1000).toISOString()})`);
  }

  const live = await createGroup("Canlı grup", 300, 90);
  console.log(`\nLive group:    ${live.group}`);
  console.log(`  join closes in ${live.startTs - (await chainNow())} s`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
