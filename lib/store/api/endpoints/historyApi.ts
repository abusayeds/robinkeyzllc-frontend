import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";
import type { SalaryOverview } from "./salaryApi";
import type { StandingRow } from "./standingsApi";
import type { TeamList } from "./teamApi";

/**
 * V8 item 4: the league's history archive. Read only: each past season is a
 * snapshot saved just before that season's rollover.
 */

export type ArchiveSection =
  | "importStart"
  | "settings"
  | "standings"
  | "teams"
  | "contracts"
  | "freeAgency"
  | "draft"
  | "rankings";

export type HistorySeason = {
  seasonStartYear: number;
  label: string;
  current: boolean;
  sections: ArchiveSection[];
  archivedAt: string | null;
};

export type LeagueHistory = {
  currentSeasonStartYear: number | null;
  seasons: HistorySeason[];
};

export type ArchivedSection<T> = {
  seasonStartYear: number;
  label: string;
  section: ArchiveSection;
  savedAt: string;
  data: T;
};

/** The Teams page's own figures, as they ended. */
export type ArchivedTeams = {
  list: TeamList;
  salaries: SalaryOverview;
};

export type ArchivedStandings = {
  table: StandingRow[];
  champion: { teamId: number; team: string } | null;
};

export type PlayerHistoryContract = {
  id: number;
  teamId: number;
  teamName: string;
  contractType: string;
  signedVia: string;
  source: string;
  startSeasonStartYear: number;
  endSeasonStartYear: number;
  isActive: boolean;
  endedHow: "expired" | "waived" | "optionDeclined" | null;
  endedAt: string | null;
  declinedOption: {
    seasonStartYear: number;
    salary: number;
    optionType: string | null;
  } | null;
  createdAt: string;
  years: {
    seasonStartYear: number;
    salary: number;
    optionType: string | null;
    optionDecision: string | null;
  }[];
};

export type PlayerHistory = {
  playerId: number;
  name: string;
  contracts: PlayerHistoryContract[];
  trades: {
    tradeId: number;
    fromTeamId: number;
    fromTeam: string | null;
    toTeamId: number;
    toTeam: string | null;
    at: string | null;
  }[];
  seasons: {
    seasonStartYear: number;
    label: string;
    teamId: number | null;
    birdYears: number | null;
    yearsOfService: number | null;
    avoraRank: number | null;
    contractRank: number | null;
  }[];
};

export const historyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueHistory: builder.query<LeagueHistory, number>({
      query: (leagueId) => `/leagues/${leagueId}/history`,
      transformResponse: (r: ApiResponse<LeagueHistory>) => unwrap(r),
      providesTags: (_result, _error, leagueId) => [
        { type: "League" as const, id: leagueId },
      ],
    }),
    historySection: builder.query<
      ArchivedSection<unknown>,
      { leagueId: number; season: number; section: ArchiveSection }
    >({
      query: ({ leagueId, season, section }) =>
        `/leagues/${leagueId}/history/${season}/${section}`,
      transformResponse: (r: ApiResponse<ArchivedSection<unknown>>) =>
        unwrap(r),
    }),
    playerHistory: builder.query<
      PlayerHistory,
      { leagueId: number; playerId: number }
    >({
      query: ({ leagueId, playerId }) =>
        `/leagues/${leagueId}/history/players/${playerId}`,
      transformResponse: (r: ApiResponse<PlayerHistory>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Rosters" as const, id: leagueId },
      ],
    }),
  }),
});

export const {
  useLeagueHistoryQuery,
  useHistorySectionQuery,
  usePlayerHistoryQuery,
} = historyApi;
