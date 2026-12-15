import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";
import type { ContractSeason, SlotType } from "./rosterApi";

/** Article 3 of the AVORA CBA — the five tiers, named as the rule book names them. */
export type Tier =
  | "capNotSet"
  | "belowCap"
  | "overCap"
  | "luxuryTax"
  | "firstApron"
  | "secondApron";

/**
 * One set of names for the whole app — badges, validation lines, cap
 * summaries, the rule book. The app used to mix "At Tax", "Luxury Tax",
 * "Over Cap, Below Tax", "1st Apron" and "First Apron" for overlapping
 * things. "First" and "Second" are spelled out; never "1st"/"2nd".
 */
export const TIER_LABEL: Record<Tier, string> = {
  capNotSet: "Cap not set",
  belowCap: "Under the Cap",
  overCap: "Over the Cap",
  luxuryTax: "Taxpayer",
  firstApron: "First Apron",
  secondApron: "Second Apron",
};

/** The four thresholds, named the same way wherever they are listed. */
export const CAP_LINE_LABEL = {
  salaryCap: "Salary Cap",
  luxuryTax: "Luxury Tax",
  firstApron: "First Apron",
  secondApron: "Second Apron",
} as const;

/** Calm for healthy, warmer the further over a team is. */
export const TIER_TONE: Record<Tier, string> = {
  capNotSet: "bg-brand-soft text-brand-muted",
  belowCap: "bg-brand-cta/15 text-brand-cta-dark",
  overCap: "bg-amber-100 text-amber-700",
  luxuryTax: "bg-orange-100 text-orange-700",
  firstApron: "bg-red-100 text-red-600",
  secondApron: "bg-red-200 text-red-700",
};

/** One season of a contract, as the commissioner's edit screen sends it. */
export type ContractYearEdit = {
  seasonStartYear: number;
  salary: number;
  optionType: "player" | "team" | "earlyTermination" | null;
  guaranteeType: "full" | "partial" | "none";
  guaranteedAmount: number | null;
};

export type SalaryContract = {
  id: number;
  leaguePlayerId: number;
  playerId: number;
  name: string;
  position: string | null;
  type: string;
  signedVia: string;
  slotType: SlotType;
  birdYears: number;
  /** Rule 10.11 — not in the NBA feed; AVORA counts it and it can be corrected. */
  yearsOfService: number | null;
  yearsOfServiceEstimated: boolean;
  /** V6: typed by a commissioner; otherwise worked out from the draft year. */
  yearsOfServiceOverride?: boolean;
  isRightsHeld: boolean;
  startSeasonStartYear: number;
  endSeasonStartYear: number;
  years: number;
  rfaOnExpiry: boolean;
  salary: number;
  capHit: number;
  optionType: "player" | "team" | "earlyTermination" | null;
  guaranteeType: "full" | "partial" | "none" | null;
  guaranteedAmount: number | null;
  seasons: ContractSeason[];
};

export type DeadMoneyRow = {
  id: number;
  /** Null for the Second-Apron repeater charge, which belongs to no player. */
  playerId: number | null;
  name: string;
  amount: number;
  isStretched: boolean;
  /** V5 — waiver dead money, or the Second-Apron repeater charge. */
  kind: "waiver" | "repeaterCharge";
};

/** V5 — where a team stood on one season's Tax Day (the trade deadline). */
export type TaxPill = "under" | "overTax" | "overSecondApron";

export const TAX_PILL_LABEL: Record<TaxPill, string> = {
  under: "Under",
  overTax: "Over tax",
  overSecondApron: "Over 2nd apron",
};

/** The order a tap cycles a pill through on the editor. */
export const TAX_PILL_CYCLE: TaxPill[] = ["under", "overTax", "overSecondApron"];

export const isOverTaxPill = (pill: TaxPill | null) =>
  pill === "overTax" || pill === "overSecondApron";

export type TaxHistoryPill = {
  seasonStartYear: number;
  /** Null when nothing is recorded for that season (a startup league). */
  status: TaxPill | null;
  source: "taxDay" | "commissioner" | null;
};

/** A team's previous four Tax Days, oldest first, and what they add up to. */
export type TeamTaxHistory = {
  pills: TaxHistoryPill[];
  overCount: number;
  /** 3 or more of the last 4 over the tax. Fixed for the league year. */
  isRepeater: boolean;
  /** One more season over the tax would make it a Repeat Taxpayer. */
  oneSeasonAway: boolean;
};

/** "22-23" from 2022. */
export const shortSeasonLabel = (start: number) =>
  `${String(start % 100).padStart(2, "0")}-${String((start + 1) % 100).padStart(2, "0")}`;

/** V6 — which cap hold rule produced a hold's amount. */
export type CapHoldRule =
  | "declinedOption"
  | "nonBirdMinimum"
  | "birdRookieScale"
  | "bird"
  | "earlyBird"
  | "nonBird"
  | "qualifyingOffer"
  | "entered"
  | "unknown";

export type CapHoldRow = {
  id: number;
  leaguePlayerId?: number;
  playerId: number;
  name: string;
  amount: number;
  isQualifyingOffer: boolean;
  /** V6 — null on a hold written before the cap hold rules existed. */
  rule?: CapHoldRule | null;
  /** One line explaining the amount: "Bird · 190% of $8.0M". */
  basis?: string | null;
  previousSalary?: number | null;
  percent?: number | null;
  limit?: "minimum" | "maximum" | null;
  /** A declined rookie option: his own team can't re-sign him above this. */
  reSignCeiling?: number | null;
  birdYears?: number;
};

export type SalaryTeam = {
  id: number;
  name: string;
  abbr: string;
  color: string;
  logo: string | null;
  payroll: number;
  deadMoney: number;
  capHolds: number;
  totalCommitted: number;
  /** V6 — what the tax and aprons read: everything but the cap holds. */
  taxSalary?: number;
  /** Null when the league has not set a cap — there is nothing to have room under. */
  capSpace: number | null;
  tier: Tier;
  tierLabel: string;
  /** Rule 3.5 — tracked and shown, with no penalty in Version 1. */
  belowFloor: boolean;
  contractCount: number;
  contracts: SalaryContract[];
  /** V5 — Repeat Taxpayer history. */
  taxHistory: TeamTaxHistory | null;
  deadMoneyRows: DeadMoneyRow[];
  capHoldRows: CapHoldRow[];
};

export type SalaryCap = {
  salaryCap: number;
  /** Whether these came from the app's figures or the league's own (Rule 2.1). */
  source: "default" | "custom";
  minPlayerSalary: number;
  hardCapEnabled: boolean;
  hardCapThreshold: string | null;
  salaryFloor: number;
  luxuryTax: number;
  firstApron: number;
  secondApron: number;
  averagePlayerSalary: number;
  /** Rule 10.2 — the maximum depends on years of service. */
  maxSalary0to6: number;
  maxSalary7to9: number;
  maxSalary10Plus: number;
  nonTaxpayerMle: number;
  taxpayerMle: number;
  roomException: number;
  biAnnualException: number;
};

export type SalaryOverview = {
  seasonStartYear: number;
  cap: SalaryCap;
  /** V5 — what the Repeat Taxpayer editor needs for every team. */
  taxHistoryEditor: {
    /** The four seasons the pills stand for, oldest first. */
    seasons: number[];
    importDeadline: string | null;
    /** After it, a saved change is an override logged for every owner. */
    deadlinePassed: boolean;
  };
  teams: SalaryTeam[];
};

/**
 * The tag a season carries on screen, in the file's own shorthand.
 *
 * Takes the two fields rather than a whole season row, because the figures for
 * the current season are already flattened onto the contract and looking them
 * up again by amount would match the wrong year whenever two seasons pay the
 * same.
 */
export const seasonTag = (season: {
  optionType: ContractSeason["optionType"];
  guaranteeType: ContractSeason["guaranteeType"] | null;
}): string | null => {
  if (season.optionType === "player") return "PO";
  if (season.optionType === "team") return "TO";
  if (season.optionType === "earlyTermination") return "ETO";
  if (season.guaranteeType === "none") return "NG";
  if (season.guaranteeType === "partial") return "PG";
  return null;
};

export const salaryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueSalaries: builder.query<
      SalaryOverview,
      { leagueId: number; season?: number }
    >({
      query: ({ leagueId, season }) =>
        season
          ? `/leagues/${leagueId}/salaries?season=${season}`
          : `/leagues/${leagueId}/salaries`,
      transformResponse: (r: ApiResponse<SalaryOverview>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
      ],
    }),

    // Imports and real life disagree, so a commissioner has to be able to fix
    // one contract without re-uploading a whole league.
    editContract: builder.mutation<
      { contractId: number; playerName: string; updated: number },
      { leagueId: number; contractId: number; years: ContractYearEdit[] }
    >({
      query: ({ leagueId, contractId, years }) => ({
        url: `/leagues/${leagueId}/salaries/contracts/${contractId}`,
        method: "PATCH",
        body: { years },
      }),
      transformResponse: (
        r: ApiResponse<{
          contractId: number;
          playerName: string;
          updated: number;
        }>,
      ) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
        { type: "Rosters" as const, id: leagueId },
      ],
    }),
    /**
     * Bird years and experience, neither of which the NBA feed carries.
     *
     * Bird years belong to this league's copy of the player; years of service
     * belongs to the player and is shared by every league. Either may be sent
     * on its own.
     */
    editPlayerService: builder.mutation<
      {
        leaguePlayerId: number;
        playerName: string;
        birdYears: number | null;
        yearsOfService: number | null;
        birdRightsTeamId: number | null;
      },
      {
        leagueId: number;
        leaguePlayerId: number;
        birdYears?: number;
        yearsOfService?: number;
        /** V6: drop the override and use the figure from his draft year. */
        yearsOfServiceAuto?: boolean;
        /** Null clears it; leaving it out keeps whatever is stored. */
        birdRightsTeamId?: number | null;
      }
    >({
      query: ({ leagueId, leaguePlayerId, ...body }) => ({
        url: `/leagues/${leagueId}/salaries/players/${leaguePlayerId}/service`,
        method: "PATCH",
        body,
      }),
      transformResponse: (
        r: ApiResponse<{
          leaguePlayerId: number;
          playerName: string;
          birdYears: number | null;
          yearsOfService: number | null;
          birdRightsTeamId: number | null;
        }>,
      ) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
        { type: "Rosters" as const, id: leagueId },
        // The commissioner edits these from the free agent list too, so that
        // screen has to be told as well.
        { type: "FreeAgency" as const, id: leagueId },
        // V6: a free agent's minimum and maximum follow his years of service.
        "Dfa" as const,
      ],
    }),
    /**
     * V5 — one team's four Repeat Taxpayer pills. The commissioner and the
     * Super Admin may both save them; after the import deadline the change
     * is posted to the league activity log.
     */
    saveTaxHistory: builder.mutation<
      TeamTaxHistory & { changed: number; loggedAsOverride: boolean },
      {
        leagueId: number;
        teamId: number;
        pills: { seasonStartYear: number; status: TaxPill | null }[];
      }
    >({
      query: ({ leagueId, teamId, pills }) => ({
        url: `/leagues/${leagueId}/tax-history/teams/${teamId}`,
        method: "PUT",
        body: { pills },
      }),
      transformResponse: (
        r: ApiResponse<
          TeamTaxHistory & { changed: number; loggedAsOverride: boolean }
        >,
      ) => unwrap(r),
      // Exceptions and trade checks read the status, and an override posts
      // to the league news.
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
        { type: "Rosters" as const, id: leagueId },
        // League news is cached under the trades tag.
        { type: "Trades" as const, id: leagueId },
      ],
    }),
  }),
});

export const {
  useLeagueSalariesQuery,
  useEditContractMutation,
  useEditPlayerServiceMutation,
  useSaveTaxHistoryMutation,
} = salaryApi;

/** Article 4 — the two ceilings a move can buy. */
export type HardCapApron = "firstApron" | "secondApron";

/**
 * Rule 4.7 — what a hard-capped team is owed on screen: the ceiling, the room
 * left under it, and which move bought it.
 *
 * `apron` is null for most teams most of the time, which is the whole point of
 * Article 4: a hard cap is earned, not a tier every team sits in.
 */
export type TeamHardCap = {
  team: { id: number; name: string; abbr: string; logo: string | null };
  teamSalary: number;
  apron: HardCapApron | null;
  apronLabel: string | null;
  ceiling: number | null;
  committed: number;
  room: number | null;
  pass: boolean;
  shortfall: number;
  message: string;
  trigger: string | null;
  triggerLabel: string | null;
  rosterCount: number;
  rosterMinimum: number;
  rookieMinimum: number;
};

export type LeagueHardCaps = {
  seasonStartYear: number;
  teams: TeamHardCap[];
};

export const hardCapApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueHardCaps: builder.query<LeagueHardCaps, { leagueId: number }>({
      query: ({ leagueId }) => `/leagues/${leagueId}/cap/hard-caps`,
      transformResponse: (r: ApiResponse<LeagueHardCaps>) => unwrap(r),
      // A processed trade is what creates one, and trades already invalidate
      // Salaries, so no extra tag has to be minted for this.
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
      ],
    }),
  }),
});

export const { useLeagueHardCapsQuery } = hardCapApi;

/**
 * V5 — how a league's Average Player Salary was reached.
 *
 * Average = total league salaries ÷ (teams × 13.2), to the nearest $1,000.
 * The estimate the rules read during a season is that average × 104.5%,
 * except in a league's first season, which has no prior year to grow from.
 */
export type LeagueAverageSalary = {
  seasonStartYear: number;
  average: number;
  estimatedAverage: number;
  status: "locked" | "provisional" | "projected";
  method: "firstSeason" | "rollover" | null;
  sourceSeasonStartYear: number | null;
  totalSalaries: number | null;
  teamCount: number;
  divisor: number;
  fromNbaSalaries: boolean;
  lockedAt: string | null;
};

export type LeagueCap = SalaryCap & { averageSalary: LeagueAverageSalary };

export const leagueCapApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueCap: builder.query<LeagueCap, { leagueId: number }>({
      query: ({ leagueId }) => `/leagues/${leagueId}/cap`,
      transformResponse: (r: ApiResponse<LeagueCap>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
      ],
    }),
  }),
});

export const { useLeagueCapQuery } = leagueCapApi;

export type OutlookSeason = {
  seasonStartYear: number;
  payroll: number;
  deadMoney: number;
  capHolds: number;
  committed: number;
  /** V6 — committed less cap holds: what the tax and aprons read. */
  taxSalary?: number;
  /** The cap this season is measured against, or 0 when none is entered. */
  salaryCap: number;
  capSpace: number | null;
  /** Article 3 — the other lines, and the room under each. */
  salaryFloor: number;
  luxuryTax: number;
  luxuryTaxRoom: number | null;
  firstApron: number;
  firstApronRoom: number | null;
  secondApron: number;
  secondApronRoom: number | null;
  /** True when the figures were grown forward, not entered for this year. */
  capIsProjected: boolean;
  /** The payroll split four ways; the four add back up to `payroll`. */
  guaranteed: number;
  playerOptions: number;
  teamOptions: number;
  notGuaranteed: number;
  /** Share of the payroll held by the three biggest contracts, as a percent. */
  topThreeSharePct: number | null;
  /** Their surnames, in the order they earn. */
  topThreeNames: string[];
  playerCount: number;
  /** Rule 4.9 — counted apart from the 15. */
  twoWayCount: number;
  /** Article 6 — what this payroll could still sign with, that season. */
  exceptions: {
    key: string;
    label: string;
    /** Null for the minimum, which has no single figure. */
    amount: number | null;
    available: boolean;
    why: string | null;
    /**
     * V5 — set when the exception is out of reach because of a status rather
     * than the payroll, e.g. "repeatTaxpayer". The card then keeps the amount
     * on screen and colours the reason red.
     */
    blockedBy?: "repeatTaxpayer" | null;
    /** V6 Part 4 — set on an approved Disabled Player Exception. */
    expiresAt?: string | null;
  }[];
};

export type PayrollOutlook = {
  team: {
    id: number;
    name: string;
    abbr: string;
    color: string;
    logo: string | null;
  };
  firstSeasonStartYear: number;
  /** This season's cap. Each season below carries its own. */
  salaryCap: number;
  /**
   * True only while a league still holds one cap for every season. Article 2
   * stores a cap per league year, so a season the Super Admin has not entered
   * reads 0 and the page shows a dash rather than this year's figure.
   */
  capIsCurrentSeasonOnly: boolean;
  seasons: OutlookSeason[];
  /** V5 — the owner's read-only Tax History card, for this league year. */
  taxHistory: TeamTaxHistory & {
    restrictions: {
      /** A Repeat Taxpayer over the tax line right now. */
      active: boolean;
      /** How far over the tax line, or 0. */
      overBy: number;
      items: string[];
    };
    tradeExceptionsBlocked: boolean;
  };
};

export const payrollApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    payrollOutlook: builder.query<
      PayrollOutlook,
      { leagueId: number; teamId: number }
    >({
      query: ({ leagueId, teamId }) =>
        `/leagues/${leagueId}/salaries/outlook/${teamId}`,
      transformResponse: (r: ApiResponse<PayrollOutlook>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
      ],
    }),
  }),
});

export const { usePayrollOutlookQuery } = payrollApi;

/** V6 (client notes page 6) — the minimum salary scale at this league's cap. */
export type MinimumScale = {
  seasonStartYear: number;
  salaryCap: number;
  steps: {
    yearsOfService: number;
    /** The last step reads "10+". */
    isOrMore: boolean;
    percentOfCap: number;
    amount: number;
  }[];
  maximums: { years: string; percentOfCap: number; amount: number }[];
  capHolds: {
    /** The season just ended's average, locked at rollover. */
    leagueAverage: number;
    percents: {
      fullBirdAtOrAboveAvg: number;
      fullBirdBelowAvg: number;
      rookieAtOrAboveAvg: number;
      rookieBelowAvg: number;
      earlyBird: number;
      nonBird: number;
    };
  };
};

export const capHoldApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    minimumScale: builder.query<MinimumScale, { leagueId: number }>({
      query: ({ leagueId }) => `/leagues/${leagueId}/cap/minimum-scale`,
      transformResponse: (r: ApiResponse<MinimumScale>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
      ],
    }),

    /** V6 — work every calculated cap hold out again. Commissioners only. */
    recalculateCapHolds: builder.mutation<
      { updated: number },
      { leagueId: number }
    >({
      query: ({ leagueId }) => ({
        url: `/leagues/${leagueId}/cap/holds/recalculate`,
        method: "POST",
      }),
      transformResponse: (r: ApiResponse<{ updated: number }>) => unwrap(r),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
        { type: "Rosters" as const, id: leagueId },
      ],
    }),

    /**
     * V6 — renounce a free agent's rights: his hold comes off and the team
     * loses his Bird rights. The Contracts page action menu (V6 Part 3) uses it.
     */
    renounceRights: builder.mutation<
      unknown,
      { leagueId: number; teamId: number; leaguePlayerId: number }
    >({
      query: ({ leagueId, teamId, leaguePlayerId }) => ({
        url: `/leagues/${leagueId}/rosters/${teamId}/players/${leaguePlayerId}/renounce`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
        { type: "Rosters" as const, id: leagueId },
      ],
    }),
  }),
});

export const {
  useMinimumScaleQuery,
  useRecalculateCapHoldsMutation,
  useRenounceRightsMutation,
} = capHoldApi;

/** V6 — the dashboard's League finances card: every team on one scale. */
export type LeagueFinancesTeam = {
  id: number;
  name: string;
  abbr: string;
  color: string;
  logo: string | null;
  /** What the tax and the aprons read (no cap holds). */
  payroll: number;
  /** What the cap reads (cap holds included). */
  capSalary: number;
  capSpace: number | null;
  tier: Tier;
};

export type LeagueFinances = {
  seasonStartYear: number;
  lines: {
    salaryCap: number;
    luxuryTax: number;
    firstApron: number;
    secondApron: number;
  };
  teams: LeagueFinancesTeam[];
};

export const leagueFinancesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    leagueFinances: builder.query<LeagueFinances, { leagueId: number }>({
      query: ({ leagueId }) => `/leagues/${leagueId}/salaries/finances`,
      transformResponse: (r: ApiResponse<LeagueFinances>) => unwrap(r),
      providesTags: (_result, _error, { leagueId }) => [
        { type: "Salaries" as const, id: leagueId },
      ],
    }),
  }),
});

export const { useLeagueFinancesQuery } = leagueFinancesApi;
