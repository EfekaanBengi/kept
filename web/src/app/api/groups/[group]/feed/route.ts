import { groupFeed } from "@/lib/disputes";
import { fail, json, parseWallet } from "@/lib/http";
import { getSessionWallet } from "@/lib/session";

/** Check-ins still open for flagging, for members of the group. */
export async function GET(_request: Request, ctx: RouteContext<"/api/groups/[group]/feed">) {
  const group = parseWallet((await ctx.params).group);
  if (!group) return fail(400, "Geçersiz grup adresi");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Giriş yapılmadı");
  try {
    const result = await groupFeed(group, wallet);
    if ("error" in result) return fail(result.status, result.error);
    return json(result);
  } catch (e) {
    console.error("feed", e);
    return fail(502, "Akış okunamadı, tekrar dene");
  }
}
