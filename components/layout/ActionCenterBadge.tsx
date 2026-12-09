"use client";

import { useLeagueOverviewQuery } from "@/lib/store/api/endpoints/overviewApi";
import { canManageLeague } from "@/lib/store/features/activeLeagueSlice";
import { useAppSelector } from "@/lib/store/hooks";

/**
 * V6 Part 4.2 — the Action Center's count: trades awaiting approval and
 * Disabled Player Exception requests waiting on a commissioner. Nothing is
 * drawn when there is nothing to decide.
 */
export default function ActionCenterBadge() {
  const league = useAppSelector((s) => s.activeLeague.current);
  const manages = canManageLeague(league);
  const { data } = useLeagueOverviewQuery(league?.id as number, {
    skip: !league?.id || !manages,
    pollingInterval: 60_000,
  });
  const count = data?.attention.actionCenterCount ?? 0;
  if (!manages || count <= 0) return null;

  return (
    <span
      data-testid="action-center-badge"
      aria-label={`${count} waiting`}
      className="ml-auto rounded-full bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
