"use client";

import { useAppSelector } from "@/lib/store/hooks";
import { canManageLeague } from "@/lib/store/features/activeLeagueSlice";
import StandingsEditor from "@/components/commissioner/StandingsEditor";

/**
 * V6 — the commissioner's own place to set every team's record. The same
 * editor also sits on League Settings, where the client first looked for it.
 */
export default function StandingsManagementPage() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const canEdit = canManageLeague(activeLeague);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">Standings Management</h1>
        <p className="text-sm text-brand-muted">
          {canEdit
            ? "Set the record for any team, for an owner who forgets or a team with no owner."
            : "Standings are managed by the commissioner of this league."}
        </p>
      </div>
      <StandingsEditor leagueId={activeLeague?.id} canEdit={canEdit} />
    </div>
  );
}
