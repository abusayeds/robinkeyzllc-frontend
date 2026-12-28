"use client";

import { useAppSelector } from "@/lib/store/hooks";
import { useLeagueSettingsQuery } from "@/lib/store/api/endpoints/leagueSettingsApi";

/**
 * V8 item 9: how the league the user is in was set up: "startup" or
 * "import", or null while that is not known yet. An import league has no
 * startup draft, so its tab and settings are hidden.
 */
export function useSetupMode() {
  const leagueId = useAppSelector((s) => s.activeLeague.current?.id);
  const { data } = useLeagueSettingsQuery(leagueId as number, {
    skip: !leagueId,
  });
  return data?.setupMode ?? null;
}
