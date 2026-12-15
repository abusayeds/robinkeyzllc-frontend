import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";
import type { PlayerCandidate } from "./playerImportApi";

// Dynamic Free Agency, Part 0 — the Super Admin's player rankings import and
// the player agent's tunable numbers.

export type RankingType = "final" | "current";

export type RankingRowStatus =
  | "ok"
  | "picked"
  | "skipped"
  | "invalid"
  | "notFound"
  | "needsReview"
  | "duplicatePlayer";

/** Rows that must be picked or left out before the import can be confirmed. */
export const BLOCKING_STATUSES: ReadonlySet<RankingRowStatus> = new Set([
  "invalid",
  "notFound",
  "needsReview",
  "duplicatePlayer",
]);

export const RANKING_STATUS_LABEL: Record<RankingRowStatus, string> = {
  ok: "Matched",
  picked: "Picked",
  skipped: "Left out",
  invalid: "Unreadable",
  notFound: "No match",
  needsReview: "More than one match",
  duplicatePlayer: "Player twice",
};

export type RankingPreviewRow = {
  lineNumber: number;
  player: string;
  rank: number | null;
  rawRank: string;
  status: RankingRowStatus;
  playerId: number | null;
  matchedName: string | null;
  message: string | null;
  duplicateRank: boolean;
  candidates: PlayerCandidate[];
};

export type RankingPreview = {
  dryRun: boolean;
  importId: number | null;
  summary: {
    seasonStartYear: number;
    season: string;
    type: RankingType;
    label: string;
    total: number;
    ready: number;
    needsAttention: number;
    skipped: number;
    duplicateRanks: number;
    missingSinceLast: number;
    ignoredColumns: string[];
    previous: { id: number; label: string; importedAt: string } | null;
  };
  rows: RankingPreviewRow[];
  missing: { playerId: number; name: string; rank: number }[];
};

export type RowPick = { lineNumber: number; playerId: number | null };

export type RankingImportSummary = {
  id: number;
  seasonStartYear: number;
  season: string;
  type: RankingType;
  label: string;
  filename: string | null;
  rowCount: number;
  skippedCount: number;
  importedAt: string;
  importedBy: { id: number; name: string } | null;
  isLatest: boolean;
};

export type RankingImportDetail = Omit<RankingImportSummary, "isLatest"> & {
  ranks: {
    rank: number;
    sourceName: string;
    player: { id: number; name: string; position: string | null };
  }[];
};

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

    importRankings: builder.mutation<
      RankingPreview,
      { file: File; picks: RowPick[]; dryRun: boolean }
    >({
      query: ({ file, picks, dryRun }) => {
        const body = new FormData();
        body.append("file", file);
        if (picks.length > 0) body.append("picks", JSON.stringify(picks));
        return {
          url: `/rankings/import${dryRun ? "?dryRun=true" : ""}`,
          method: "POST",
          body,
        };
      },
      transformResponse: (r: ApiResponse<RankingPreview>) => unwrap(r),
      invalidatesTags: (result) =>
        result && !result.dryRun ? ["Rankings"] : [],
    }),

    rankingImports: builder.query<RankingImportSummary[], void>({
      query: () => "/rankings/imports",
      transformResponse: (r: ApiResponse<RankingImportSummary[]>) => unwrap(r),
      providesTags: ["Rankings"],
    }),

    rankingImport: builder.query<RankingImportDetail, number>({
      query: (id) => `/rankings/imports/${id}`,
      transformResponse: (r: ApiResponse<RankingImportDetail>) => unwrap(r),
      providesTags: ["Rankings"],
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
  useImportRankingsMutation,
  useRankingImportsQuery,
  useRankingImportQuery,
  usePlayerAgentSettingsQuery,
  useUpdatePlayerAgentSettingsMutation,
} = rankingsApi;
