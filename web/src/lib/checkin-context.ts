import "server-only";
import { PublicKey } from "@solana/web3.js";
import { chain, groupTask, isTrusted } from "./chain";
import type { Task } from "./vision";
import { chainNow, checkinAddress, memberAddress } from "./checkin-tx";

type Ok = {
  ok: true;
  group: PublicKey;
  user: PublicKey;
  day: number;
  totalDays: number;
  dayEndsAt: number;
  checkedInToday: boolean;
  task: Task;
};
type Fail = { ok: false; status: number; error: string };

/** Everything a check-in needs from the chain: trusted group, membership, today's index. */
export async function checkinContext(groupAddress: string, wallet: string): Promise<Ok | Fail> {
  const { program, connection } = chain();
  const group = new PublicKey(groupAddress);
  const user = new PublicKey(wallet);
  const g = await program.account.group.fetchNullable(group);
  if (!g || !isTrusted(g)) return { ok: false, status: 404, error: "Group not found" };
  const member = memberAddress(group, user);
  if (!(await connection.getAccountInfo(member))) return { ok: false, status: 403, error: "You're not a member of this group" };

  const now = await chainNow();
  const start = Number(g.startTs);
  const length = Number(g.dayLength);
  if (now < start) return { ok: false, status: 409, error: "The group hasn't started yet" };
  const day = Math.floor((now - start) / length);
  if (day >= g.totalDays) return { ok: false, status: 409, error: "The challenge is over" };
  const checkedInToday = !!(await connection.getAccountInfo(checkinAddress(member, day)));
  const task = await groupTask(groupAddress, g.metadataHash);
  return { ok: true, group, user, day, totalDays: g.totalDays, dayEndsAt: start + (day + 1) * length, checkedInToday, task };
}
