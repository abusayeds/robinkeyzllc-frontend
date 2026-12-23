import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

// Avora rankings (V6) and the player agent's tunable numbers. The CSV
// rankings import was removed in V6 Phase 2: Avora ranks every player itself.

export type RankBand = {
  fromRank: number;
  toRank: number | null;
  value: number | "max" | "minimum";
};

export type PlayerAgentSettings = {
  dailyDropPct: number;
  rfaDailyDropPct: number;
  defaultRankTable: RankBand[];
  /** §18 the numbers to tune (temperature, age, hidden values, odds, scoring, leaks, range). */
  tuning?: Record<string, import("./agentTuning").TuningJson>;
  updatedAt: string;
  updatedBy: { id: number; name: string } | null;
};

// V6 Phase 1: Avora's own rankings.

export type AvoraCategory =
  | "pts"
  | "reb"
  | "ast"
  | "stl"
  | "blk"
  | "fg3m"
  | "to"
  | "fgPct"
  | "ftPct";

export const AVORA_CATEGORIES: { key: AvoraCategory; label: string }[] = [
  { key: "pts", label: "PTS" },
  { key: "reb", label: "REB" },
  { key: "ast", label: "AST" },
  { key: "stl", label: "STL" },
  { key: "blk", label: "BLK" },
  { key: "fg3m", label: "3PM" },
  { key: "fgPct", label: "FG%" },
  { key: "ftPct", label: "FT%" },
  { key: "to", label: "TO" },
];

export type ContractRankSource = "live" | "priorLocked" | "unranked";
export type BlendPreset = "nbaStyle" | "balanced" | "conservative";

export type AvoraRow = {
  playerId: number;
  name: string;
  position: string | null;
  team: string | null;
  headshot: string | null;
  gamesPlayed: number;
  /** Live Rank in season, locked rank in the offseason. */
  rank: number | null;
  score: number | null;
  liveRank: number | null;
  contractRank: number | null;
  contractScore: number | null;
  contractSource: ContractRankSource;
  categories: Record<AvoraCategory, number | null>;
};

export type AvoraList = {
  mode: "live" | "locked" | null;
  season: number | null;
  runDate: string | null;
  weights: Record<AvoraCategory, number>;
  gameCutoff: number;
  total: number;
  rows: AvoraRow[];
};

export type AvoraSeason = {
  season: number;
  origin: string;
  gamesPlayed: number;
  score: number | null;
  liveRank: number | null;
  contractRank: number | null;
  contractScore: number | null;
  contractSource: ContractRankSource;
  carriedFromSeason: number | null;
  categories: Record<AvoraCategory, number | null>;
};

export type AvoraPlayer = {
  playerId: number;
  name: string;
  /** The one rank to show: Live Rank in season, locked rank in the offseason. */
  shown: {
    mode: "live" | "locked";
    season: number;
    rank: number | null;
    score: number | null;
    gamesPlayed: number;
    categories: Record<AvoraCategory, number | null>;
  } | null;
  live: (Omit<AvoraSeason, "origin" | "carriedFromSeason"> & {
    runDate: string;
  }) | null;
  seasons: AvoraSeason[];
  askUsesPreviousSeason: boolean;
  blend: {
    preset: BlendPreset;
    label: string;
    score: number | null;
    parts: { season: number; score: number; pct: number }[];
  };
};

export type PayAnchor = { perTeam: number; pct: number };

export type AvoraPayCurve = {
  mode: "live" | "locked" | null;
  season: number | null;
  teamCount: number;
  salaryCap: number | null;
  anchors: (PayAnchor & {
    position: number;
    score: number;
    amount: number | null;
  })[];
  /** V7: the fixed anchor at 13 per team, set at each player's own minimum. */
  minimumAnchor?: {
    perTeam: number;
    position: number | null;
    score: number | null;
  };
};

export type AvoraSettings = {
  poolSize: number;
  poolPasses: number;
  categoryCap: number;
  gameCutoff: number;
  noPriorGameCutoff: number;
  payCurve: PayAnchor[];
  enabledBlendPresets: BlendPreset[];
  updatedAt: string | null;
  categories: {
    season: number;
    source: string;
    fromSeason: number | null;
    weights: { key: AvoraCategory; weight: number }[];
  } | null;
  mode: { mode: "live" | "locked"; season: number } | null;
};

// V6 Phase 3: honors (PDF page 8).
export type HonorType =
  | "mvfp"
  | "allFantasy1"
  | "allFantasy2"
  | "allFantasy3"
  | "allCategory";

export const HONOR_OPTIONS: { value: HonorType; label: string }[] = [
  { value: "mvfp", label: "MVFP" },
  { value: "allFantasy1", label: "All-Fantasy 1st Team" },
  { value: "allFantasy2", label: "All-Fantasy 2nd Team" },
  { value: "allFantasy3", label: "All-Fantasy 3rd Team" },
  { value: "allCategory", label: "All-Category" },
];

/** The 8 All-Category categories (every category but turnovers). */
export const HONOR_CATEGORIES = AVORA_CATEGORIES.filter((c) => c.key !== "to");

export type PlayerHonor = {
  season: number;
  seasonLabel: string;
  honor: HonorType;
  category: string;
  label: string;
  rank: number | null;
  value: number | null;
  source: "avora" | "league";
};

export type PriorHonors = {
  firstSeason: number;
  firstSeasonLabel: string;
  seasons: number[];
  honors: {
    id: number;
    season: number;
    seasonLabel: string;
    honor: HonorType;
    category: string;
    label: string;
    player: {
      id: number;
      name: string;
      position: string | null;
      headshot: string | null;
    };
  }[];
};

export const rankingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    avoraRankings: builder.query<
      AvoraList,
      { search?: string; limit?: number; offset?: number }
    >({
      query: (params) => ({ url: "/rankings/avora", params }),
      transformResponse: (r: ApiResponse<AvoraList>) => unwrap(r),
      providesTags: ["Rankings"],
    }),

    avoraPlayer: builder.query<
      AvoraPlayer,
      { playerId: number; preset?: BlendPreset }
    >({
      query: ({ playerId, preset }) => ({
        url: `/rankings/avora/players/${playerId}`,
        params: preset ? { preset } : undefined,
      }),
      transformResponse: (r: ApiResponse<AvoraPlayer>) => unwrap(r),
      providesTags: ["Rankings"],
    }),

    avoraPayCurve: builder.query<AvoraPayCurve, { teams: number; cap?: number }>(
      {
        query: (params) => ({ url: "/rankings/avora/pay-curve", params }),
        transformResponse: (r: ApiResponse<AvoraPayCurve>) => unwrap(r),
        providesTags: ["Rankings"],
      },
    ),

    avoraSettings: builder.query<AvoraSettings, void>({
      query: () => "/rankings/avora/settings",
      transformResponse: (r: ApiResponse<AvoraSettings>) => unwrap(r),
      providesTags: ["Rankings"],
    }),

    updateAvoraSettings: builder.mutation<
      AvoraSettings,
      Partial<
        Pick<
          AvoraSettings,
          | "poolSize"
          | "poolPasses"
          | "categoryCap"
          | "gameCutoff"
          | "noPriorGameCutoff"
          | "payCurve"
          | "enabledBlendPresets"
        >
      >
    >({
      query: (body) => ({
        url: "/rankings/avora/settings",
        method: "PATCH",
        body,
      }),
      transformResponse: (r: ApiResponse<AvoraSettings>) => unwrap(r),
      invalidatesTags: ["Rankings"],
    }),

    runAvoraRankings: builder.mutation<unknown, void>({
      query: () => ({ url: "/rankings/avora/run", method: "POST" }),
      transformResponse: (r: ApiResponse<unknown>) => unwrap(r),
      invalidatesTags: ["Rankings"],
    }),

    playerHonors: builder.query<
      PlayerHonor[],
      { leagueId: number; playerId: number }
    >({
      query: ({ leagueId, playerId }) =>
        `/leagues/${leagueId}/players/${playerId}/honors`,
      transformResponse: (r: ApiResponse<PlayerHonor[]>) => unwrap(r),
      providesTags: ["Honors"],
    }),

    priorHonors: builder.query<PriorHonors, number>({
      query: (leagueId) => `/leagues/${leagueId}/prior-honors`,
      transformResponse: (r: ApiResponse<PriorHonors>) => unwrap(r),
      providesTags: ["Honors"],
    }),

    addPriorHonor: builder.mutation<
      PriorHonors,
      {
        leagueId: number;
        playerId: number;
        season: number;
        honor: HonorType;
        category?: string;
      }
    >({
      query: ({ leagueId, ...body }) => ({
        url: `/leagues/${leagueId}/prior-honors`,
        method: "POST",
        body,
      }),
      transformResponse: (r: ApiResponse<PriorHonors>) => unwrap(r),
      invalidatesTags: ["Honors", "Dfa"],
    }),

    removePriorHonor: builder.mutation<
      PriorHonors,
      { leagueId: number; id: number }
    >({
      query: ({ leagueId, id }) => ({
        url: `/leagues/${leagueId}/prior-honors/${id}`,
        method: "DELETE",
      }),
      transformResponse: (r: ApiResponse<PriorHonors>) => unwrap(r),
      invalidatesTags: ["Honors", "Dfa"],
    }),

    playerAgentSettings: builder.query<PlayerAgentSettings, void>({
      query: () => "/player-agent/settings",
      transformResponse: (r: ApiResponse<PlayerAgentSettings>) => unwrap(r),
      providesTags: ["PlayerAgentSettings"],
    }),

    updatePlayerAgentSettings: builder.mutation<
      PlayerAgentSettings,
      Partial<
        Pick<
          PlayerAgentSettings,
          "dailyDropPct" | "rfaDailyDropPct" | "defaultRankTable" | "tuning"
        >
      >
    >({
      query: (body) => ({
        url: "/player-agent/settings",
        method: "PATCH",
        body,
      }),
      transformResponse: (r: ApiResponse<PlayerAgentSettings>) => unwrap(r),
      invalidatesTags: ["PlayerAgentSettings"],
    }),
  }),
});

export const {
  useAvoraRankingsQuery,
  useAvoraPlayerQuery,
  useAvoraPayCurveQuery,
  useAvoraSettingsQuery,
  useUpdateAvoraSettingsMutation,
  useRunAvoraRankingsMutation,
  usePlayerHonorsQuery,
  usePriorHonorsQuery,
  useAddPriorHonorMutation,
  useRemovePriorHonorMutation,
  usePlayerAgentSettingsQuery,
  useUpdatePlayerAgentSettingsMutation,
} = rankingsApi;
