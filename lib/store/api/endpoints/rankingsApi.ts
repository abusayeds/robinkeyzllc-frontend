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

export const rankingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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
  useImportRankingsMutation,
  useRankingImportsQuery,
  useRankingImportQuery,
  usePlayerAgentSettingsQuery,
  useUpdatePlayerAgentSettingsMutation,
} = rankingsApi;
