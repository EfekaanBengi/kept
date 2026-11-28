/** Group as the API returns it. Token amounts are in base units (6 decimals). */
export type GroupView = {
  address: string;
  creator: string;
  title: string;
  task: string;
  category: string;
  entryAmount: number;
  startTs: number;
  dayLength: number;
  totalDays: number;
  requiredCheckins: number;
  maxMembers: number;
  memberCount: number;
  completedCount: number;
  totalDeposited: number;
  isPublic: boolean;
};

export type MemberView = {
  user: string;
  nickname: string | null;
  checkinCount: number;
  /** Day index of the latest check-in, or null before the first one. */
  lastDay: number | null;
  completed: boolean;
  claimed: boolean;
};
