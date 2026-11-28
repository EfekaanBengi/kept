import { checkinContext } from "@/lib/checkin-context";
import { dailyCode } from "@/lib/daily-code";
import { fail, json, parseWallet } from "@/lib/http";
import { requestLocale } from "@/lib/i18n-server";
import { getSessionWallet } from "@/lib/session";

/** Today's pose for the signed-in member. Only the current day is ever returned. */
export async function GET(_request: Request, ctx: RouteContext<"/api/groups/[group]/today-code">) {
  const group = parseWallet((await ctx.params).group);
  if (!group) return fail(400, "Invalid group address");
  const wallet = await getSessionWallet();
  if (!wallet) return fail(401, "Not signed in");
  try {
    const c = await checkinContext(group, wallet);
    if (!c.ok) return fail(c.status, c.error);
    return json({
      day: c.day,
      totalDays: c.totalDays,
      dayEndsAt: c.dayEndsAt,
      checkedInToday: c.checkedInToday,
      task: c.task.text,
      ...dailyCode(group, c.day, wallet, await requestLocale()),
    });
  } catch (e) {
    console.error("today-code", e);
    return fail(502, "Could not get today's code, try again");
  }
}
