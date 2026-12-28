import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";
import type { BlendPreset } from "./rankingsApi";
import type { ApiLeagueRole, LeagueVisibility } from "./leagueApi";

export type LeagueSetupMode = "startup" | "import";
export type FreeAgencyStyle = "dynamic" | "auction";
export type HardCapThreshold =
  "none" | "luxuryTax" | "firstApron" | "secondApron";

export const SETUP_MODE_LABEL: Record<LeagueSetupMode, string> = {
  startup: "Startup League",
  import: "Import League",
};

export const SETUP_MODE_BODY: Record<LeagueSetupMode, string> = {
  startup:
    "Build a new league using the startup player pool and draft process.",
  import:
    "Use imported player and existing contract data to establish the league.",
};

export const FREE_AGENCY_LABEL: Record<FreeAgencyStyle, string> = {
  dynamic: "Dynamic Free Agency",
  auction: "Bidding Auction",
};

export const HARD_CAP_LABEL: Record<HardCapThreshold, string> = {
  none: "None",
  luxuryTax: "Luxury Tax",
  firstApron: "First Apron",
  secondApron: "Second Apron",
};

export type TradingRules = {
  salaryMatching: boolean;
  apronRules: boolean;
  allowTradeExceptions: boolean;
  allowTradingTradeExceptions: boolean;
  allowDraftPickTrading: boolean;
  /** Rule 12.1 — how many drafts ahead a pick may be traded. */
  pickTradingWindowDrafts: number;
  commissionerTradeApproval: boolean;
  /**
   * V8 item 5 — the protection levels a traded pick may carry. Lottery
   * teams: null = by league size, 0 = draft order by standings, no lottery.
   * Max protection: null = half the league.
   */
  lotteryTeams: number | null;
  blockBottomLotteryProtections: boolean;
  maxPickProtection: number | null;
};

export type PositionSlots = {
  guard: number;
  forward: number;
  center: number;
  flex: number;
  bench: number;
  ir: number;
};

export type RosterRules = {
  minRosterSize: number;
  maxRosterSize: number;
  maxTwoWay: number;
  slots: PositionSlots;
  pregameLockMinutes: number;
};

export const PREGAME_LOCK_OPTIONS: {
  value: number;
  label: string;
  headline: string;
}[] = [
  { value: 5, label: "5 mins", headline: "Strictest - closest to tip-off" },
  { value: 15, label: "15 mins", headline: "Light buffer window" },
  { value: 30, label: "30 mins", headline: "Half-hour pre-game cutoff" },
  { value: 60, label: "60 mins", headline: "Conservative - 1 hr before tip" },
];

export const SLOT_LABEL: Record<keyof PositionSlots, string> = {
  guard: "Guard",
  forward: "Forward",
  center: "Center",
  flex: "Flex",
  bench: "Bench",
  ir: "IR",
};

/**
 * The same multipliers the server uses. Kept here too so the panel can follow
 * the salary cap while it is being typed — scaling the saved thresholds by a
 * ratio cannot work once the saved cap is 0, which is where a new league starts.
 */
export const CAP_MULTIPLIERS = {
  salaryFloor: 0.9,
  luxuryTax: 1.215,
  firstApron: 1.2671,
  secondApron: 1.3439,
  maxPlayerSalary: 0.35,
} as const;

/** Worked out from salaryCap on the server, so never sent back. */
export type CapThresholds = {
  salaryFloor: number;
  luxuryTax: number;
  firstApron: number;
  secondApron: number;
  maxPlayerSalary: number;
};

export type LeagueSettings = {
  leagueId: number;
  setupMode: LeagueSetupMode;
  setupLocked: boolean;
  /**
   * V5 — the commissioner's import deadline (ISO). Until it passes, setup
   * data such as the Repeat Taxpayer history is edited freely; after it, a
   * change is an override posted to the league activity log.
   */
  importDeadline: string | null;
  freeAgencyStyle: FreeAgencyStyle;
  /** Client answer 6: when the style can change, and what blocks it. */
  freeAgencyStyleSwitch?: {
    style: FreeAgencyStyle;
    canSwitch: boolean;
    locked: boolean;
    lockFrom: string;
    lockUntil: string;
    pending: string[];
  };
  /** Dynamic FA: the moratorium opens 72 (or 48) hours before free agency. */
  moratoriumHours?: 48 | 72;
  /** Dynamic FA: free agency closes when the playoffs start, or at the trade deadline. */
  faCloses?: "playoffsStart" | "tradeDeadline";
  trading: TradingRules;
  /** V6 Phase 2: how the Avora ask blends seasons. */
  seasonBlendPreset?: BlendPreset;
  /** NBA-style plus whatever the Super Admin switched on. */
  seasonBlendPresetOptions?: BlendPreset[];
  /** The preset this season's market locked at the own window, if it has. */
  seasonBlendPresetLocked?: BlendPreset | null;
  salaryCap: number;
  /** Article 2 — the rate future league years are projected at, per cent. */
  capGrowthPct: number;
  minPlayerSalary: number;
  hardCapEnabled: boolean;
  hardCapThreshold: HardCapThreshold;
  roster: RosterRules;
  /** V6 3.2 / Rule 10.13 — the waiver period and priority. */
  waivers: {
    periodHours: number;
    priority: WaiverPriorityMode;
    /** Team ids, highest priority first; used in custom mode. */
    order: number[];
  };
  thresholds: CapThresholds;
  updatedAt: string;
};

export type WaiverPriorityMode = "reverseStandings" | "custom";

// The payload is flat even though the response nests the trading rules,
// because PATCH only ever carries the keys that actually changed.
export type LeagueSettingsPatch = Partial<
  TradingRules & {
    setupMode: LeagueSetupMode;
    importDeadline: string | null;
    freeAgencyStyle: FreeAgencyStyle;
    moratoriumHours: 48 | 72;
    faCloses: "playoffsStart" | "tradeDeadline";
    seasonBlendPreset: BlendPreset;
    salaryCap: number;
    capGrowthPct: number;
    minPlayerSalary: number;
    hardCapEnabled: boolean;
    hardCapThreshold: HardCapThreshold;
    minRosterSize: number;
    maxRosterSize: number;
    maxTwoWay: number;
    slotGuard: number;
    slotForward: number;
    slotCenter: number;
    slotFlex: number;
    slotBench: number;
    slotIr: number;
    pregameLockMinutes: number;
    waiverPeriodHours: number;
    waiverPriority: WaiverPriorityMode;
    waiverOrder: number[];
  }
>;

export type LeagueIdentity = {
  id: number;
  name: string;
  logo: string | null;
  visibility: LeagueVisibility;
  teamCount: number;
  season: string;
};

export type LeagueMember = {
  userId: number;
  name: string;
  email: string;
  image: string | null;
  role: ApiLeagueRole;
  hasTeam: boolean;
  /** The team they manage in this league, or null when they hold none. */
  team: { id: number; name: string; abbr: string; logo: string | null } | null;
  joinedAt: string;
};

export const leagueSettingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueSettings: builder.query<LeagueSettings, number>({
      query: (leagueId) => `/leagues/${leagueId}/settings`,
      transformResponse: (r: ApiResponse<LeagueSettings>) => unwrap(r),
      providesTags: (_result, _error, leagueId) => [
        { type: "LeagueSettings" as const, id: leagueId },
      ],
    }),

    updateLeagueSettings: builder.mutation<
      LeagueSettings,
      { leagueId: number; patch: LeagueSettingsPatch }
    >({
      query: ({ leagueId, patch }) => ({
        url: `/leagues/${leagueId}/settings`,
        method: "PATCH",
        body: patch,
      }),
      transformResponse: (r: ApiResponse<LeagueSettings>) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "LeagueSettings" as const, id: leagueId },
        { type: "Waivers" as const, id: leagueId },
      ],
    }),

    // Puts the league back on the Super Admin's cap for the season; the
    // server records it in the league activity log.
    resetSalaryCap: builder.mutation<LeagueSettings, { leagueId: number }>({
      query: ({ leagueId }) => ({
        url: `/leagues/${leagueId}/settings/salary-cap/reset`,
        method: "POST",
      }),
      transformResponse: (r: ApiResponse<LeagueSettings>) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "LeagueSettings" as const, id: leagueId },
        { type: "Waivers" as const, id: leagueId },
      ],
    }),

    updateLeague: builder.mutation<
      LeagueIdentity,
      {
        leagueId: number;
        patch: {
          name?: string;
          logo?: string | null;
          visibility?: LeagueVisibility;
        };
      }
    >({
      query: ({ leagueId, patch }) => ({
        url: `/leagues/${leagueId}`,
        method: "PATCH",
        body: patch,
      }),
      transformResponse: (r: ApiResponse<LeagueIdentity>) => unwrap(r),
      // The league name and logo show up in the league list too.
      invalidatesTags: ["Leagues"],
    }),

    leagueMembers: builder.query<LeagueMember[], number>({
      query: (leagueId) => `/leagues/${leagueId}/members`,
      transformResponse: (r: ApiResponse<LeagueMember[]>) => unwrap(r),
      providesTags: (_result, _error, leagueId) => [
        { type: "LeagueMembers" as const, id: leagueId },
      ],
    }),

    addCoCommissioner: builder.mutation<
      { userId: number; role: ApiLeagueRole },
      { leagueId: number; userId: number }
    >({
      query: ({ leagueId, userId }) => ({
        url: `/leagues/${leagueId}/co-commissioners`,
        method: "POST",
        body: { userId },
      }),
      transformResponse: (
        r: ApiResponse<{ userId: number; role: ApiLeagueRole }>,
      ) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "LeagueMembers" as const, id: leagueId },
      ],
    }),

    removeCoCommissioner: builder.mutation<
      { userId: number; role: ApiLeagueRole },
      { leagueId: number; userId: number }
    >({
      query: ({ leagueId, userId }) => ({
        url: `/leagues/${leagueId}/co-commissioners/${userId}`,
        method: "DELETE",
      }),
      transformResponse: (
        r: ApiResponse<{ userId: number; role: ApiLeagueRole }>,
      ) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "LeagueMembers" as const, id: leagueId },
      ],
    }),
  }),
});

export const {
  useLeagueSettingsQuery,
  useUpdateLeagueSettingsMutation,
  useResetSalaryCapMutation,
  useUpdateLeagueMutation,
  useLeagueMembersQuery,
  useAddCoCommissionerMutation,
  useRemoveCoCommissionerMutation,
} = leagueSettingsApi;
