"use client";

import { useMemo, useState } from "react";
import SeasonSelect from "@/components/common/SeasonSelect";
import {
  useHistorySectionQuery,
  type ArchivedStandings,
  type ArchivedTeams,
} from "@/lib/store/api/endpoints/historyApi";
import { useMyLeaguesQuery } from "@/lib/store/api/endpoints/leagueApi";
import { useLeagueSalariesQuery } from "@/lib/store/api/endpoints/salaryApi";
import { useLeagueStandingsQuery } from "@/lib/store/api/endpoints/standingsApi";
import { useLeagueTeamsQuery } from "@/lib/store/api/endpoints/teamApi";
import { useAppSelector } from "@/lib/store/hooks";
import TeamCard from "./TeamCard";
import TeamDetailModal from "./TeamDetailModal";
import type { LeagueTeamRow } from "./utils";

const FILTERS = ["All", "East", "West"] as const;
type Filter = (typeof FILTERS)[number];

const seasonLabel = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

export default function TeamsPage() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;

  // V8 item 4: a past season is read from the league's history archive:
  // the same figures this page showed, saved as that season ended.
  const [season, setSeason] = useState<number | null>(null);
  const past = season !== null;
  const archivedTeams = useHistorySectionQuery(
    { leagueId: leagueId as number, season: season ?? 0, section: "teams" },
    { skip: !leagueId || !past },
  );
  const archivedStandings = useHistorySectionQuery(
    {
      leagueId: leagueId as number,
      season: season ?? 0,
      section: "standings",
    },
    { skip: !leagueId || !past },
  );

  const { data: liveTeams, isLoading: liveLoading } = useLeagueTeamsQuery(
    leagueId as number,
    { skip: !leagueId || past },
  );
  const { data: liveSalaries } = useLeagueSalariesQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId || past },
  );
  const { data: liveTable } = useLeagueStandingsQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId || past },
  );

  // currentData, not data: data keeps the last season that loaded, so a
  // season with no snapshot would still show that season's teams.
  const savedTeams = archivedTeams.currentData?.data as
    ArchivedTeams | undefined;
  const savedStandings = archivedStandings.currentData?.data as
    ArchivedStandings | undefined;
  const teamList = past ? savedTeams?.list : liveTeams;
  const salaries = past ? savedTeams?.salaries : liveSalaries;
  const table = past
    ? savedStandings
      ? { standings: savedStandings.table }
      : undefined
    : liveTable;
  const isLoading = past
    ? archivedTeams.isFetching && !archivedTeams.currentData
    : liveLoading;
  const notSaved = past && archivedTeams.isError;
  const { data: memberships = [] } = useMyLeaguesQuery(undefined, {
    skip: !leagueId,
  });

  const myTeamId = useMemo(
    () =>
      memberships.find((league) => league.id === leagueId)?.team?.id ?? null,
    [memberships, leagueId],
  );

  const [filter, setFilter] = useState<Filter>("All");
  const [selected, setSelected] = useState<LeagueTeamRow | null>(null);

  /**
   * One row per team, from the three endpoints that own the pieces.
   *
   * Assembled here rather than asked for as a fourth endpoint: every figure is
   * already served to some other screen, and a page-shaped endpoint returning
   * the same numbers is one more thing that can fall out of step.
   */
  const rows: LeagueTeamRow[] = useMemo(() => {
    const teams = teamList?.teams ?? [];
    if (teams.length === 0) return [];

    const cap = salaries?.cap;
    const salaryByTeam = new Map(
      (salaries?.teams ?? []).map((row) => [row.id, row]),
    );
    const standings = table?.standings ?? [];
    const rankByTeam = new Map(
      standings.map((row, index) => [row.id, index + 1]),
    );
    const standingByTeam = new Map(standings.map((row) => [row.id, row]));

    return teams.map((team) => {
      const salary = salaryByTeam.get(team.id);
      const standing = standingByTeam.get(team.id);
      const teamSalary = salary?.totalCommitted ?? 0;
      // V6 — cap holds count toward cap room only, so the tax and apron
      // rooms are measured from the books without them.
      const taxSalary =
        salary?.taxSalary ?? teamSalary - (salary?.capHolds ?? 0);
      const room = (threshold: number | undefined) =>
        threshold && threshold > 0 ? threshold - taxSalary : 0;

      return {
        id: team.id,
        name: team.name,
        abbr: team.abbr,
        logo: team.logo,
        owner: team.owner?.name ?? "Unclaimed",
        conference: standing?.conference ?? "East",
        isMine: team.id === myTeamId,
        record: standing
          ? `${standing.w}-${standing.l}${standing.t > 0 ? `-${standing.t}` : ""}`
          : "0-0",
        leagueRank: rankByTeam.get(team.id) ?? 0,
        rosterCount: salary?.contractCount ?? 0,
        rosterMax: teamList?.maxRosterSize ?? 0,
        payroll: salary?.payroll ?? 0,
        deadMoney: salary?.deadMoney ?? 0,
        teamSalary,
        tier: salary?.tier ?? "capNotSet",
        tierLabel: salary?.tierLabel ?? "Cap not set",
        capSpace: salary?.capSpace ?? 0,
        taxRoom: room(cap?.luxuryTax),
        firstApronRoom: room(cap?.firstApron),
        secondApronRoom: room(cap?.secondApron),
        // Carried straight off the team row: it is this team's own statement,
        // not something assembled from the cap sheet or the standings.
        intelStatus: team.intelStatus,
      };
    });
  }, [teamList, salaries, table, myTeamId]);

  const teams = useMemo(
    () =>
      filter === "All"
        ? rows
        : rows.filter((team) => team.conference === filter),
    [rows, filter],
  );

  if (!leagueId) {
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
        <p className="text-sm font-semibold text-brand-dark">
          No league selected
        </p>
        <p className="mt-1 text-xs text-brand-muted">
          Open a league from Avora Home to see its teams.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">Teams</h1>
        <p className="text-sm text-brand-muted">
          {notSaved ? seasonLabel(season ?? 0) : `${rows.length} teams`}
          {salaries ? ` · ${seasonLabel(salaries.seasonStartYear)} Season` : ""}
          {past && savedStandings?.champion
            ? ` · Champion: ${savedStandings.champion.team}`
            : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-lg border border-brand-border p-0.5">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                filter === item
                  ? "bg-brand-cta text-white"
                  : "text-brand-muted hover:text-brand-dark"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <SeasonSelect
          leagueId={leagueId}
          value={season}
          onChange={(next) => {
            setSeason(next);
            setSelected(null);
          }}
        />
      </div>

      {past && archivedTeams.currentData ? (
        <p className="text-xs text-brand-muted">
          As the {archivedTeams.currentData.label} season ended. Saved{" "}
          {new Date(archivedTeams.currentData.savedAt).toLocaleDateString(
            "en-US",
            {
              month: "short",
              day: "numeric",
              year: "numeric",
            },
          )}
          .
        </p>
      ) : null}

      {notSaved ? (
        <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
          <p className="text-sm font-semibold text-brand-dark">
            No saved snapshot for {seasonLabel(season ?? 0)}
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            This season ended before the league&apos;s history archive existed.
          </p>
        </div>
      ) : isLoading ? (
        <p className="text-sm text-brand-muted">Loading teams…</p>
      ) : teams.length === 0 ? (
        <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
          <p className="text-sm font-semibold text-brand-dark">
            No teams in this view
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            A commissioner creates the league&apos;s franchises from Team
            Management.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {teams.map((team) => (
            <TeamCard key={team.id} team={team} onSelect={setSelected} />
          ))}
        </div>
      )}

      <TeamDetailModal team={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
