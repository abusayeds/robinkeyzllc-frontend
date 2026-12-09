import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

/** V6 Part 4 / Rules 9.7-9.12 — a Disabled Player Exception request. */
export type DpeStatus = "pending" | "approved" | "denied";

export type DpeRequest = {
  id: number;
  leagueId: number;
  teamId: number;
  leaguePlayerId: number;
  seasonStartYear: number;
  injuryDetails: string;
  injuryDate: string;
  playerSalary: number;
  amount: number;
  status: DpeStatus;
  note: string | null;
  decidedAt: string | null;
  expiresAt: string | null;
  usedAt: string | null;
  usedFor: string | null;
  createdAt: string;
  team: {
    id: number;
    name: string;
    abbr: string;
    color: string | null;
    logo: string | null;
  };
  leaguePlayer: {
    id: number;
    player: {
      id: number;
      name: string;
      position: string | null;
      headshot: string | null;
      injury: {
        status: string;
        description: string | null;
        returnDate: string | null;
      } | null;
    };
  };
  requestedBy: { id: number; name: string };
  decidedBy: { id: number; name: string } | null;
};

export type DpePreview = {
  playerSalary: number;
  nonTaxpayerMle: number;
  amount: number;
  applicationDeadline: string;
  useDeadline: string;
  windowOpen: boolean;
  requests: DpeRequest[];
};

const leagueTags = (leagueId: number) => [
  { type: "Dpe" as const, id: leagueId },
  { type: "Overview" as const, id: leagueId },
  { type: "Salaries" as const, id: leagueId },
  { type: "ContractActions" as const, id: leagueId },
  { type: "Notifications" as const },
];

export const dpeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    dpeRequests: builder.query<
      { pending: DpeRequest[]; history: DpeRequest[] },
      number
    >({
      query: (leagueId) => `/leagues/${leagueId}/disabled-player-exceptions`,
      transformResponse: (
        r: ApiResponse<{ pending: DpeRequest[]; history: DpeRequest[] }>,
      ) => unwrap(r),
      providesTags: (_r, _e, leagueId) => [{ type: "Dpe" as const, id: leagueId }],
    }),

    teamDpe: builder.query<DpeRequest[], { leagueId: number; teamId: number }>({
      query: ({ leagueId, teamId }) =>
        `/leagues/${leagueId}/disabled-player-exceptions/teams/${teamId}`,
      transformResponse: (r: ApiResponse<DpeRequest[]>) => unwrap(r),
      providesTags: (_r, _e, { leagueId }) => [{ type: "Dpe" as const, id: leagueId }],
    }),

    dpePreview: builder.query<
      DpePreview,
      { leagueId: number; teamId: number; leaguePlayerId: number }
    >({
      query: ({ leagueId, teamId, leaguePlayerId }) =>
        `/leagues/${leagueId}/disabled-player-exceptions/teams/${teamId}/players/${leaguePlayerId}/preview`,
      transformResponse: (r: ApiResponse<DpePreview>) => unwrap(r),
      providesTags: (_r, _e, { leagueId }) => [{ type: "Dpe" as const, id: leagueId }],
    }),

    requestDpe: builder.mutation<
      DpeRequest,
      {
        leagueId: number;
        teamId: number;
        leaguePlayerId: number;
        injuryDetails: string;
        injuryDate: string;
      }
    >({
      query: ({ leagueId, teamId, ...body }) => ({
        url: `/leagues/${leagueId}/disabled-player-exceptions/teams/${teamId}`,
        method: "POST",
        body,
      }),
      transformResponse: (r: ApiResponse<DpeRequest>) => unwrap(r),
      invalidatesTags: (_r, _e, { leagueId }) => leagueTags(leagueId),
    }),

    decideDpe: builder.mutation<
      DpeRequest,
      { leagueId: number; id: number; approve: boolean; note?: string }
    >({
      query: ({ leagueId, id, approve, note }) => ({
        url: `/leagues/${leagueId}/disabled-player-exceptions/${id}/${approve ? "approve" : "deny"}`,
        method: "POST",
        body: { note: note ?? null },
      }),
      transformResponse: (r: ApiResponse<DpeRequest>) => unwrap(r),
      invalidatesTags: (_r, _e, { leagueId }) => leagueTags(leagueId),
    }),
  }),
});

export const {
  useDpeRequestsQuery,
  useTeamDpeQuery,
  useDpePreviewQuery,
  useRequestDpeMutation,
  useDecideDpeMutation,
} = dpeApi;
