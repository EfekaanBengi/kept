import { PublicKey } from "@solana/web3.js";
import { groupDetail } from "@/lib/chain";
import { fail, json, parseWallet } from "@/lib/http";

export async function GET(_request: Request, ctx: RouteContext<"/api/groups/[group]">) {
  const address = parseWallet((await ctx.params).group);
  if (!address) return fail(400, "Invalid group address");
  try {
    const detail = await groupDetail(new PublicKey(address));
    if (!detail) return fail(404, "Group not found");
    return json(detail);
  } catch (e) {
    console.error("GET /api/groups/[group]", e);
    return fail(502, "Could not load the group, try again shortly");
  }
}
