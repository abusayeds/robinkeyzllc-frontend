import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

/** V6 3.2 / Rule 10.13 — the waiver wire. */
export type ClaimRoute =
  | "capSpace"
  | "nonTaxpayerMle"
  | "taxpayerMle"
  | "roomMle"
  | "biAnnualException"
  | "disabledPlayerException";

export type ClaimCheck = { label: string; pass: boolean; detail?: string };

export type WaiverTeam = {
  id: number;
  name: string;
  abbr: string;
  logo: string | null;
};

export type WaiverPlayer = {
  waiverId: number;
  leaguePlayerId: number | null;
  player: {
    id: number;
    name: string;
    position: string | null;
    headshot: string | null;
    yearsOfService: number | null;
  };
  waivedBy: WaiverTeam;
  waivedAt: string;
  clearsAt: string;
  contract: {
    contractType: string;
    years: {
      seasonStartYear: number;
      salary: number;
      guaranteeType: string;
      optionType: string | null;
    }[];
    salaryThisSeason: number;
    total: number;
  };
  deadMoneyTotal: number;
  isStretched: boolean;
  /** Commissioner only: how many teams have claimed him. */
  claimCount: number | null;
  myClaim: {
    id: number;
    route: ClaimRoute;
    routeLabel: string;
    status: string;
    createdAt: string;
  } | null;
  /** For the viewing team, every route and whether it works. Null once it has claimed. */
  routes:
    | { route: ClaimRoute; label: string; legal: boolean; checks: ClaimCheck[] }[]
    | null;
};

export type WaiverPriorityRow = {
  rank: number;
  teamId: number;
  name: string;
  abbr: string;
  logo: string | null;
  record: string;
};

export type WaiverWire = {
  periodHours: number;
  priorityMode: "reverseStandings" | "custom";
  priority: WaiverPriorityRow[];
  players: WaiverPlayer[];
  recent: {
    waiverId: number;
    player: WaiverPlayer["player"];
    waivedBy: WaiverTeam;
    result: "claimed" | "cleared";
    claimedBy: WaiverTeam | null;
    resolvedAt: string;
    deadMoneyTotal: number;
  }[];
};

const tags = (leagueId: number) => [
  { type: "Waivers" as const, id: leagueId },
  { type: "Rosters" as const, id: leagueId },
  { type: "Salaries" as const, id: leagueId },
  { type: "Overview" as const, id: leagueId },
  { type: "ContractActions" as const, id: leagueId },
  { type: "FreeAgency" as const },
  { type: "Notifications" as const },
];

export const waiversApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    waiverWire: builder.query<WaiverWire, { leagueId: number; teamId?: number | null }>({
      query: ({ leagueId, teamId }) => ({
        url: `/leagues/${leagueId}/waivers`,
        params: teamId ? { teamId } : undefined,
      }),
      transformResponse: (r: ApiResponse<WaiverWire>) => unwrap(r),
      providesTags: (_r, _e, { leagueId }) => [{ type: "Waivers" as const, id: leagueId }],
    }),

    claimWaiver: builder.mutation<
      { id: number },
      { leagueId: number; waiverId: number; teamId: number; route: ClaimRoute }
    >({
      query: ({ leagueId, waiverId, teamId, route }) => ({
        url: `/leagues/${leagueId}/waivers/${waiverId}/claims`,
        method: "POST",
        body: { teamId, route },
      }),
      transformResponse: (r: ApiResponse<{ id: number }>) => unwrap(r),
      invalidatesTags: (_r, _e, { leagueId }) => [{ type: "Waivers" as const, id: leagueId }],
    }),

    withdrawWaiverClaim: builder.mutation<unknown, { leagueId: number; claimId: number }>({
      query: ({ leagueId, claimId }) => ({
        url: `/leagues/${leagueId}/waivers/claims/${claimId}/withdraw`,
        method: "POST",
      }),
      invalidatesTags: (_r, _e, { leagueId }) => [{ type: "Waivers" as const, id: leagueId }],
    }),

    processWaivers: builder.mutation<unknown, number>({
      query: (leagueId) => ({ url: `/leagues/${leagueId}/waivers/process`, method: "POST" }),
      invalidatesTags: (_r, _e, leagueId) => tags(leagueId),
    }),
  }),
});

export const {
  useWaiverWireQuery,
  useClaimWaiverMutation,
  useWithdrawWaiverClaimMutation,
  useProcessWaiversMutation,
} = waiversApi;
