import { PublicKey } from "@solana/web3.js";
import type { NextRequest } from "next/server";
import { publicGroups, walletGroups } from "@/lib/chain";
import { fail, json } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";

export async function GET(request: NextRequest) {
  // Read the query before the try block: reading it ends prerendering, and that
  // signal must not be caught below.
  const mine = request.nextUrl.searchParams.get("mine") === "true";
  try {
    if (mine) {
      const wallet = await getSessionWallet();
      if (!wallet) return fail(401, "Giriş yapılmadı");
      return json(await walletGroups(new PublicKey(wallet)));
    }
    return json({ groups: await publicGroups() });
  } catch (e) {
    console.error("GET /api/groups", e);
    return fail(502, "Gruplar okunamadı, biraz sonra tekrar dene");
  }
}
