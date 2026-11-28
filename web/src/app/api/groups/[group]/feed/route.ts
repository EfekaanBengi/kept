import { groupFeed } from "@/lib/disputes";
import { fail, json, parseWallet } from "@/lib/http";
import { requestLocale } from "@/lib/i18n-server";
import { getSessionWallet } from "@/lib/session";

/** Check-ins still open for flagging, for members of the group. */
export async function GET(_request: Request, ctx: RouteContext<"/api/groups/[group]/feed">) {
  const group = parseWallet((await ctx.params).group);
  if (!group) return fail(400, "Invalid group address");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");
  try {
    const result = await groupFeed(group, wallet, await requestLocale());
    if ("error" in result) return fail(result.status, result.error);
    return json(result);
  } catch (e) {
    console.error("feed", e);
    return fail(502, "Could not load the feed, try again");
  }
}
