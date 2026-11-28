import { createAssociatedTokenAccountIdempotentInstruction, getAccount, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey, Transaction } from "@solana/web3.js";
import type { NextRequest } from "next/server";
import { actionError, actionJson, preflight } from "@/lib/actions";
import { chain, groupDetail, trusted } from "@/lib/chain";
import { chainNow, memberAddress } from "@/lib/checkin-tx";
import { usdc } from "@/lib/format";
import { parseWallet } from "@/lib/http";
import { PROGRAM_ID } from "@/lib/program";

/** Solana Action (Blink) for joining a group (SPEC §4 "Blinks"). */

export const OPTIONS = preflight;

const site = (request: NextRequest) => request.nextUrl.origin;

/** Servers run in UTC; the audience reads Turkish time. */
const istanbul = (unix: number) =>
  `${new Date(unix * 1000).toLocaleString("en-GB", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })} (Istanbul time)`;

export async function GET(request: NextRequest, ctx: RouteContext<"/api/actions/join/[group]">) {
  const code = request.nextUrl.searchParams.get("code");
  const address = parseWallet((await ctx.params).group);
  if (!address) return actionError(400, "Invalid group address");
  try {
    const detail = await groupDetail(new PublicKey(address));
    if (!detail) return actionError(404, "Group not found");
    const g = detail.group;
    const now = await chainNow();
    const base = `${site(request)}/api/actions/join/${address}`;
    const closed = now >= g.startTs ? "The group has started; joining is closed" : g.memberCount >= g.maxMembers ? "The group is full" : null;
    const label = `Join · ${usdc(g.entryAmount)}`;
    return actionJson({
      type: "action",
      icon: `${site(request)}/blink-icon.png`,
      title: `Kept · ${g.title}`,
      description:
        `${g.task}. Entry ${usdc(g.entryAmount)}, pot ${usdc(g.totalDeposited)}, ${g.memberCount}/${g.maxMembers} members. ` +
        `Starts ${istanbul(g.startTs)}. Those who reach the goal split the pot. Runs on devnet test USDC.`,
      label,
      ...(closed ? { disabled: true, error: { message: closed } } : {}),
      links: {
        actions:
          g.isPublic || code
            ? [{ type: "transaction", label, href: code ? `${base}?code=${encodeURIComponent(code)}` : base }]
            : [{
                type: "transaction",
                label,
                href: `${base}?code={code}`,
                parameters: [{ name: "code", label: "Davet kodu", required: true }],
              }],
      },
    });
  } catch (e) {
    console.error("action GET", e);
    return actionError(502, "Could not load the group, try again");
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/actions/join/[group]">) {
  const code = request.nextUrl.searchParams.get("code");
  const address = parseWallet((await ctx.params).group);
  const body = (await request.json().catch(() => null)) as { account?: unknown } | null;
  const account = parseWallet(body?.account);
  if (!address || !account) return actionError(400, "Invalid request");
  try {
    const { connection, program } = chain();
    const group = new PublicKey(address);
    const user = new PublicKey(account);
    const detail = await groupDetail(group);
    if (!detail) return actionError(404, "Group not found");
    const g = detail.group;
    if ((await chainNow()) >= g.startTs) return actionError(400, "The group has started; joining is closed");
    if (g.memberCount >= g.maxMembers) return actionError(400, "The group is full");
    const { mint, moderator } = trusted();
    if (user.equals(moderator)) return actionError(400, "The moderator wallet can't join groups");
    if (!g.isPublic && !code) return actionError(400, "Davet kodu gerekli");
    if (await connection.getAccountInfo(memberAddress(group, user))) return actionError(400, "You already joined this group");

    const userToken = getAssociatedTokenAddressSync(mint, user);
    const balance = await getAccount(connection, userToken, "confirmed").then((a) => Number(a.amount), () => 0);
    if (balance < g.entryAmount) {
      return actionError(400, `Not enough test USDC. Get free test USDC at ${site(request)}/profile.`);
    }

    const vault = PublicKey.findProgramAddressSync([Buffer.from("vault"), group.toBuffer()], PROGRAM_ID)[0];
    const join = await program.methods
      .joinGroup(g.isPublic ? null : code)
      .accountsPartial({ user, group, member: memberAddress(group, user), userToken, vault, tokenProgram: TOKEN_PROGRAM_ID })
      .instruction();
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    const tx = new Transaction({ feePayer: user, blockhash, lastValidBlockHeight }).add(
      createAssociatedTokenAccountIdempotentInstruction(user, userToken, user, mint),
      join
    );
    return actionJson({
      type: "transaction",
      transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
      message: `You joined ${g.title}. Post your daily photo at ${site(request)}/g/${address}.`,
    });
  } catch (e) {
    console.error("action POST", e);
    return actionError(500, "Could not prepare the transaction, try again");
  }
}
