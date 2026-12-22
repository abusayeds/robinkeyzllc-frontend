"use client";

import { useState } from "react";
import { FiChevronDown, FiChevronRight, FiPlus, FiX } from "react-icons/fi";
import type {
  EvaluatedTeam,
  TakeInKind,
} from "@/lib/store/api/endpoints/tradeApi";
import { TIER_LABEL, type Tier } from "@/lib/store/api/endpoints/salaryApi";
import TeamLogo from "@/components/ui/TeamLogo";
import TpePreview from "./TpePreview";

/** The trade center shows whole dollars, never an abbreviated figure. */
const money = (value: number) =>
  `$${Math.round(value).toLocaleString("en-US")}`;

const signed = (value: number) =>
  `${value >= 0 ? "+" : "-"}${money(Math.abs(value))}`;

/** Rule 12.6 — what happens in the year a protection holds. */
export type ProtectionOutcome = "rollover" | "convert" | "end";

export type PickedAsset = {
  kind: "player" | "tradeException" | "draftPick";
  fromTeamId: number;
  /** Null until a destination is chosen, which only matters above two teams. */
  toTeamId: number | null;
  leaguePlayerId?: number;
  /**
   * The player himself, not this league's copy of him. Only the global id
   * opens his card, and an owner pricing a trade wants to read it without
   * leaving the builder.
   */
  playerId?: number;
  tradeExceptionId?: number;
  draftPickId?: number;
  label: string;
  /** What it adds to the salary-matching sum. Zero for a pick. */
  salary: number;
  /** Shown under the name, e.g. the position or "via BOS". */
  sub?: string;
  /** The draft this pick is in, so a rollover year can be offered. */
  pickYear?: number;

  // Rules 12.5-12.7 — the terms the two owners agree on for this pick.
  protectedTopN?: number | null;
  protectionOutcome?: ProtectionOutcome | null;
  protectionFinalYear?: number | null;
  protectionNote?: string | null;
  /** V6 6.1 — rollover protection (null = same) and the count of 2nds. */
  rolloverTopN?: number | null;
  convertSecondRounds?: number | null;
  /** V6 6.2 — a conditional pick waits on this protected first. */
  conveysAfterPickId?: number | null;

  /** The pick's round and the team it was born to. */
  round?: number;
  originalTeamId?: number;
  /** V6 6.1 — a protection can&apos;t roll over past this draft. */
  lastTradeableYear?: number;
  /**
   * V6 6.1 — an acquired pick that already carries a protection keeps it;
   * this is its wording. Null when the pick can be given terms.
   */
  lockedProtection?: string | null;
  /** V6 6.2 — the protected own first the draft before, from the inventory. */
  conditionalOn?: { pickId: number; seasonStartYear: number; label: string } | null;

  /** V6 5.2 — the receiving team takes this player in with an exception. */
  takeInWith?: TakeInKind | null;
  takeInDpeId?: number | null;
};

/** V6 5.2 — the "Take in with" select's value for an asset. */
export const takeInValue = (asset: PickedAsset) =>
  asset.takeInWith === "disabledPlayer"
    ? `dpe:${asset.takeInDpeId}`
    : (asset.takeInWith ?? "");

/**
 * Rule 12.5 — the covers owners actually use. Top-14 is "lottery protected"
 * because that is what everyone calls it; the rule is the same.
 */
export const PROTECTION_OPTIONS: {
  topN: number | null;
  label: string;
  blurb: string;
}[] = [
  {
    topN: null,
    label: "Unprotected",
    blurb: "Conveys wherever it lands.",
  },
  {
    topN: 14,
    label: "Lottery Protected",
    blurb: "Conveys only outside the lottery, picks 15-30.",
  },
  {
    topN: 5,
    label: "Top-5 Protected",
    blurb: "Stays put if it lands in the top 5.",
  },
  {
    topN: 10,
    label: "Top-10 Protected",
    blurb: "Stays put if it lands in the top 10.",
  },
];

/** Rule 12.6 — what the obligation becomes when the protection holds. */
export const PROTECTION_OUTCOMES: {
  value: ProtectionOutcome;
  label: string;
}[] = [
  { value: "rollover", label: "Rolls over to the next draft" },
  { value: "convert", label: "Converts to second-round pick(s)" },
  { value: "end", label: "Extinguished" },
];

export const assetKey = (asset: PickedAsset) =>
  asset.kind === "player"
    ? `p${asset.leaguePlayerId}`
    : asset.kind === "draftPick"
      ? `d${asset.draftPickId}`
      : `e${asset.tradeExceptionId}`;

/** The tier badge colour, from where the team lands after the trade. */
const TIER_TONE: Record<string, string> = {
  belowCap: "bg-brand-cta/15 text-brand-cta-dark",
  overCap: "bg-brand-soft text-brand-muted",
  luxuryTax: "bg-amber-100 text-amber-700",
  firstApron: "bg-orange-100 text-orange-700",
  secondApron: "bg-red-100 text-red-600",
  capNotSet: "bg-brand-soft text-brand-muted",
};

export type TeamCard = {
  id: number;
  name: string;
  abbr: string;
  logo: string | null;
};

export default function TeamPanel({
  team,
  isMine,
  record,
  place,
  evaluation,
  sending,
  receiving,
  using,
  otherTeams,
  onAddAsset,
  onRemoveAsset,
  onRetarget,
  onProtect,
  onTakeIn,
  onOpenPlayer,
  onRemoveTeam,
  canRemoveTeam,
}: {
  team: TeamCard;
  isMine: boolean;
  record: string | null;
  place: string | null;
  evaluation: EvaluatedTeam | null;
  sending: PickedAsset[];
  receiving: PickedAsset[];
  /** Rule 7.4 — trade exceptions this team is spending, not sending. */
  using: PickedAsset[];
  otherTeams: TeamCard[];
  onAddAsset: () => void;
  onRemoveAsset: (asset: PickedAsset) => void;
  onRetarget: (asset: PickedAsset, toTeamId: number) => void;
  /** Rules 12.5-12.7 — the pick's agreed terms changed on the card. */
  onProtect: (asset: PickedAsset, terms: ProtectionTerms) => void;
  /** V6 5.2 — the owner chose how to take an incoming player in. */
  onTakeIn: (asset: PickedAsset, value: string) => void;
  /** Opens a player's card from his name in the deal. */
  onOpenPlayer: (playerId: number) => void;
  onRemoveTeam: () => void;
  canRemoveTeam: boolean;
}) {
  const sendingTotal = sending.reduce((sum, asset) => sum + asset.salary, 0);
  const receivingTotal = receiving.reduce(
    (sum, asset) => sum + asset.salary,
    0,
  );

  const tier = evaluation?.tier ?? "capNotSet";

  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-brand-border bg-white shadow-card">
      <div className="border-b border-brand-border px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <TeamLogo
              name={team.name}
              src={team.logo}
              className="h-7 w-7 shrink-0"
            />
            <p className="truncate text-sm font-bold text-brand-dark">
              {team.name}
            </p>
            {isMine ? (
              <span className="shrink-0 rounded-full bg-brand-cta/15 px-2 py-0.5 text-[10px] font-bold text-brand-cta-dark">
                +You
              </span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                TIER_TONE[tier] ?? TIER_TONE.capNotSet
              }`}
            >
              {evaluation?.tierLabel ?? TIER_LABEL[tier as Tier] ?? tier}
            </span>
            {canRemoveTeam ? (
              <button
                type="button"
                onClick={onRemoveTeam}
                aria-label={`Remove ${team.name}`}
                className="rounded p-0.5 text-brand-muted transition hover:bg-brand-soft hover:text-brand-dark"
              >
                <FiX className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
        <p className="mt-1 text-[11px] text-brand-muted">
          {record ?? "No games played"}
          {place ? ` · ${place} Place` : ""}
        </p>
      </div>

      <div className="flex-1 space-y-2 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
          Sending ({sending.length} asset{sending.length === 1 ? "" : "s"} ·{" "}
          {money(sendingTotal)})
        </p>

        {sending.map((asset) => (
          <AssetRow
            key={assetKey(asset)}
            asset={asset}
            otherTeams={otherTeams}
            onRemove={() => onRemoveAsset(asset)}
            onRetarget={(toTeamId) => onRetarget(asset, toTeamId)}
            onProtect={(terms) => onProtect(asset, terms)}
            onOpenPlayer={onOpenPlayer}
            conditional={conditionalFor(asset, sending)}
          />
        ))}

        {receiving.length > 0 ? (
          <>
            <p className="pt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
              Receiving ({receiving.length} asset
              {receiving.length === 1 ? "" : "s"} · {money(receivingTotal)})
            </p>
            {receiving.map((asset) => (
              <div
                key={assetKey(asset)}
                className="rounded-lg border border-brand-border px-3 py-2"
              >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  {asset.kind === "player" && asset.playerId !== undefined ? (
                    <button
                      type="button"
                      onClick={() => onOpenPlayer(asset.playerId as number)}
                      title={`Open ${asset.label}'s card`}
                      className="block max-w-full truncate text-left text-sm font-medium text-brand-dark underline decoration-dotted"
                    >
                      {asset.label}
                    </button>
                  ) : (
                    <p className="truncate text-sm font-medium text-brand-dark">
                      {asset.label}
                    </p>
                  )}
                  {asset.salary > 0 ? (
                    <p className="text-[11px] text-brand-muted">
                      {money(asset.salary)}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs font-semibold text-brand-cta-dark">
                  + In
                </span>
              </div>
              {asset.kind === "player" && evaluation?.takeInOptions ? (
                <label className="mt-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
                  Take in with
                  <select
                    value={takeInValue(asset)}
                    onChange={(e) => onTakeIn(asset, e.target.value)}
                    data-testid={`take-in-${asset.leaguePlayerId}`}
                    className="mt-1 w-full rounded-lg border border-brand-border bg-white px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-brand-dark focus:border-brand-cta focus:outline-none"
                  >
                    <option value="">
                      Salary matching or a traded player exception
                    </option>
                    {evaluation.takeInOptions.map((option) => (
                      <option
                        key={option.key}
                        value={option.key}
                        disabled={!option.available}
                        title={option.why ?? undefined}
                      >
                        {option.label} · {money(option.remaining)} left
                        {option.available ? "" : ` (${option.why})`}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              </div>
            ))}
          </>
        ) : null}

        {using.length > 0 ? (
          <>
            <p className="pt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
              Using ({using.length} trade exception
              {using.length === 1 ? "" : "s"})
            </p>
            {using.map((asset) => (
              <div
                key={assetKey(asset)}
                className="flex items-center justify-between gap-2 rounded-lg border border-brand-border bg-brand-soft/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-brand-dark">
                    {asset.label}
                  </p>
                  <p className="truncate text-[11px] text-brand-muted">
                    {asset.sub ? `${asset.sub} · ` : ""}Absorbs incoming salary
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAsset(asset)}
                  aria-label={`Remove ${asset.label}`}
                  className="shrink-0 rounded p-0.5 text-brand-muted transition hover:bg-brand-soft hover:text-brand-dark"
                >
                  <FiX className="h-4 w-4" />
                </button>
              </div>
            ))}
          </>
        ) : null}

        <button
          type="button"
          onClick={onAddAsset}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-brand-cta/50 px-3 py-2 text-xs font-semibold text-brand-cta-dark transition hover:bg-brand-cta/5"
        >
          <FiPlus className="h-3.5 w-3.5" /> Add Player or Draft Pick
        </button>
      </div>

      <div className="border-t border-brand-border px-4 py-3">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
          {team.name} · Post-Trade Cap Summary
        </p>

        {evaluation ? (
          <>
            {/* The move the trade makes, before any of the figures behind it. */}
            {evaluation.tierChanged ? (
              <p className="mb-2 flex flex-wrap items-center gap-1 text-xs font-semibold text-brand-dark">
                <span className="text-brand-muted">
                  {evaluation.tierBeforeLabel}
                </span>
                <span className="text-brand-muted">→</span>
                <span>{evaluation.tierLabel}</span>
              </p>
            ) : null}

            <dl className="space-y-1 text-xs">
              <Row label="Players In" value={String(evaluation.playersIn)} />
              <Row label="Players Out" value={String(evaluation.playersOut)} />
              <Row
                label="Incoming Sal"
                value={money(evaluation.incoming)}
                tone="text-brand-cta-dark"
              />
              <Row
                label="Outgoing Sal"
                value={money(evaluation.outgoing)}
                tone="text-red-500"
              />
              <Row
                label="Cap Impact"
                value={signed(evaluation.capImpact)}
                tone={
                  evaluation.capImpact > 0
                    ? "text-red-500"
                    : "text-brand-cta-dark"
                }
              />
              <Row label="Salary Total" value={money(evaluation.salaryAfter)} />

              {evaluation.lines.map((line) => (
                <Row
                  key={line.label}
                  label={line.label}
                  value={`${money(line.difference)} ${line.isOver ? "Over" : "Under"}`}
                  tone={line.isOver ? "text-red-500" : "text-brand-cta-dark"}
                />
              ))}

              <Row
                label="Roster"
                value={`${evaluation.rosterAfter} of ${evaluation.maxRosterSize}`}
                tone={
                  evaluation.rosterAfter > evaluation.maxRosterSize ||
                  (evaluation.rosterMinimum > 0 &&
                    evaluation.rosterAfter < evaluation.rosterMinimum)
                    ? "text-red-500"
                    : "text-brand-dark"
                }
              />

              {/* Rule 4.9 — the two-way pool has a ceiling of its own, so it
                  is shown beside the roster rather than folded into it. */}
              <Row
                label="Two-way"
                value={`${evaluation.twoWayAfter} of ${evaluation.maxTwoWay}`}
                tone={
                  evaluation.twoWayAfter > evaluation.maxTwoWay
                    ? "text-red-500"
                    : "text-brand-dark"
                }
              />

              {evaluation.maxIncoming !== null ? (
                <div className="flex justify-between gap-2">
                  <dt className="min-w-0 text-brand-muted">
                    Max Incoming
                    {evaluation.maxIncomingRule ? (
                      <span className="block text-[10px] leading-tight text-brand-muted/80">
                        {evaluation.maxIncomingRule}
                      </span>
                    ) : null}
                  </dt>
                  <dd
                    className={`shrink-0 font-semibold ${
                      evaluation.incoming - (evaluation.takenIn ?? 0) >
                      evaluation.maxIncoming
                        ? "text-red-500"
                        : "text-brand-dark"
                    }`}
                  >
                    {money(evaluation.maxIncoming)}
                  </dd>
                </div>
              ) : null}

              {evaluation.hardCap ? (
                <Row
                  label="Hard Cap"
                  value={`${evaluation.hardCap.label} · ${money(evaluation.hardCap.amount)}`}
                  tone="text-orange-700"
                />
              ) : null}
            </dl>
            {evaluation.tradeException ? (
              <TpePreview preview={evaluation.tradeException} />
            ) : null}
          </>
        ) : (
          <p className="text-xs text-brand-muted">Working out the numbers…</p>
        )}
      </div>
    </div>
  );
}

export type ProtectionTerms = {
  protectedTopN: number | null;
  protectionOutcome: ProtectionOutcome | null;
  protectionFinalYear: number | null;
  protectionNote: string | null;
  rolloverTopN: number | null;
  convertSecondRounds: number | null;
  conveysAfterPickId: number | null;
};

const coverOf = (topN: number) =>
  topN === 14 ? "Lottery protected" : `Top-${topN} protected`;

/** Rules 12.5-12.7 and V6 6.1 in one line, the same wording the server uses. */
function protectionSummary(asset: PickedAsset): string {
  if (asset.lockedProtection) return asset.lockedProtection;
  if (asset.conveysAfterPickId && asset.pickYear) {
    return `Conveys the year after the ${asset.pickYear - 1} 1st conveys`;
  }
  if (!asset.protectedTopN) return "Unprotected";
  const cover = coverOf(asset.protectedTopN);
  switch (asset.protectionOutcome) {
    case "rollover": {
      const next =
        asset.rolloverTopN && asset.rolloverTopN !== asset.protectedTopN
          ? ` ${coverOf(asset.rolloverTopN).toLowerCase()}`
          : "";
      return asset.protectionFinalYear
        ? `${cover}, rolls over${next} to the next draft, unprotected in ${asset.protectionFinalYear}`
        : `${cover}, rolls over${next}`;
    }
    case "convert": {
      const count = asset.convertSecondRounds ?? 1;
      return count > 1
        ? `${cover}, converts to ${count} second-round picks`
        : `${cover}, converts to a second-round pick`;
    }
    case "end":
      return `${cover}, extinguished if it doesn't convey`;
    default:
      return `${cover} — needs a fallback`;
  }
}

/**
 * V6 6.2 — the protected own first a conditional pick can wait on: the one
 * the draft before, from the inventory or protected in this same trade.
 */
function conditionalFor(
  asset: PickedAsset,
  sending: PickedAsset[],
): { pickId: number; year: number } | null {
  if (asset.kind !== "draftPick" || asset.round !== 1 || asset.lockedProtection)
    return null;
  if (asset.conditionalOn) {
    return {
      pickId: asset.conditionalOn.pickId,
      year: asset.conditionalOn.seasonStartYear,
    };
  }
  const base = sending.find(
    (other) =>
      other.kind === "draftPick" &&
      other.round === 1 &&
      other.originalTeamId === asset.originalTeamId &&
      other.pickYear === (asset.pickYear ?? 0) - 1 &&
      Boolean(other.protectedTopN),
  );
  return base?.draftPickId
    ? { pickId: base.draftPickId, year: base.pickYear as number }
    : null;
}

/** Top-N choices for the drafts a rollover reaches. */
const ROLLOVER_COVERS = [14, 10, 5, 3, 1];

/**
 * One asset on its way out, with the pick terms folded away underneath.
 *
 * Only a pick expands: a player carries no terms, and a row that opens onto
 * nothing invites a click that does not pay off.
 */
function AssetRow({
  asset,
  otherTeams,
  onRemove,
  onRetarget,
  onProtect,
  onOpenPlayer,
  conditional,
}: {
  asset: PickedAsset;
  otherTeams: TeamCard[];
  onRemove: () => void;
  onRetarget: (toTeamId: number) => void;
  onProtect: (terms: ProtectionTerms) => void;
  /** Opens the player card. Null for an asset that is not a player. */
  onOpenPlayer: ((playerId: number) => void) | null;
  /** V6 6.2 — the protected first a conditional pick would wait on. */
  conditional: { pickId: number; year: number } | null;
}) {
  const [open, setOpen] = useState(false);
  const isPick = asset.kind === "draftPick";
  // A player's row opens his card; a pick's row folds out its terms; an
  // exception's row does neither.
  const cardFor =
    asset.kind === "player" && asset.playerId !== undefined && onOpenPlayer
      ? asset.playerId
      : null;
  const protectedPick = Boolean(asset.protectedTopN);

  // Rule 12.7 — a rollover has to name a year after the draft the pick is
  // in, and V6 6.1 — never past the last draft the league allows trading.
  const rolloverYears: number[] = [];
  if (asset.pickYear) {
    const last = asset.lastTradeableYear ?? asset.pickYear + 4;
    for (let year = asset.pickYear + 1; year <= last; year += 1) {
      rolloverYears.push(year);
    }
  }
  const presetTopN = PROTECTION_OPTIONS.map((option) => option.topN);
  const customTopN =
    Boolean(asset.protectedTopN) && !presetTopN.includes(asset.protectedTopN!);

  const setTerms = (patch: Partial<ProtectionTerms>) =>
    onProtect({
      protectedTopN: asset.protectedTopN ?? null,
      protectionOutcome: asset.protectionOutcome ?? null,
      protectionFinalYear: asset.protectionFinalYear ?? null,
      protectionNote: asset.protectionNote ?? null,
      rolloverTopN: asset.rolloverTopN ?? null,
      convertSecondRounds: asset.convertSecondRounds ?? null,
      conveysAfterPickId: asset.conveysAfterPickId ?? null,
      ...patch,
    });
  const protect = (topN: number) =>
    setTerms({
      protectedTopN: topN,
      conveysAfterPickId: null,
      // A protection with no fallback is an obligation nobody can settle,
      // so one is chosen up front.
      protectionOutcome: asset.protectionOutcome ?? "convert",
    });

  return (
    <div className="rounded-lg border border-brand-border bg-brand-soft/40 px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          disabled={!isPick && cardFor === null}
          onClick={() =>
            cardFor !== null
              ? onOpenPlayer?.(cardFor)
              : setOpen((value) => !value)
          }
          aria-expanded={isPick ? open : undefined}
          title={cardFor !== null ? `Open ${asset.label}'s card` : undefined}
          className="min-w-0 flex-1 text-left disabled:cursor-default"
        >
          <p
            className={`truncate text-sm font-medium text-brand-dark ${
              cardFor !== null ? "underline decoration-dotted" : ""
            }`}
          >
            {asset.label}
            {asset.sub ? (
              <span className="ml-1.5 text-[10px] font-semibold text-brand-muted">
                {asset.sub}
              </span>
            ) : null}
          </p>
          <p className="flex items-center gap-1 truncate text-[11px] text-brand-muted">
            {isPick ? (
              <>
                {open ? (
                  <FiChevronDown className="h-3 w-3 shrink-0" />
                ) : (
                  <FiChevronRight className="h-3 w-3 shrink-0" />
                )}
                <span
                  className={
                    protectedPick && !asset.protectionOutcome
                      ? "text-amber-600"
                      : undefined
                  }
                >
                  {protectionSummary(asset)}
                </span>
              </>
            ) : asset.kind === "player" ? (
              money(asset.salary)
            ) : (
              `Trade exception · ${money(asset.salary)}`
            )}
          </p>
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${asset.label}`}
          className="shrink-0 rounded p-0.5 text-brand-muted transition hover:text-red-500"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>

      {otherTeams.length > 1 ? (
        <div className="mt-1.5">
          <p className="text-[10px] text-brand-muted">Going to:</p>
          <select
            value={asset.toTeamId ?? ""}
            onChange={(e) => onRetarget(Number(e.target.value))}
            className={`mt-0.5 w-full rounded-md border bg-white px-2 py-1 text-xs outline-none focus:border-brand-cta ${
              asset.toTeamId ? "border-brand-border" : "border-amber-400"
            }`}
          >
            <option value="" disabled>
              Select team…
            </option>
            {otherTeams.map((other) => (
              <option key={other.id} value={other.id}>
                {other.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {isPick && open ? (
        <div className="mt-2 border-t border-brand-border pt-2">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
            Protection
          </p>
          {asset.lockedProtection ? (
            <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
              Already protected: {asset.lockedProtection}. A team can add
              protection to a pick it acquired only if that pick has no
              protection yet.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {PROTECTION_OPTIONS.map((option) => {
                  const active =
                    !asset.conveysAfterPickId &&
                    (asset.protectedTopN ?? null) === option.topN;
                  return (
                    <button
                      key={option.label}
                      type="button"
                      title={option.blurb}
                      onClick={() =>
                        option.topN === null
                          ? setTerms({
                              protectedTopN: null,
                              protectionOutcome: null,
                              protectionFinalYear: null,
                              rolloverTopN: null,
                              convertSecondRounds: null,
                              conveysAfterPickId: null,
                            })
                          : protect(option.topN)
                      }
                      className={`rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                        active
                          ? "border-brand-cta bg-brand-cta/10 text-brand-cta-dark"
                          : "border-brand-border text-brand-dark hover:bg-white"
                      }`}
                    >
                      <span className="block font-semibold">{option.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  title="Stays put if it lands in the top N."
                  onClick={() => protect(customTopN ? asset.protectedTopN! : 3)}
                  className={`col-span-2 flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                    customTopN
                      ? "border-brand-cta bg-brand-cta/10 text-brand-cta-dark"
                      : "border-brand-border text-brand-dark hover:bg-white"
                  }`}
                >
                  <span className="font-semibold">Top-N Protected</span>
                  {customTopN ? (
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={asset.protectedTopN ?? ""}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (n >= 1 && n <= 60) protect(n);
                      }}
                      aria-label="Protected top N"
                      className="w-14 rounded border border-brand-border bg-white px-1.5 py-0.5 text-xs text-brand-dark outline-none"
                    />
                  ) : null}
                </button>
                {conditional ? (
                  <button
                    type="button"
                    title="Conveys in the draft after that protected pick conveys, and moves back a year each time it doesn't."
                    onClick={() =>
                      setTerms({
                        protectedTopN: null,
                        protectionOutcome: null,
                        protectionFinalYear: null,
                        rolloverTopN: null,
                        convertSecondRounds: null,
                        conveysAfterPickId: conditional.pickId,
                      })
                    }
                    className={`col-span-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                      asset.conveysAfterPickId
                        ? "border-brand-cta bg-brand-cta/10 text-brand-cta-dark"
                        : "border-brand-border text-brand-dark hover:bg-white"
                    }`}
                  >
                    <span className="block font-semibold">
                      Conveys the year after the {conditional.year} 1st conveys
                    </span>
                  </button>
                ) : null}
              </div>

              {protectedPick ? (
                <>
                  <label className="mt-2 block">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
                      If it doesn&apos;t convey
                    </span>
                    <select
                      value={asset.protectionOutcome ?? "convert"}
                      onChange={(e) =>
                        setTerms({
                          protectionOutcome: e.target.value as ProtectionOutcome,
                          protectionFinalYear:
                            e.target.value === "rollover"
                              ? (asset.protectionFinalYear ??
                                rolloverYears[0] ??
                                null)
                              : null,
                          rolloverTopN:
                            e.target.value === "rollover"
                              ? (asset.rolloverTopN ?? null)
                              : null,
                          convertSecondRounds:
                            e.target.value === "convert"
                              ? (asset.convertSecondRounds ?? 1)
                              : null,
                        })
                      }
                      className="w-full rounded-md border border-brand-border bg-white px-2 py-1 text-xs outline-none focus:border-brand-cta"
                    >
                      {PROTECTION_OUTCOMES.map((outcome) => (
                        <option
                          key={outcome.value}
                          value={outcome.value}
                          disabled={
                            outcome.value === "rollover" &&
                            rolloverYears.length === 0
                          }
                        >
                          {outcome.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {asset.protectionOutcome === "rollover" ? (
                    <>
                      <label className="mt-2 block">
                        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
                          Protection in the next drafts
                        </span>
                        <select
                          value={asset.rolloverTopN ?? ""}
                          onChange={(e) =>
                            setTerms({
                              rolloverTopN: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                          className="w-full rounded-md border border-brand-border bg-white px-2 py-1 text-xs outline-none focus:border-brand-cta"
                        >
                          <option value="">
                            Same ({coverOf(asset.protectedTopN!).toLowerCase()})
                          </option>
                          {ROLLOVER_COVERS.filter(
                            (n) => n !== asset.protectedTopN,
                          ).map((n) => (
                            <option key={n} value={n}>
                              {coverOf(n)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="mt-2 block">
                        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
                          Conveys unprotected in
                        </span>
                        <select
                          value={asset.protectionFinalYear ?? rolloverYears[0]}
                          onChange={(e) =>
                            setTerms({
                              protectionFinalYear: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-md border border-brand-border bg-white px-2 py-1 text-xs outline-none focus:border-brand-cta"
                        >
                          {rolloverYears.map((year) => (
                            <option key={year} value={year}>
                              {year}
                            </option>
                          ))}
                        </select>
                        {asset.lastTradeableYear ? (
                          <span className="mt-1 block text-[10px] text-brand-muted">
                            Can&apos;t roll over past {asset.lastTradeableYear}, the
                            last draft the league allows trading.
                          </span>
                        ) : null}
                      </label>
                    </>
                  ) : null}

                  {asset.protectionOutcome === "convert" ? (
                    <label className="mt-2 block">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
                        Second-round picks
                      </span>
                      <select
                        value={asset.convertSecondRounds ?? 1}
                        onChange={(e) =>
                          setTerms({
                            convertSecondRounds: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-md border border-brand-border bg-white px-2 py-1 text-xs outline-none focus:border-brand-cta"
                      >
                        {[1, 2, 3, 4].map((count) => (
                          <option key={count} value={count}>
                            {count === 1
                              ? "One second-round pick"
                              : `${count} second-round picks`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </>
              ) : null}
            </>
          )}

          <label className="mt-2 block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
              Notes (Optional)
            </span>
            <textarea
              value={asset.protectionNote ?? ""}
              onChange={(e) =>
                setTerms({ protectionNote: e.target.value || null })
              }
              maxLength={280}
              rows={2}
              placeholder="Anything the fields above cannot hold…"
              className="w-full resize-none rounded-md border border-brand-border bg-white px-2 py-1.5 text-xs outline-none focus:border-brand-cta"
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}

function Row({
  label,
  value,
  tone = "text-brand-dark",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-brand-muted">{label}</dt>
      <dd className={`font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}
