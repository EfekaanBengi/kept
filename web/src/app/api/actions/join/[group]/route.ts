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
  `${new Date(unix * 1000).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })} (TSİ)`;

export async function GET(request: NextRequest, ctx: RouteContext<"/api/actions/join/[group]">) {
  const code = request.nextUrl.searchParams.get("code");
  const address = parseWallet((await ctx.params).group);
  if (!address) return actionError(400, "Geçersiz grup adresi");
  try {
    const detail = await groupDetail(new PublicKey(address));
    if (!detail) return actionError(404, "Grup bulunamadı");
    const g = detail.group;
    const now = await chainNow();
    const base = `${site(request)}/api/actions/join/${address}`;
    const closed = now >= g.startTs ? "Grup başladı, artık katılınamaz" : g.memberCount >= g.maxMembers ? "Grup dolu" : null;
    const label = `Katıl · ${usdc(g.entryAmount)}`;
    return actionJson({
      type: "action",
      icon: `${site(request)}/blink-icon.png`,
      title: `Kept · ${g.title}`,
      description:
        `${g.task}. Giriş ${usdc(g.entryAmount)}, pot ${usdc(g.totalDeposited)}, ${g.memberCount}/${g.maxMembers} üye. ` +
        `Başlangıç ${istanbul(g.startTs)}. Hedefi tutturanlar potu paylaşır. Devnet test USDC ile çalışır.`,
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
    return actionError(502, "Grup okunamadı, tekrar dene");
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/actions/join/[group]">) {
  const code = request.nextUrl.searchParams.get("code");
  const address = parseWallet((await ctx.params).group);
  const body = (await request.json().catch(() => null)) as { account?: unknown } | null;
  const account = parseWallet(body?.account);
  if (!address || !account) return actionError(400, "Geçersiz istek");
  try {
    const { connection, program } = chain();
    const group = new PublicKey(address);
    const user = new PublicKey(account);
    const detail = await groupDetail(group);
    if (!detail) return actionError(404, "Grup bulunamadı");
    const g = detail.group;
    if ((await chainNow()) >= g.startTs) return actionError(400, "Grup başladı, artık katılınamaz");
    if (g.memberCount >= g.maxMembers) return actionError(400, "Grup dolu");
    const { mint, moderator } = trusted();
    if (user.equals(moderator)) return actionError(400, "Moderatör cüzdanı gruplara katılamaz");
    if (!g.isPublic && !code) return actionError(400, "Davet kodu gerekli");
    if (await connection.getAccountInfo(memberAddress(group, user))) return actionError(400, "Bu gruba zaten katıldın");

    const userToken = getAssociatedTokenAddressSync(mint, user);
    const balance = await getAccount(connection, userToken, "confirmed").then((a) => Number(a.amount), () => 0);
    if (balance < g.entryAmount) {
      return actionError(400, `Yeterli test USDC yok. ${site(request)}/profile adresinden ücretsiz test USDC alabilirsin.`);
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
      message: `${g.title} grubuna katıldın. Her gün fotoğrafını ${site(request)}/g/${address} adresinden at.`,
    });
  } catch (e) {
    console.error("action POST", e);
    return actionError(500, "İşlem hazırlanamadı, tekrar dene");
  }
}
