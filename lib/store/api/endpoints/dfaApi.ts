import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

// Dynamic Free Agency (client spec V1). Offers go to an automated player
// agent; nobody sees another team's live offers.

export type DfaFunding =
  | "capSpace"
  | "birdRights"
  | "nonBird"
  | "nonTaxpayerMle"
  | "taxpayerMle"
  | "roomMle"
  | "biAnnual"
  | "minimum"
  | "signAndTrade"
  | "disabledPlayerException";

export type DfaContractType =
  | "standard"
  | "supermax"
  | "nonGuaranteed"
  | "partiallyGuaranteed"
  | "veteranMinimum"
  | "rookieScale"
  | "twoWay"
  | "tenDay";

export type DfaOfferStatus =
  | "sent"
  | "countered"
  | "final"
  | "agreed"
  | "signed"
  | "declined"
  | "withdrawn"
  | "voided"
  | "matchWindow"
  | "matched"
  | "awaitingApproval"
  | "rejected"
  | "signedAndTraded";

export type Shape = "flat" | "rising" | "declining" | "custom";
export type Phase =
  | "beforeOwnWindow"
  | "ownWindow"
  | "moratorium"
  | "open"
  | "inSeason"
  | "closed";

export const STATUS_LABEL: Record<DfaOfferStatus, string> = {
  sent: "Waiting for reply",
  countered: "Countered",
  final: "Final offer sent",
  agreed: "Agreed",
  signed: "Signed",
  declined: "Declined",
  withdrawn: "Withdrawn",
  voided: "Voided",
  matchWindow: "Offer sheet: match window",
  matched: "Matched",
  awaitingApproval: "Awaiting approval",
  rejected: "Rejected",
  signedAndTraded: "Signed and traded",
};

export const PHASE_LABEL: Record<Phase, string> = {
  beforeOwnWindow: "Before free agency",
  ownWindow: "Own free agent window",
  moratorium: "Moratorium",
  open: "Free agency open",
  inSeason: "In-season free agency",
  closed: "Free agency closed",
};

export const CONTRACT_TYPE_LABEL: Record<DfaContractType, string> = {
  standard: "Standard",
  supermax: "Supermax",
  nonGuaranteed: "Non-guaranteed",
  partiallyGuaranteed: "Partially guaranteed",
  veteranMinimum: "Veteran minimum",
  rookieScale: "Rookie scale",
  twoWay: "Two-way",
  tenDay: "10-Day",
};

export type TeamLite = {
  id: number;
  name: string;
  abbr: string;
  logo: string | null;
};

export type DfaStatus = {
  style: "auction" | "dynamic";
  seasonStartYear: number;
  phase: Phase;
  mode: "ownWindow" | "moratorium" | "open" | "inSeason" | null;
  paused: boolean;
  pausedAt: string | null;
  temperature: "hot" | "normal" | "cold" | null;
  temperaturePct: number | null;
  /** V8 item 1: "Offseason free agency" or "In-season rules since Jan 8". */
  modeLabel: string | null;
  dates: Record<
    | "ownWindowAt"
    | "moratoriumAt"
    | "openAt"
    | "inSeasonAt"
    | "closesAt"
    | "complianceAt"
    | "optionDeadlineAt"
    | "qoDeadlineAt",
    string
  >;
  moratoriumHours: number;
  faCloses: "playoffsStart" | "tradeDeadline";
};

export type OwnOffer = {
  id: number;
  kind: "freeAgency" | "ownWindow" | "extension";
  status: DfaOfferStatus;
  funding: DfaFunding;
  fundingLabel?: string;
  contractType: DfaContractType;
  salaries: number[];
  playerOption: boolean;
  teamOption: boolean;
  reply: "meetsAsk" | "counter" | "declined" | "notEnough" | "agreed" | null;
  counterAsk: number | null;
  message: string | null;
  replyPending: boolean;
  offersUsed: number;
  isFinal: boolean;
  groupId: number | null;
  agreedAt: string | null;
  confirmDeadline: string | null;
  matchDeadline: string | null;
  isOfferSheet: boolean;
  cooldownUntil: string | null;
  burnedBridge: boolean;
  nearingDecision?: boolean;
  decisionAt?: string | null;
};

export type Breakdown = {
  marketValue: number;
  basis: string | null;
  /** V6: the ask leaves out this season (under 15 games when priced). */
  askUsesPreviousSeason?: boolean;
  /** Always 0 since V6 (age sets years only); older snapshots may differ. */
  agePct: number;
  temperaturePct: number;
  interestBumpPct: number;
  dropsApplied: number;
  isTop15: boolean;
  rank?: number | null;
  minimumTrack?: boolean;
};

export type BoardPlayer = {
  profileId: number;
  leaguePlayerId: number;
  player: {
    id: number;
    name: string;
    position: string | null;
    headshot: string | null;
  };
  status: "onMarket" | "agreed";
  rank: number | null;
  age: number;
  minimumTrack: boolean;
  isRestricted: boolean;
  homeTeam: TeamLite | null;
  askingRange: { low: number; high: number };
  /** V8 item 6: years by age; the 5th only from his own team with Bird rights. */
  wants: {
    min: number;
    max: number;
    playerOption: boolean;
    fifthOnlyFrom: string | null;
  };
  /** V8 item 6: his contract with the viewer's team just ended. */
  isOwn: boolean;
  /** Only to his own team, in the own window and the moratorium. */
  exactAsk: number | null;
  birdYears: number | null;
  agreedWith: TeamLite | null;
  myOffer: OwnOffer | null;
};

/** V6: the team's money on the free agency page, as the Trade Center card shows it. */
export type TeamFinances = {
  teamId: number;
  name: string;
  abbr: string;
  logo: string | null;
  tier: string;
  tierLabel: string;
  payroll: number;
  capSpace: number;
  /** Room under each line; negative means over it. */
  lines: { label: string; limit: number; room: number }[];
  roster: { count: number; max: number };
  twoWay: { count: number; max: number };
  hardCap: { apron: string; amount: number } | null;
};

export type Board = {
  status: DfaStatus;
  teamFinances: TeamFinances | null;
  players: BoardPlayer[];
};

/** V6: one of the team's earlier offers to this player, with his reply. */
export type PreviousOffer = {
  at: string;
  final: boolean;
  years: number;
  average: number;
  playerOption: boolean;
  teamOption: boolean;
  reply: string;
};

export type MyOffer = OwnOffer & {
  isSignAndTrade: boolean;
  sntTradeId: number | null;
  leaguePlayerId: number;
  player: { id: number; name: string; position: string | null };
  seasonStartYear: number;
};

export type FundingOption = {
  funding: DfaFunding;
  label: string;
  year1Cap: number | null;
  available: boolean;
  why: string | null;
  /** V6 (page 20): what a deal through this source looks like. */
  minYears: number;
  maxYears: number;
  maxRaisePct: number;
  hardCap: { apron: "first" | "second"; amount: number } | null;
};

export type SalaryRules = {
  year1Cap: number;
  year1CapReason: string;
  minimum: number;
  maxChangePct: number;
  minYears: number;
  maxYears: number;
  lengthReason: string | null;
  notes: string[];
};

export type LiveCheck = { ok: boolean; text: string };

export type CapImpact = {
  rows: {
    seasonStartYear: number;
    restOfRoster: number;
    thisDeal: number;
    teamTotal: number;
    /** Room under the tax line (cap holds don't count). */
    taxRoom?: number;
    projected: boolean;
    lines: {
      cap: number;
      tax: number;
      firstApron: number;
      secondApron: number;
    };
    lands: { level: "green" | "amber" | "red" | string; text: string };
  }[];
  summary: string;
  hardCap: { amount: number; apron: string } | null;
  /** Funding source, the hard cap it buys, in-season proration, extensions. */
  notes?: string[];
  /** V6: in-season, Year 1's prorated cap hit, shown under the salaries. */
  prorated?: { seasonStartYear: number; amount: number } | null;
};

export type GroupLite = {
  id: number;
  funding: DfaFunding;
  mode: "firstToAccept" | "priority";
  priority: number;
  timeoutDefault: "confirm" | "pass";
  size: number;
  full: boolean;
};

export type OfferScreen = {
  kind: "freeAgency" | "ownWindow";
  mode: string;
  phase: Phase;
  paused: boolean;
  seasonStartYear: number;
  player: {
    leaguePlayerId: number;
    homeTeamId: number | null;
    name: string;
    rank: number | null;
    age: number;
    yearsOfService: number;
    isRestricted: boolean;
    isTop15: boolean;
    minimumTrack: boolean;
    yearsWanted: number;
    wantsOption: boolean;
    maxSalary: number;
    minSalary: number;
    ask: number | null;
    range: { low: number; high: number } | null;
    rangeAtLength: { low: number; high: number } | null;
    breakdown: Breakdown;
    position: string | null;
  };
  market: {
    temperature: "hot" | "normal" | "cold" | null;
    temperaturePct: number;
  };
  team: {
    teamId: number;
    tier: string;
    isHome: boolean;
    capRoom: number;
    payroll: number;
    openStandard: number;
    openTwoWay: number;
    hardCap: { amount: number; apron: string } | null;
  };
  fundingOptions: FundingOption[];
  /** §20: what he'd need at each length (and his range at it, free agency). */
  neededByYears?: {
    years: number;
    average: number;
    range: { low: number; high: number } | null;
  }[];
  fill: {
    funding: DfaFunding;
    contractType: DfaContractType;
    years: number;
    shape: Shape;
    changePct: number;
    salaries: number[];
    playerOption: boolean;
    note: string | null;
    liveCheck: LiveCheck;
  };
  rules: SalaryRules;
  legalChangePcts: number[];
  limits: {
    allowed: number;
    used: number;
    cooldownUntil: string | null;
    burnedBridge: boolean;
    locked: boolean;
    finalAvailable: boolean;
    barred: boolean;
  };
  myOffer: OwnOffer | null;
  /** V6 (page 13): 10-day contracts, in-season only. */
  tenDay?: TenDayInfo;
  previousOffers?: PreviousOffer[];
  groups: GroupLite[];
  checklist: { label: string; ok: boolean }[];
};

export type TenDayInfo = {
  available: boolean;
  why: string | null;
  pay: number;
  days: number;
  opensAt: string;
  lastDayAt: string;
  signedWithTeam: number;
  limit: number;
};

export type OfferInput = {
  leaguePlayerId: number;
  funding: DfaFunding;
  contractType: DfaContractType;
  salaries: number[];
  shape?: Shape;
  changePct?: number;
  playerOption?: boolean;
  teamOption?: boolean;
  guaranteedAmounts?: number[];
  groupId?: number | null;
  newGroup?: {
    mode: "firstToAccept" | "priority";
    timeoutDefault: "confirm" | "pass";
  } | null;
  confirmSwitchRoute?: boolean;
  final?: boolean;
};

export type OfferPreview = {
  problems: string[];
  conflictingOfferIds: number[];
  rules: SalaryRules;
  legalChangePcts: number[];
  liveCheck: LiveCheck;
  rangeAtLength: { low: number; high: number } | null;
  topOfRange: number | null;
  checklist: { label: string; ok: boolean }[];
  capImpact: CapImpact;
};

export type Group = {
  id: number;
  funding: DfaFunding;
  fundingLabel: string;
  mode: "firstToAccept" | "priority";
  priority: number;
  timeoutDefault: "confirm" | "pass";
  pendingOfferId: number | null;
  pendingDeadline: string | null;
  hold: number;
  offers: {
    id: number;
    status: DfaOfferStatus;
    year1: number;
    rank: number | null;
    leaguePlayerId: number;
    name: string;
  }[];
};

export type AcceptedDeal = {
  offerId: number;
  leaguePlayerId: number;
  name: string;
  position: string | null;
  funding: DfaFunding;
  fundingLabel: string;
  contractType: DfaContractType;
  salaries: number[];
  playerOption: boolean;
  teamOption: boolean;
  twoWay: boolean;
  isSignAndTrade: boolean;
  agreedAt: string | null;
  confirmDeadline: string | null;
  canConfirm: boolean;
  problem: string | null;
  suggestedPosition: number;
  warning: string | null;
};

export type Accepted = {
  deals: AcceptedDeal[];
  suggestedOrder: number[];
  paused: boolean;
};

export type OfferSheet = {
  offerId: number;
  player: string;
  offeringTeam: string;
  salaries: number[];
  playerOption: boolean;
  teamOption: boolean;
  matchDeadline: string | null;
  canMatch: boolean;
  problem: string | null;
};

export type SntRequest = {
  offerId: number;
  tradeId: number | null;
  status: DfaOfferStatus;
  player: string;
  team: string;
  salaries: number[];
  fundingLabel: string;
  canPull: boolean;
};

export type Inbox = {
  offerSheetIds: number[];
  priorityPending: {
    id: number;
    pendingOfferId: number | null;
    pendingDeadline: string | null;
    timeoutDefault: string;
  }[];
  signAndTradeRequests: SntRequest[];
};

export type Deal = {
  contractId: number;
  team: TeamLite | null;
  contractType: DfaContractType;
  signedVia: string;
  fundingLabel: string;
  isSignAndTrade: boolean;
  years: {
    seasonStartYear: number;
    salary: number;
    optionType: string | null;
    guaranteeType: string;
    guaranteedAmount: number | null;
  }[];
  total: number;
  length: number;
} | null;

export type SignedPlayer = {
  profileId: number;
  seasonStartYear: number;
  leaguePlayerId: number;
  player: {
    id: number;
    name: string;
    position: string | null;
    headshot: string | null;
  };
  decidedAt: string | null;
  deal: Deal;
};

export type SignedViewOwnerOffer = {
  place: number;
  team: TeamLite;
  chosen: boolean;
  funding: DfaFunding;
  fundingLabel: string;
  contractType: DfaContractType;
  salaries: number[];
  total: number;
  playerOption: boolean;
  teamOption: boolean;
  isSignAndTrade: boolean;
  isOfferSheet: boolean;
};

export type SignedViewFullOffer = {
  id: number;
  team: TeamLite;
  kind: string;
  status: DfaOfferStatus;
  chosen: boolean;
  funding: DfaFunding;
  fundingLabel: string;
  contractType: DfaContractType;
  salaries: number[];
  total: number;
  playerOption: boolean;
  teamOption: boolean;
  twoWay: boolean;
  value: number;
  aav: number;
  adjustments: unknown;
  offersUsed: number;
  burnedBridge: boolean;
  isFinal: boolean;
  reply: string | null;
  counterAsk: number | null;
  message: string | null;
  withdrawnAt: string | null;
  withdrawnBy: string | null;
  closedReason: string | null;
  isOfferSheet: boolean;
  isSignAndTrade: boolean;
  sentAt: string;
  agreedAt: string | null;
  signedAt: string | null;
  revisions: {
    seq: number;
    event: string;
    status: DfaOfferStatus;
    salaries: number[];
    playerOption: boolean;
    teamOption: boolean;
    funding: DfaFunding;
    value: number;
    adjustments: unknown;
    counterAsk: number | null;
    note: string | null;
    at: string;
  }[];
};

type SignedViewHead = {
  profileId: number;
  player: { id: number; name: string; position: string | null };
  age: number;
  rank: number | null;
  deal: Deal;
  whyHeChose: string | null;
  decidedAt: string | null;
};

export type SignedView =
  | (SignedViewHead & { access: "owner"; offers: SignedViewOwnerOffer[] })
  | (SignedViewHead & {
      access: "full";
      agent: Record<string, unknown>;
      offers: SignedViewFullOffer[];
    });

export type ExtensionPreview = {
  problems: string[];
  liveCheck?: LiveCheck;
  /** Fix to nearest legal amounts (§20), when there are problems. */
  fixed?: number[] | null;
  capImpact?: CapImpact;
};

export type ExtensionScreen =
  | { eligible: false; reason: string }
  | {
      eligible: true;
      name: string;
      kind: string;
      window: unknown;
      rank: number | null;
      ask: number;
      askUsesPreviousSeason?: boolean;
      yearsWanted: number;
      wantsOption: boolean;
      limit: number;
      limitRule: string;
      max: number;
      startSeason: number;
      rules: SalaryRules;
      legalChangePcts: number[];
      offersLeft: number;
      neededByYears?: { years: number; average: number }[];
      fill: {
        salaries: number[];
        shape: Shape;
        changePct: number;
        playerOption: boolean;
        note: string | null;
      };
      note: string;
      lastOffer: OwnOffer | null;
      previousOffers?: PreviousOffer[];
    };

export type ExtensionInput = {
  salaries: number[];
  playerOption?: boolean;
  teamOption?: boolean;
};

export type TradeAssetInput = {
  kind: "player" | "draftPick" | "tradeException" | string;
  fromTeamId: number;
  toTeamId: number;
  leaguePlayerId?: number;
  draftPickId?: number;
  tradeExceptionId?: number;
};

export type ConflictPanel = {
  teamId: number;
  conflicts: {
    offerId: number;
    player: string;
    reason: string;
    groupId: number | null;
  }[];
  blocking: { offerId: number; player: string; reason: string }[];
};

export type ContractValueZone = "bargain" | "fair" | "overpaid";

type L = { leagueId: number };
type LT = L & { teamId: number };

const base = (leagueId: number) => `/leagues/${leagueId}/dfa`;
const team = ({ leagueId, teamId }: LT) => `${base(leagueId)}/teams/${teamId}`;

export const dfaApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    dfaStatus: builder.query<DfaStatus, number>({
      query: (leagueId) => `${base(leagueId)}/status`,
      transformResponse: (r: ApiResponse<DfaStatus>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaBoard: builder.query<Board, L & { teamId?: number | null }>({
      query: ({ leagueId, teamId }) => ({
        url: `${base(leagueId)}/board`,
        params: teamId ? { teamId } : undefined,
      }),
      transformResponse: (r: ApiResponse<Board>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaMyOffers: builder.query<MyOffer[], LT>({
      query: (a) => `${team(a)}/offers`,
      transformResponse: (r: ApiResponse<MyOffer[]>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaInbox: builder.query<Inbox, LT>({
      query: (a) => `${team(a)}/inbox`,
      transformResponse: (r: ApiResponse<Inbox>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaOfferScreen: builder.query<OfferScreen, LT & { leaguePlayerId: number }>(
      {
        query: (a) => `${team(a)}/players/${a.leaguePlayerId}/offer`,
        transformResponse: (r: ApiResponse<OfferScreen>) => unwrap(r),
        providesTags: ["Dfa"],
      },
    ),
    dfaPreview: builder.mutation<OfferPreview, LT & { offer: OfferInput }>({
      query: (a) => ({
        url: `${team(a)}/offers/preview`,
        method: "POST",
        body: a.offer,
      }),
      transformResponse: (r: ApiResponse<OfferPreview>) => unwrap(r),
    }),
    dfaFix: builder.mutation<
      { salaries: number[]; problems: string[]; liveCheck: LiveCheck },
      LT & { offer: OfferInput }
    >({
      query: (a) => ({
        url: `${team(a)}/offers/fix`,
        method: "POST",
        body: a.offer,
      }),
      transformResponse: (
        r: ApiResponse<{
          salaries: number[];
          problems: string[];
          liveCheck: LiveCheck;
        }>,
      ) => unwrap(r),
    }),
    dfaSend: builder.mutation<OwnOffer, LT & { offer: OfferInput }>({
      query: (a) => ({
        url: `${team(a)}/offers`,
        method: "POST",
        body: a.offer,
      }),
      transformResponse: (r: ApiResponse<OwnOffer>) => unwrap(r),
      invalidatesTags: ["Dfa"],
    }),
    dfaWithdraw: builder.mutation<unknown, LT & { offerId: number }>({
      query: (a) => ({
        url: `${team(a)}/offers/${a.offerId}/withdraw`,
        method: "POST",
      }),
      invalidatesTags: ["Dfa"],
    }),
    dfaGroups: builder.query<Group[], LT>({
      query: (a) => `${team(a)}/groups`,
      transformResponse: (r: ApiResponse<Group[]>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaUpdateGroup: builder.mutation<
      unknown,
      LT & {
        groupId: number;
        patch: {
          mode?: Group["mode"];
          timeoutDefault?: Group["timeoutDefault"];
          order?: number[];
        };
      }
    >({
      query: (a) => ({
        url: `${team(a)}/groups/${a.groupId}`,
        method: "PATCH",
        body: a.patch,
      }),
      invalidatesTags: ["Dfa"],
    }),
    dfaReorderGroups: builder.mutation<unknown, LT & { order: number[] }>({
      query: (a) => ({
        url: `${team(a)}/groups/order`,
        method: "PUT",
        body: { order: a.order },
      }),
      invalidatesTags: ["Dfa"],
    }),
    dfaUngroup: builder.mutation<unknown, LT & { offerId: number }>({
      query: (a) => ({
        url: `${team(a)}/offers/${a.offerId}/ungroup`,
        method: "POST",
      }),
      invalidatesTags: ["Dfa"],
    }),
    dfaAnswerPriority: builder.mutation<
      unknown,
      LT & { groupId: number; confirm: boolean }
    >({
      query: (a) => ({
        url: `${team(a)}/groups/${a.groupId}/priority`,
        method: "POST",
        body: { confirm: a.confirm },
      }),
      invalidatesTags: ["Dfa"],
    }),
    dfaAccepted: builder.query<Accepted, LT>({
      query: (a) => `${team(a)}/accepted`,
      transformResponse: (r: ApiResponse<Accepted>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaConfirm: builder.mutation<
      unknown,
      LT & { offerId: number; acknowledge?: boolean }
    >({
      query: (a) => ({
        url: `${team(a)}/accepted/${a.offerId}/confirm`,
        method: "POST",
        body: { acknowledge: a.acknowledge ?? false },
      }),
      invalidatesTags: ["Dfa", "Rosters", "Salaries", "Overview"],
    }),
    dfaOfferSheet: builder.query<OfferSheet, LT & { offerId: number }>({
      query: (a) => `${team(a)}/offer-sheets/${a.offerId}`,
      transformResponse: (r: ApiResponse<OfferSheet>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaRespondToSheet: builder.mutation<
      unknown,
      LT & { offerId: number; match: boolean }
    >({
      query: (a) => ({
        url: `${team(a)}/offer-sheets/${a.offerId}`,
        method: "POST",
        body: { match: a.match },
      }),
      invalidatesTags: ["Dfa", "Rosters", "Salaries"],
    }),
    dfaExtensionScreen: builder.query<
      ExtensionScreen,
      LT & { leaguePlayerId: number }
    >({
      query: (a) => `${team(a)}/extensions/${a.leaguePlayerId}`,
      transformResponse: (r: ApiResponse<ExtensionScreen>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaExtensionPreview: builder.mutation<
      ExtensionPreview,
      LT & { leaguePlayerId: number; offer: ExtensionInput }
    >({
      query: (a) => ({
        url: `${team(a)}/extensions/${a.leaguePlayerId}/preview`,
        method: "POST",
        body: a.offer,
      }),
      transformResponse: (r: ApiResponse<ExtensionPreview>) => unwrap(r),
    }),
    dfaExtensionSend: builder.mutation<
      OwnOffer,
      LT & { leaguePlayerId: number; offer: ExtensionInput }
    >({
      query: (a) => ({
        url: `${team(a)}/extensions/${a.leaguePlayerId}`,
        method: "POST",
        body: a.offer,
      }),
      transformResponse: (r: ApiResponse<OwnOffer>) => unwrap(r),
      invalidatesTags: ["Dfa", "ContractActions"],
    }),
    dfaSntRequests: builder.query<SntRequest[], LT>({
      query: (a) => `${team(a)}/sign-and-trades`,
      transformResponse: (r: ApiResponse<SntRequest[]>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaSntPropose: builder.mutation<
      unknown,
      LT & { offer: OfferInput; package: TradeAssetInput[] }
    >({
      query: (a) => ({
        url: `${team(a)}/sign-and-trades`,
        method: "POST",
        body: { offer: a.offer, package: a.package },
      }),
      invalidatesTags: ["Dfa", "Trades"],
    }),
    dfaSntRevise: builder.mutation<
      unknown,
      LT & { offerId: number; offer: OfferInput }
    >({
      query: (a) => ({
        url: `${team(a)}/sign-and-trades/${a.offerId}`,
        method: "PATCH",
        body: { offer: a.offer },
      }),
      invalidatesTags: ["Dfa", "Trades"],
    }),
    dfaSntPull: builder.mutation<unknown, LT & { offerId: number }>({
      query: (a) => ({
        url: `${team(a)}/sign-and-trades/${a.offerId}/pull`,
        method: "POST",
      }),
      invalidatesTags: ["Dfa", "Trades"],
    }),
    dfaSntComplete: builder.mutation<unknown, LT & { offerId: number }>({
      query: (a) => ({
        url: `${team(a)}/sign-and-trades/${a.offerId}/complete`,
        method: "POST",
      }),
      invalidatesTags: ["Dfa", "Trades", "Rosters", "Salaries"],
    }),
    dfaTradeConflicts: builder.mutation<
      ConflictPanel,
      LT & { assets: TradeAssetInput[]; tradeId?: number }
    >({
      query: (a) => ({
        url: `${team(a)}/trade-conflicts`,
        method: "POST",
        body: {
          assets: a.assets,
          ...(a.tradeId ? { tradeId: a.tradeId } : {}),
        },
      }),
      transformResponse: (r: ApiResponse<ConflictPanel>) => unwrap(r),
    }),
    dfaResolveConflicts: builder.mutation<
      { withdrawn: number },
      LT & { offerIds: number[] }
    >({
      query: (a) => ({
        url: `${team(a)}/trade-conflicts/resolve`,
        method: "POST",
        body: { offerIds: a.offerIds },
      }),
      transformResponse: (r: ApiResponse<{ withdrawn: number }>) => unwrap(r),
      invalidatesTags: ["Dfa"],
    }),
    dfaSigned: builder.query<SignedPlayer[], number>({
      query: (leagueId) => `${base(leagueId)}/signed`,
      transformResponse: (r: ApiResponse<SignedPlayer[]>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    dfaSignedView: builder.query<SignedView, L & { profileId: number }>({
      query: (a) => `${base(a.leagueId)}/signed/${a.profileId}`,
      transformResponse: (r: ApiResponse<SignedView>) => unwrap(r),
      providesTags: ["Dfa"],
    }),
    // V7 item 14 — the card's Bargain / Fair / Overpaid zone. Never dollars.
    dfaContractValue: builder.query<
      { zone: ContractValueZone | null },
      L & { playerId: number }
    >({
      query: (a) => `${base(a.leagueId)}/contract-value/${a.playerId}`,
      transformResponse: (r: ApiResponse<{ zone: ContractValueZone | null }>) =>
        unwrap(r),
      providesTags: ["Dfa", "Rosters"],
    }),
    dfaPause: builder.mutation<unknown, number>({
      query: (leagueId) => ({ url: `${base(leagueId)}/pause`, method: "POST" }),
      invalidatesTags: ["Dfa"],
    }),
    dfaResume: builder.mutation<unknown, number>({
      query: (leagueId) => ({
        url: `${base(leagueId)}/resume`,
        method: "POST",
      }),
      invalidatesTags: ["Dfa"],
    }),
  }),
});

export const {
  useDfaStatusQuery,
  useDfaBoardQuery,
  useDfaMyOffersQuery,
  useDfaInboxQuery,
  useDfaOfferScreenQuery,
  useDfaPreviewMutation,
  useDfaFixMutation,
  useDfaSendMutation,
  useDfaWithdrawMutation,
  useDfaGroupsQuery,
  useDfaUpdateGroupMutation,
  useDfaReorderGroupsMutation,
  useDfaUngroupMutation,
  useDfaAnswerPriorityMutation,
  useDfaAcceptedQuery,
  useDfaConfirmMutation,
  useDfaOfferSheetQuery,
  useDfaRespondToSheetMutation,
  useDfaExtensionScreenQuery,
  useDfaExtensionPreviewMutation,
  useDfaExtensionSendMutation,
  useDfaSntRequestsQuery,
  useDfaSntProposeMutation,
  useDfaSntReviseMutation,
  useDfaSntPullMutation,
  useDfaSntCompleteMutation,
  useDfaTradeConflictsMutation,
  useDfaResolveConflictsMutation,
  useDfaSignedQuery,
  useDfaSignedViewQuery,
  useDfaPauseMutation,
  useDfaContractValueQuery,
  useDfaResumeMutation,
} = dfaApi;
