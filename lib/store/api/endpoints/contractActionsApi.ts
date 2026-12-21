import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

/** V6 Part 3 — the Contracts page action menu. */
export type ActionKey =
  | "waive"
  | "endTenDay"
  | "trade"
  | "tradeBlock"
  | "extension"
  | "teamOption"
  | "qualifyingOffer"
  | "convert"
  | "dpe"
  | "renounce"
  | "resign"
  | "offerSheet"
  | "signDraftPick";

export type MenuAction = {
  key: ActionKey;
  label: string;
  /** Hidden actions are not sent at all. */
  state: "shown" | "disabled";
  /** The hover text: why it is greyed out, or a note such as time left. */
  reason?: string;
  detail?: Record<string, unknown>;
};

export type ContractActions = {
  /** Only the team's owner and co-owner get actions. */
  canAct: boolean;
  seasonStartYear: number;
  team: {
    standardCount: number;
    maxRoster: number;
    twoWayCount: number;
    maxTwoWay: number;
  };
  players: { leaguePlayerId: number; actions: MenuAction[] }[];
};

export type DraftPickOptions = {
  player: string;
  round: number;
  pick: number;
  signedVia: string;
  standardSpotOpen: boolean;
  twoWaySpotOpen: boolean;
  options: {
    structure: "firstRound" | "threeYear" | "fourYear" | "twoWay";
    label: string;
    seasons: { seasonStartYear: number; salary: number; teamOption: boolean }[];
  }[];
};

export type OfferSheetDetail = {
  offer: {
    id: number;
    years: number;
    firstYearSalary: number;
    raisePct: number;
    contractType: string;
    signedVia: string;
    totalValue: number;
    matchDeadline: string | null;
    sheetSignedAt: string | null;
    team: { id: number; name: string; abbr: string };
    player: { name: string } | null;
    leaguePlayer?: { player: { name: string } };
  };
  seasons: { seasonStartYear: number; salary: number }[];
  capHold: number;
  capRoomBefore: number;
  capRoomAfter: number;
  hardCapProblem: string | null;
};

type TeamPlayer = { leagueId: number; teamId: number; leaguePlayerId: number };

const touched = (leagueId: number) => [
  { type: "ContractActions" as const, id: leagueId },
  { type: "Rosters" as const, id: leagueId },
  { type: "Salaries" as const, id: leagueId },
  { type: "FreeAgency" as const, id: leagueId },
  { type: "Overview" as const, id: leagueId },
  { type: "Dpe" as const, id: leagueId },
];

export const contractActionsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    contractActions: builder.query<
      ContractActions,
      { leagueId: number; teamId: number }
    >({
      query: ({ leagueId, teamId }) =>
        `/leagues/${leagueId}/contract-actions/teams/${teamId}`,
      transformResponse: (r: ApiResponse<ContractActions>) => unwrap(r),
      // Any roster, salary or free agency change can change what a player's
      // menu offers, so it refreshes with them.
      providesTags: (_r, _e, { leagueId }) => [
        { type: "ContractActions" as const, id: leagueId },
        { type: "Rosters" as const, id: leagueId },
        { type: "Salaries" as const, id: leagueId },
        { type: "FreeAgency" as const, id: leagueId },
        { type: "Dpe" as const, id: leagueId },
      ],
    }),

    decideTeamOption: builder.mutation<
      { decision: string; seasonStartYear: number },
      TeamPlayer & { decision: "exercised" | "declined" }
    >({
      query: ({ leagueId, teamId, leaguePlayerId, decision }) => ({
        url: `/leagues/${leagueId}/contract-actions/teams/${teamId}/players/${leaguePlayerId}/team-option`,
        method: "POST",
        body: { decision },
      }),
      transformResponse: (r: ApiResponse<{ decision: string; seasonStartYear: number }>) => unwrap(r),
      invalidatesTags: (_r, _e, { leagueId }) => touched(leagueId),
    }),

    qualifyingOffer: builder.mutation<
      { mode: string; amount: number | null },
      TeamPlayer & { mode: "extend" | "withdraw" }
    >({
      query: ({ leagueId, teamId, leaguePlayerId, mode }) => ({
        url: `/leagues/${leagueId}/contract-actions/teams/${teamId}/players/${leaguePlayerId}/qualifying-offer`,
        method: "POST",
        body: { mode },
      }),
      transformResponse: (r: ApiResponse<{ mode: string; amount: number | null }>) => unwrap(r),
      invalidatesTags: (_r, _e, { leagueId }) => touched(leagueId),
    }),

    convertTwoWay: builder.mutation<
      unknown,
      TeamPlayer & {
        years: number;
        firstYearSalary: number;
        raisePct?: number;
        contractType?: string;
        signedVia?: string;
        finalYearOption?: string | null;
        guaranteedAmounts?: number[];
      }
    >({
      query: ({ leagueId, teamId, leaguePlayerId, ...body }) => ({
        url: `/leagues/${leagueId}/contract-actions/teams/${teamId}/players/${leaguePlayerId}/convert`,
        method: "POST",
        body: { leaguePlayerId, ...body },
      }),
      invalidatesTags: (_r, _e, { leagueId }) => touched(leagueId),
    }),

    draftPickOptions: builder.query<DraftPickOptions, TeamPlayer>({
      query: ({ leagueId, teamId, leaguePlayerId }) =>
        `/leagues/${leagueId}/contract-actions/teams/${teamId}/players/${leaguePlayerId}/draft-pick`,
      transformResponse: (r: ApiResponse<DraftPickOptions>) => unwrap(r),
      providesTags: (_r, _e, { leagueId }) => [
        { type: "ContractActions" as const, id: leagueId },
      ],
    }),

    signDraftPick: builder.mutation<
      unknown,
      TeamPlayer & { structure: DraftPickOptions["options"][number]["structure"] }
    >({
      query: ({ leagueId, teamId, leaguePlayerId, structure }) => ({
        url: `/leagues/${leagueId}/contract-actions/teams/${teamId}/players/${leaguePlayerId}/draft-pick`,
        method: "POST",
        body: { structure },
      }),
      invalidatesTags: (_r, _e, { leagueId }) => touched(leagueId),
    }),

    offerSheet: builder.query<OfferSheetDetail, { leagueId: number; offerId: number }>({
      query: ({ leagueId, offerId }) =>
        `/leagues/${leagueId}/free-agency/offers/${offerId}/offer-sheet`,
      transformResponse: (r: ApiResponse<OfferSheetDetail>) => unwrap(r),
      providesTags: (_r, _e, { leagueId }) => [
        { type: "ContractActions" as const, id: leagueId },
      ],
    }),

    respondOfferSheet: builder.mutation<
      unknown,
      { leagueId: number; offerId: number; match: boolean }
    >({
      query: ({ leagueId, offerId, match }) => ({
        url: `/leagues/${leagueId}/free-agency/offers/${offerId}/${match ? "match" : "decline-match"}`,
        method: "POST",
      }),
      invalidatesTags: (_r, _e, { leagueId }) => touched(leagueId),
    }),

    /** V6 (page 13): end a 10-day contract early; he returns to free agency. */
    endTenDay: builder.mutation<unknown, { leagueId: number; contractId: number }>({
      query: ({ leagueId, contractId }) => ({
        url: `/leagues/${leagueId}/dfa/ten-day/${contractId}/end`,
        method: "POST",
      }),
      invalidatesTags: (_r, _e, { leagueId }) => [...touched(leagueId), "Dfa" as const],
    }),

    acceptQualifyingOffer: builder.mutation<
      unknown,
      { leagueId: number; leaguePlayerId: number }
    >({
      query: ({ leagueId, leaguePlayerId }) => ({
        url: `/leagues/${leagueId}/contract-actions/players/${leaguePlayerId}/qualifying-offer/accept`,
        method: "POST",
      }),
      invalidatesTags: (_r, _e, { leagueId }) => touched(leagueId),
    }),
  }),
});

export const {
  useContractActionsQuery,
  useDecideTeamOptionMutation,
  useQualifyingOfferMutation,
  useConvertTwoWayMutation,
  useDraftPickOptionsQuery,
  useSignDraftPickMutation,
  useOfferSheetQuery,
  useRespondOfferSheetMutation,
  useAcceptQualifyingOfferMutation,
  useEndTenDayMutation,
} = contractActionsApi;
