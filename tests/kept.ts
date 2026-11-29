import * as anchor from "@anchor-lang/core";
import { BN, Program } from "@anchor-lang/core";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  SYSVAR_CLOCK_PUBKEY,
  Transaction,
} from "@solana/web3.js";
import { assert } from "chai";
import { createHash, randomBytes } from "crypto";
import type { Kept } from "../target/types/kept";

// One commitment everywhere, so a write is visible to the read that follows it.
const COMMITMENT = "confirmed" as const;
const env = anchor.AnchorProvider.env();
const provider = new anchor.AnchorProvider(
  new Connection(env.connection.rpcEndpoint, COMMITMENT),
  env.wallet,
  { commitment: COMMITMENT, preflightCommitment: COMMITMENT }
);
anchor.setProvider(provider);
const program = anchor.workspace.kept as Program<Kept>;
const connection = provider.connection;
const payer = (provider.wallet as anchor.Wallet).payer;

/** Entries are native SOL (lamports). */
const ENTRY = 5_000_000;
const attestor = Keypair.generate();
const moderator = Keypair.generate();
let nextGroupId = 1;

type User = { kp: Keypair };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const u32le = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const pda = (...seeds: (Buffer | Uint8Array)[]) =>
  PublicKey.findProgramAddressSync(seeds, program.programId)[0];

/** The validator clock, which can drift from the local one. */
async function chainNow(): Promise<number> {
  const info = await connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY, COMMITMENT);
  return Number(info!.data.readBigInt64LE(32));
}

async function waitUntil(ts: number) {
  while ((await chainNow()) < ts) await sleep(250);
}

async function expectError(action: Promise<unknown>, pattern: RegExp) {
  try {
    await action;
  } catch (e: any) {
    const text = [e?.error?.errorCode?.code, e?.message, ...(e?.logs ?? [])].join("\n");
    assert.match(text, pattern);
    return;
  }
  assert.fail(`expected failure matching ${pattern}`);
}

async function newUsers(count: number): Promise<User[]> {
  const kps = Array.from({ length: count }, () => Keypair.generate());
  const tx = new Transaction().add(
    ...kps.map((kp) =>
      SystemProgram.transfer({
        fromPubkey: payer.publicKey,
        toPubkey: kp.publicKey,
        lamports: LAMPORTS_PER_SOL,
      })
    )
  );
  await provider.sendAndConfirm(tx);
  return kps.map((kp) => ({ kp }));
}

type GroupOpts = {
  startIn?: number;
  dayLength: number;
  totalDays?: number;
  required?: number;
  maxMembers?: number;
  entry?: number;
  /** Private group: the invite keypair whose public key goes on-chain. */
  invite?: Keypair;
};

type Group = {
  key: PublicKey;
  vault: PublicKey;
  startTs: number;
  dayLength: number;
  totalDays: number;
};

async function createGroup(o: GroupOpts): Promise<Group> {
  const id = new BN(nextGroupId++);
  const creator = payer.publicKey;
  const key = pda(Buffer.from("group"), creator.toBuffer(), id.toArrayLike(Buffer, "le", 8));
  const vault = pda(Buffer.from("vault"), key.toBuffer());
  const startTs = (await chainNow()) + (o.startIn ?? 10);
  const totalDays = o.totalDays ?? 1;
  const inviteHash = o.invite
    ? [...o.invite.publicKey.toBytes()]
    : new Array(32).fill(0);
  await program.methods
    .createGroup(
      id,
      new BN(o.entry ?? ENTRY),
      new BN(startTs),
      new BN(o.dayLength),
      totalDays,
      o.required ?? 1,
      o.maxMembers ?? 10,
      !o.invite,
      inviteHash,
      attestor.publicKey,
      moderator.publicKey,
      new Array(32).fill(0)
    )
    .accountsPartial({ creator, group: key })
    .rpc();
  return { key, vault, startTs, dayLength: o.dayLength, totalDays };
}

const memberPda = (g: Group, u: User) =>
  pda(Buffer.from("member"), g.key.toBuffer(), u.kp.publicKey.toBuffer());
const checkinPda = (g: Group, u: User, day: number) =>
  pda(Buffer.from("checkin"), memberPda(g, u).toBuffer(), u32le(day));

const join = (g: Group, u: User, invite: Keypair | null = null) =>
  program.methods
    .joinGroup()
    .accountsPartial({
      user: u.kp.publicKey,
      group: g.key,
      member: memberPda(g, u),
      vault: g.vault,
      invite: invite ? invite.publicKey : null,
    })
    .signers(invite ? [u.kp, invite] : [u.kp])
    .rpc();

const checkinBuilder = (g: Group, u: User, day: number, signer: PublicKey) =>
  program.methods.submitCheckin(day, [...randomBytes(32)]).accountsPartial({
    user: u.kp.publicKey,
    attestor: signer,
    group: g.key,
    member: memberPda(g, u),
    checkin: checkinPda(g, u, day),
  });

const checkin = (g: Group, u: User, day: number, signer: Keypair = attestor) =>
  checkinBuilder(g, u, day, signer.publicKey).signers([u.kp, signer]).rpc();

const flag = (g: Group, flagger: User, owner: User, day = 0) => {
  const target = checkinPda(g, owner, day);
  return program.methods
    .flagCheckin()
    .accountsPartial({
      flagger: flagger.kp.publicKey,
      group: g.key,
      flaggerMember: memberPda(g, flagger),
      ownerMember: memberPda(g, owner),
      checkin: target,
      flag: pda(Buffer.from("flag"), target.toBuffer(), flagger.kp.publicKey.toBuffer()),
    })
    .signers([flagger.kp])
    .rpc();
};

const resolve = (
  g: Group,
  owner: User,
  reject: boolean,
  signer: Keypair = moderator,
  day = 0
) =>
  program.methods
    .resolveDispute(reject)
    .accountsPartial({
      moderator: signer.publicKey,
      group: g.key,
      ownerMember: memberPda(g, owner),
      checkin: checkinPda(g, owner, day),
    })
    .signers([signer])
    .rpc();

const claim = (g: Group, u: User) =>
  program.methods
    .claim()
    .accountsPartial({
      user: u.kp.publicKey,
      group: g.key,
      member: memberPda(g, u),
      vault: g.vault,
    })
    .signers([u.kp])
    .rpc();

const claimOpens = (g: Group) => g.startTs + g.totalDays * g.dayLength + 2 * g.dayLength;
const balance = (key: PublicKey) => connection.getBalance(key, COMMITMENT);
/** Lamports a claim paid out to the user. The provider wallet pays the fee, so this is exact. */
async function claimReceived(g: Group, u: User): Promise<number> {
  const before = await balance(u.kp.publicKey);
  await claim(g, u);
  return (await balance(u.kp.publicKey)) - before;
}
const groupState = (g: Group) => program.account.group.fetch(g.key);
const memberState = (g: Group, u: User) => program.account.member.fetch(memberPda(g, u));
const checkinState = (g: Group, u: User) => program.account.checkin.fetch(checkinPda(g, u, 0));


describe("create_group", () => {
  it("rejects invalid parameters", async () => {
    const bad: GroupOpts[] = [
      { dayLength: 5, entry: 0 },
      { dayLength: 5, startIn: -5 },
      { dayLength: 0 },
      { dayLength: 5, totalDays: 0 },
      { dayLength: 5, required: 0 },
      { dayLength: 5, totalDays: 1, required: 2 },
      { dayLength: 5, maxMembers: 1 },
    ];
    for (const o of bad) await expectError(createGroup(o), /InvalidParams/);
  });
});

describe("payout, check-in rules and claim", () => {
  let g: Group;
  let a: User, b: User, c: User, extra: User;

  before(async () => {
    [a, b, c, extra] = await newUsers(4);
    g = await createGroup({ dayLength: 6, totalDays: 2, required: 2, maxMembers: 3 });
    await Promise.all([a, b, c].map((u) => join(g, u)));
  });

  it("holds every entry fee in the vault", async () => {
    assert.equal(await balance(g.vault), 3 * ENTRY);
    assert.equal((await groupState(g)).memberCount, 3);
  });

  it("refuses a fourth member when full", async () => {
    await expectError(join(g, extra), /GroupFull/);
  });

  it("refuses a check-in before the start", async () => {
    await expectError(checkin(g, a, 0), /GroupNotStarted/);
  });

  it("refuses a missing or wrong attestor signature", async () => {
    await waitUntil(g.startTs);
    await expectError(
      checkinBuilder(g, a, 0, attestor.publicKey).signers([a.kp]).rpc(),
      /Signature verification failed|Missing signature/i
    );
    await expectError(checkin(g, a, 0, Keypair.generate()), /InvalidAttestor/);
  });

  it("refuses the wrong day", async () => {
    await expectError(checkin(g, a, 1), /WrongDay/);
  });

  it("accepts one check-in per day only", async () => {
    await Promise.all([a, b, c].map((u) => checkin(g, u, 0)));
    await expectError(checkin(g, a, 0), /already in use/);
    assert.equal((await memberState(g, a)).checkinCount, 1);
  });

  it("completes the two members who reach the target", async () => {
    await waitUntil(g.startTs + g.dayLength);
    await Promise.all([a, b].map((u) => checkin(g, u, 1)));
    assert.equal((await groupState(g)).completedCount, 2);
    assert.isTrue((await memberState(g, a)).completed);
    assert.isFalse((await memberState(g, c)).completed);
  });

  it("refuses check-ins after the end", async () => {
    await waitUntil(g.startTs + 2 * g.dayLength);
    await expectError(checkin(g, c, 2), /ChallengeEnded/);
  });

  it("keeps claims closed until the last decision deadline", async () => {
    await expectError(claim(g, a), /ClaimNotOpen/);
  });

  it("pays each winner 1.5 entries and the loser nothing", async () => {
    await waitUntil(claimOpens(g));
    await expectError(claim(g, c), /NotEligible/);
    assert.equal(await claimReceived(g, a), (3 * ENTRY) / 2);
    assert.equal(await claimReceived(g, b), (3 * ENTRY) / 2);
    assert.equal(await balance(g.vault), 0);
  });

  it("refuses a second claim", async () => {
    // A fresh blockhash keeps this from being treated as the same transaction.
    const first = (await connection.getLatestBlockhash()).blockhash;
    while ((await connection.getLatestBlockhash()).blockhash === first) await sleep(250);
    await expectError(claim(g, a), /AlreadyClaimed/);
  });
});

describe("refund when nobody completes", () => {
  it("returns every entry fee", async () => {
    const users = await newUsers(2);
    const g = await createGroup({ dayLength: 3 });
    await Promise.all(users.map((u) => join(g, u)));
    await waitUntil(claimOpens(g));
    for (const u of users) {
      assert.equal(await claimReceived(g, u), ENTRY);
    }
    assert.equal(await balance(g.vault), 0);
  });
});

describe("joining", () => {
  it("needs the invite keypair's signature to join a private group", async () => {
    const [u] = await newUsers(1);
    const invite = Keypair.generate();
    const g = await createGroup({ dayLength: 5, startIn: 30, invite });
    await expectError(join(g, u), /InvalidInviteCode/);
    await expectError(join(g, u, Keypair.generate()), /InvalidInviteCode/);
    const sig = await join(g, u, invite);
    assert.equal((await groupState(g)).memberCount, 1);
    // Only the invite's public key and a signature are on-chain, never the secret.
    const tx = await connection.getTransaction(sig, { commitment: COMMITMENT, maxSupportedTransactionVersion: 0 });
    assert.notInclude(JSON.stringify(tx), Buffer.from(invite.secretKey).toString("base64"));
  });

  it("refuses the moderator", async () => {
    const [u] = await newUsers(1);
    const g = await createGroup({ dayLength: 5, startIn: 30 });
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: payer.publicKey,
        toPubkey: moderator.publicKey,
        lamports: LAMPORTS_PER_SOL,
      })
    );
    await provider.sendAndConfirm(tx);
    await expectError(join(g, { kp: moderator }), /ModeratorCannotJoin/);
    await join(g, u);
  });

  it("refuses joining after the start", async () => {
    const [u] = await newUsers(1);
    const g = await createGroup({ dayLength: 5, startIn: 3 });
    await waitUntil(g.startTs);
    await expectError(join(g, u), /GroupAlreadyStarted/);
  });
});

describe("flags and moderator", () => {
  let g: Group;
  let rejected: User, approved: User, ignored: User, other: User;

  before(async () => {
    [rejected, approved, ignored, other] = await newUsers(4);
    g = await createGroup({ dayLength: 12 });
    await Promise.all([rejected, approved, ignored, other].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await Promise.all([rejected, approved, ignored].map((u) => checkin(g, u, 0)));
  });

  it("does not let a member flag their own check-in", async () => {
    await expectError(flag(g, rejected, rejected), /CannotFlagOwnCheckin/);
  });

  it("does not dispute on one flag, and refuses a ruling then", async () => {
    await flag(g, approved, rejected);
    assert.isFalse((await checkinState(g, rejected)).disputed);
    await expectError(resolve(g, rejected, true), /NotDisputed/);
  });

  it("disputes on a majority without changing counters", async () => {
    await flag(g, ignored, rejected);
    await Promise.all([
      flag(g, rejected, approved),
      flag(g, other, approved),
      flag(g, rejected, ignored),
      flag(g, other, ignored),
    ]);
    for (const u of [rejected, approved, ignored]) {
      const c = await checkinState(g, u);
      assert.isTrue(c.disputed);
      assert.isFalse(c.rejected);
    }
    assert.equal((await groupState(g)).completedCount, 3);
  });

  it("refuses more flags once disputed", async () => {
    await expectError(flag(g, other, rejected), /AlreadyDisputed/);
  });

  it("only lets the moderator rule", async () => {
    await expectError(resolve(g, rejected, true, other.kp), /InvalidModerator/);
  });

  it("rolls counters back when the moderator rejects", async () => {
    await resolve(g, rejected, true);
    assert.isTrue((await checkinState(g, rejected)).rejected);
    const m = await memberState(g, rejected);
    assert.equal(m.checkinCount, 0);
    assert.isFalse(m.completed);
    assert.equal((await groupState(g)).completedCount, 2);
  });

  it("keeps the check-in when the moderator approves", async () => {
    await resolve(g, approved, false);
    const c = await checkinState(g, approved);
    assert.isTrue(c.resolved);
    assert.isFalse(c.rejected);
    assert.equal((await groupState(g)).completedCount, 2);
  });

  it("refuses a second ruling", async () => {
    await expectError(resolve(g, approved, true), /AlreadyResolved/);
  });

  it("refuses a ruling after the deadline, so the check-in stays valid", async () => {
    const c = await checkinState(g, ignored);
    await waitUntil(c.submittedTs.toNumber() + 2 * g.dayLength);
    await expectError(resolve(g, ignored, true), /DecisionWindowClosed/);
    assert.isTrue((await memberState(g, ignored)).completed);
  });

  it("pays only the members who are still completed", async () => {
    await waitUntil(claimOpens(g));
    await expectError(claim(g, rejected), /NotEligible/);
    assert.equal(await claimReceived(g, approved), 2 * ENTRY);
    assert.equal(await claimReceived(g, ignored), 2 * ENTRY);
    assert.equal(await balance(g.vault), 0);
  });
});

describe("SOL rounding", () => {
  it("gives the last winner the remainder and empties the vault", async () => {
    const [a, b, c] = await newUsers(3);
    const entry = 5_000_001;
    const g = await createGroup({ dayLength: 4, entry });
    await Promise.all([a, b, c].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await Promise.all([a, b].map((u) => checkin(g, u, 0)));
    await waitUntil(claimOpens(g));
    const share = Math.floor((3 * entry) / 2);
    assert.equal(await claimReceived(g, a), share);
    assert.equal(await claimReceived(g, b), 3 * entry - share);
    assert.equal(await balance(g.vault), 0);
  });

  it("rejects an entry below the vault's rent-exempt minimum", async () => {
    await expectError(createGroup({ dayLength: 5, entry: 1_000 }), /InvalidParams/);
  });
});

const cancel = (g: Group, signer: Keypair = payer) =>
  program.methods.cancelGroup().accountsPartial({ creator: signer.publicKey, group: g.key }).signers(signer === payer ? [] : [signer]).rpc();

const closeMember = (g: Group, u: User, checkinDays: number[] = []) =>
  program.methods
    .closeMember()
    .accountsPartial({ user: u.kp.publicKey, group: g.key, member: memberPda(g, u) })
    .remainingAccounts(checkinDays.map((d) => ({ pubkey: checkinPda(g, u, d), isSigner: false, isWritable: true })))
    .signers([u.kp])
    .rpc();

const closeGroup = (g: Group) =>
  program.methods.closeGroup().accountsPartial({ creator: payer.publicKey, group: g.key, vault: g.vault }).rpc();

describe("cancel before the start", () => {
  it("lets only the creator cancel, then refunds every entry", async () => {
    const users = await newUsers(2);
    const g = await createGroup({ dayLength: 5, startIn: 40 });
    await Promise.all(users.map((u) => join(g, u)));
    await expectError(cancel(g, users[0].kp), /has_one|ConstraintHasOne|2001/);
    await cancel(g);
    assert.equal((await groupState(g)).requiredCheckins, 0);
    await expectError(join(g, (await newUsers(1))[0]), /GroupAlreadyStarted/);
    await expectError(checkin(g, users[0], 0), /ChallengeEnded/);
    for (const u of users) assert.equal(await claimReceived(g, u), ENTRY);
    assert.equal(await balance(g.vault), 0);
  });

  it("refuses to cancel after the start", async () => {
    const g = await createGroup({ dayLength: 5, startIn: 3 });
    await waitUntil(g.startTs);
    await expectError(cancel(g), /GroupAlreadyStarted/);
  });
});

describe("closing accounts", () => {
  it("returns rent to members and the creator once everything is settled", async () => {
    const [a, b] = await newUsers(2);
    const g = await createGroup({ dayLength: 4 });
    await Promise.all([a, b].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await checkin(g, a, 0);
    await waitUntil(claimOpens(g));

    // a won: must claim before closing. b lost: can close straight away.
    await expectError(closeMember(g, a, [0]), /ClaimFirst/);
    await expectError(closeGroup(g), /MembersRemain/);
    await claim(g, a);
    const before = await balance(a.kp.publicKey);
    await closeMember(g, a, [0]);
    assert.isAbove(await balance(a.kp.publicKey), before);
    assert.isNull(await connection.getAccountInfo(memberPda(g, a), COMMITMENT));
    assert.isNull(await connection.getAccountInfo(checkinPda(g, a, 0), COMMITMENT));
    await closeMember(g, b);
    assert.equal((await groupState(g)).memberCount, 0);

    await closeGroup(g);
    assert.isNull(await connection.getAccountInfo(g.key, COMMITMENT));
  });

  it("refuses to close another member's check-in", async () => {
    const [a, b] = await newUsers(2);
    const g = await createGroup({ dayLength: 4 });
    await Promise.all([a, b].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await checkin(g, a, 0);
    await waitUntil(claimOpens(g));
    // b has nothing to claim (a completed), but may not close a's check-in.
    await expectError(
      program.methods.closeMember().accountsPartial({ user: b.kp.publicKey, group: g.key, member: memberPda(g, b) })
        .remainingAccounts([{ pubkey: checkinPda(g, a, 0), isSigner: false, isWritable: true }])
        .signers([b.kp]).rpc(),
      /NotAMember/
    );
  });

  it("keeps member accounts open before claims open", async () => {
    const [a] = await newUsers(1);
    const g = await createGroup({ dayLength: 5, startIn: 30 });
    await join(g, a);
    await expectError(closeMember(g, a), /ClaimNotOpen/);
  });
});

describe("closing flags", () => {
  it("returns a flag's rent after claims open, only for this group's check-ins", async () => {
    const [a, b, c] = await newUsers(3);
    const g = await createGroup({ dayLength: 6 });
    await Promise.all([a, b, c].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await checkin(g, a, 0);
    await flag(g, b, a);
    const flagKey = pda(Buffer.from("flag"), checkinPda(g, a, 0).toBuffer(), b.kp.publicKey.toBuffer());
    const closeFlag = (owner: User, day = 0) =>
      program.methods.closeFlag(owner.kp.publicKey, day)
        .accountsPartial({ flagger: b.kp.publicKey, group: g.key, flag: flagKey })
        .signers([b.kp]).rpc();
    await expectError(closeFlag(a), /ClaimNotOpen/);
    await waitUntil(claimOpens(g));
    await expectError(closeFlag(c), /NotAMember/);
    await closeFlag(a);
    assert.isNull(await connection.getAccountInfo(flagKey, COMMITMENT));
  });
});

describe("large groups", () => {
  it("disputes on the fifth flag without a majority", async () => {
    const [owner, ...voters] = await newUsers(11);
    const g = await createGroup({ dayLength: 20, startIn: 25, maxMembers: 11 });
    await Promise.all([owner, ...voters].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await checkin(g, owner, 0);

    await Promise.all(voters.slice(0, 4).map((u) => flag(g, u, owner)));
    const before = await checkinState(g, owner);
    assert.equal(before.flagCount, 4);
    assert.isFalse(before.disputed);

    // 5 of 10 voters is exactly half, so only the cap can open the dispute.
    await flag(g, voters[4], owner);
    const after = await checkinState(g, owner);
    assert.isTrue(after.disputed);
    assert.isFalse(after.rejected);
    await expectError(flag(g, voters[5], owner), /AlreadyDisputed/);
  });
});

describe("small groups and the flag window", () => {
  it("cannot dispute with a single flag in a two-member group", async () => {
    const [a, b] = await newUsers(2);
    const g = await createGroup({ dayLength: 8 });
    await Promise.all([a, b].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await checkin(g, a, 0);
    await flag(g, b, a);
    const c = await checkinState(g, a);
    assert.equal(c.flagCount, 1);
    assert.isFalse(c.disputed);
  });

  it("closes the flag window after one day length", async () => {
    const [a, b] = await newUsers(2);
    const g = await createGroup({ dayLength: 4 });
    await Promise.all([a, b].map((u) => join(g, u)));
    await waitUntil(g.startTs);
    await checkin(g, a, 0);
    const c = await checkinState(g, a);
    await waitUntil(c.submittedTs.toNumber() + g.dayLength + 1);
    await expectError(flag(g, b, a), /FlagWindowClosed/);
  });
});
