"use client";

import { useLeagueHistoryQuery } from "@/lib/store/api/endpoints/historyApi";

/**
 * V8 item 4: picks a league season. The current season first, then every past
 * season the league's history archive holds. `value` null means the current
 * season.
 */
export default function SeasonSelect({
  leagueId,
  value,
  onChange,
  className = "",
}: {
  leagueId: number;
  value: number | null;
  onChange: (season: number | null) => void;
  className?: string;
}) {
  const { data } = useLeagueHistoryQuery(leagueId);
  const seasons = data?.seasons ?? [];
  const current = data?.currentSeasonStartYear ?? null;

  return (
    <label className={`flex items-center gap-2 ${className}`}>
      <span className="text-xs font-semibold text-brand-muted">Season</span>
      <select
        value={value ?? current ?? ""}
        onChange={(e) => {
          const year = Number(e.target.value);
          onChange(year === current ? null : year);
        }}
        aria-label="Season"
        data-testid="season-select"
        className="rounded-lg border border-brand-border bg-white px-2.5 py-1.5 text-sm font-semibold text-brand-dark outline-none focus:border-brand-cta focus:ring-2 focus:ring-brand-cta/20"
      >
        {seasons.length === 0 && current ? (
          <option value={current}>Current season</option>
        ) : null}
        {seasons.map((season) => (
          <option key={season.seasonStartYear} value={season.seasonStartYear}>
            {season.label}
            {season.current ? " (current)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
