import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

export type OfferStatus =
  "pending" | "accepted" | "declined" | "withdrawn" | "expired";

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
  expired: "Expired",
};

export const OFFER_STATUS_TONE: Record<OfferStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  accepted: "bg-brand-cta/15 text-brand-cta-dark",
  declined: "bg-red-100 text-red-600",
  withdrawn: "bg-brand-soft text-brand-muted",
  expired: "bg-brand-soft text-brand-muted",
};

export type OfferCheck = {
  label: string;
  pass: boolean;
  detail?: string;
};

export type Offer = {
  id: number;
  status: OfferStatus;
  years: number;
  firstYearSalary: number;
  raisePct: number;
  contractType: string;
  signedVia: string;
  /** Rule 10.6 — 'player' or 'team' on the final season, or null. */
  finalYearOption: string | null;
  /**
   * Appendix B item 7 — the owner's ranking input, as entered. Recorded
   * only: the rule that turns a rank into a starting salary is the one the
   * rule book still leaves undefined.
   */
  rank: number | null;
  totalValue: number;
  /** What each year of the offer pays, worked out once on the server. */
  schedule: { yearIndex: number; salary: number }[];
  /** Rule 10.1 — one figure per season, and empty for every other type. */
  guaranteedAmounts: number[];
  checks: OfferCheck[];
  isLegal: boolean;
  /** Other teams bidding on the same player. Their terms stay hidden. */
  competingOffers: number;
  expiresAt: string | null;
  respondedAt: string | null;
  createdAt: string;
  team: {
    id: number;
    name: string;
    abbr: string;
    color: string;
    logo: string | null;
  };
  offeredBy: { id: number; name: string } | null;
  player: {
    leaguePlayerId: number;
    id: number;
    name: string;
    position: string | null;
    headshot: string | null;
    birdYears: number;
    status: string;
    currentTeam: { id: number; name: string; abbr: string } | null;
    /** The same season line the board shows, for the card's summary row. */
    age: number | null;
    stats: FreeAgentLine | null;
  };
};

export type FreeAgencyBoard = {
  seasonStartYear: number;
  windowOpen: boolean;
  window: {
    title: string;
    startDate: string;
    endDate: string | null;
  } | null;
  freeAgencyStyle: "dynamic" | "auction" | null;
  offers: Offer[];
};

export type BirdRights = "full" | "early" | "none";

export const BIRD_LABEL: Record<BirdRights, string> = {
  full: "Full Bird",
  early: "Early Bird",
  none: "Non-Bird",
};

export type PoolOffer = {
  id: number;
  team: { id: number; name: string; abbr: string; color: string };
  years: number;
  firstYearSalary: number;
  raisePct: number;
  contractType: string;
  signedVia: string;
  /** Rule 10.6 — 'player' or 'team' on the final season, or null. */
  finalYearOption: string | null;
  /** Rule 10.1 — one figure per season, and empty for every other type. */
  guaranteedAmounts: number[];
  /** Appendix B item 7 — the owner's ranking input, as entered. */
  rank: number | null;
  totalValue: number;
  expiresAt: string | null;
  createdAt: string;
  isMine: boolean;
};

export type FreeAgent = {
  leaguePlayerId: number;
  playerId: number;
  name: string;
  position: string | null;
  /** The feed's headshot, or null for a player it has no picture of. */
  headshot: string | null;
  nbaTeam: string | null;
  experience: number | null;
  experienceIsEstimated: boolean;
  /** V6: typed by a commissioner; otherwise worked out from the draft year. */
  experienceIsOverride?: boolean;
  birdYears: number;
  birdRights: BirdRights;
  status: string;
  faType: "UFA" | "RFA";
  rightsTeam: { id: number; name: string; abbr: string } | null;
  /** Rule 9.1 — the team his bird years were earned under, if anyone's. */
  birdRightsTeam: { id: number; name: string; abbr: string } | null;
  /** From the feed's published averages, so null before a season is synced. */
  age: number | null;
  stats: FreeAgentLine | null;
  /** What he was paid in the last season of his previous deal, if any. */
  previousSalary: number | null;
  offers: PoolOffer[];
};

/** This season's per-game line, as the player card reads it. */
export type FreeAgentLine = {
  gamesPlayed: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  to: number;
  threes: number;
  /** Whole percent. */
  fgPct: number;
  ftPct: number;
};

/** Article 6 — one signing tool and whether this payroll may use it. */
export type CapException = {
  key: string;
  label: string;
  amount: number;
  available: boolean;
};

export type MyTeamBudget = {
  id: number;
  name: string;
  abbr: string;
  color: string;
  logo: string | null;
  salaryCap: number;
  /** False for a league year whose figures nobody has entered. */
  capIsSet: boolean;
  minPlayerSalary: number;
  maxPlayerSalary: number;
  /** Rule 10.2 — the ceiling for each band of years of service. */
  maxSalary0to6: number;
  maxSalary7to9: number;
  maxSalary10Plus: number;
  /** What the team already owes this season. */
  committed: number;
  /** Room under each line, signed: negative means over it. */
  capSpace: number | null;
  luxuryTax: number;
  luxuryTaxRoom: number | null;
  firstApron: number;
  firstApronRoom: number | null;
  secondApron: number;
  secondApronRoom: number | null;
  tier: string;
  tierLabel: string;
  exceptions: CapException[];
  rosterCount: number;
  maxRosterSize: number;
  rosterSpotsFree: number;
  twoWayCount: number;
  maxTwoWay: number;
  hardCapEnabled: boolean;
  hardCapThreshold: number | null;
};

export type FreeAgentPool = {
  seasonStartYear: number;
  windowOpen: boolean;
  window: { title: string; startDate: string; endDate: string | null } | null;
  freeAgencyStyle: "dynamic" | "auction" | null;
  team: MyTeamBudget | null;
  players: FreeAgent[];
};

export type OfferInput = {
  /** Appendix B item 7 — the owner's ranking input, recorded as entered. */
  rank?: number;
  leaguePlayerId: number;
  years: number;
  firstYearSalary: number;
  raisePct?: number;
  contractType?: string;
  signedVia?: string;
  /** Rule 10.6 — 'player' or 'team'. Needs a deal of at least two years. */
  finalYearOption?: string;
  /** Required for a partially guaranteed offer: one figure per season. */
  guaranteedAmounts?: number[];
  expiresAt?: string;
};

export const freeAgencyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueOffers: builder.query<FreeAgencyBoard, number>({
      query: (leagueId) => `/leagues/${leagueId}/free-agency/offers`,
      transformResponse: (r: ApiResponse<FreeAgencyBoard>) => unwrap(r),
      providesTags: (_result, _error, leagueId) => [
        { type: "FreeAgency" as const, id: leagueId },
      ],
    }),

    freeAgentPool: builder.query<
      FreeAgentPool,
      { leagueId: number; teamId?: number }
    >({
      query: ({ leagueId, teamId }) =>
        teamId
          ? `/leagues/${leagueId}/free-agency/players?teamId=${teamId}`
          : `/leagues/${leagueId}/free-agency/players`,
      transformResponse: (r: ApiResponse<FreeAgentPool>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "FreeAgency" as const, id: leagueId },
      ],
    }),

    submitOffer: builder.mutation<
      Offer,
      { leagueId: number; teamId: number; offer: OfferInput }
    >({
      query: ({ leagueId, teamId, offer }) => ({
        url: `/leagues/${leagueId}/free-agency/teams/${teamId}/offers`,
        method: "POST",
        body: offer,
      }),
      transformResponse: (r: ApiResponse<Offer>) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "FreeAgency" as const, id: leagueId },
      ],
    }),

    acceptOffer: builder.mutation<Offer, { leagueId: number; offerId: number }>(
      {
        query: ({ leagueId, offerId }) => ({
          url: `/leagues/${leagueId}/free-agency/offers/${offerId}/accept`,
          method: "POST",
        }),
        transformResponse: (r: ApiResponse<Offer>) => unwrap(r),
        // Accepting writes a contract and moves a player, so the roster and cap
        // screens are no longer current either.
        invalidatesTags: (_result, _error, { leagueId }) => [
          { type: "FreeAgency" as const, id: leagueId },
          { type: "Rosters" as const, id: leagueId },
          { type: "Salaries" as const, id: leagueId },
        ],
      },
    ),

    declineOffer: builder.mutation<
      Offer,
      { leagueId: number; offerId: number }
    >({
      query: ({ leagueId, offerId }) => ({
        url: `/leagues/${leagueId}/free-agency/offers/${offerId}/decline`,
        method: "POST",
      }),
      transformResponse: (r: ApiResponse<Offer>) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "FreeAgency" as const, id: leagueId },
      ],
    }),

    withdrawOffer: builder.mutation<
      Offer,
      { leagueId: number; offerId: number }
    >({
      query: ({ leagueId, offerId }) => ({
        url: `/leagues/${leagueId}/free-agency/offers/${offerId}/withdraw`,
        method: "POST",
      }),
      transformResponse: (r: ApiResponse<Offer>) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "FreeAgency" as const, id: leagueId },
      ],
    }),
  }),
});

export const {
  useLeagueOffersQuery,
  useFreeAgentPoolQuery,
  useSubmitOfferMutation,
  useAcceptOfferMutation,
  useDeclineOfferMutation,
  useWithdrawOfferMutation,
} = freeAgencyApi;
