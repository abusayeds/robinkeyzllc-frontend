"use client";

import type {
  DraftPick,
  ProtectionLevels,
  ProtectionSteps,
  SecondRound,
} from "@/lib/store/api/endpoints/draftApi";
import type { PickedAsset, ProtectionTerms } from "./TeamPanel";

/**
 * V8 item 5 — a pick card's terms: Unprotected, Protected or Swap, and the
 * better or worse of 2-3 picks. Wording and layout follow the client's V8
 * views 1-7.
 */

/** What the card needs from the league: its levels, picks and team names. */
export type PickContext = {
  levels: ProtectionLevels | null;
  picks: DraftPick[];
  /** "Boston" out of "Boston Warriors". */
  city: (teamId: number) => string;
  lastTradeableYear: number;
};

export const cityOf = (name: string) => {
  const words = name.trim().split(/\s+/);
  if (words.length < 2 || /^\d+$/.test(words[words.length - 1])) return name;
  return words.slice(0, -1).join(" ");
};

const ordinal = (round: number) =>
  round === 1 ? "1st" : round === 2 ? "2nd" : `${round}th`;

const list = (items: string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const coverOf = (topN: number, lottery: number, round = 1) =>
  round !== 1
    ? `Top-${topN} of round protected`
    : lottery > 0 && topN === lottery
      ? "Lottery protected"
      : `Top-${topN} protected`;

/** "Boston 2029 1st (own)" or "Miami 2029 1st (owned by Boston)". */
export const pickOption = (pick: DraftPick, ctx: PickContext) => {
  const owner = ctx.city(pick.currentTeam.id);
  const born = ctx.city(pick.originalTeam.id);
  return `${born} ${pick.seasonStartYear} ${ordinal(pick.round)} (${
    pick.originalTeam.id === pick.currentTeam.id ? "own" : `owned by ${owner}`
  })`;
};

/** A swap and a better/worse deal name themselves. */
export const assetTitle = (asset: PickedAsset) =>
  asset.kind === "pickChoice"
    ? `${asset.choiceMode === "better" ? "Better" : "Worse"} of ${asset.pickYear} ${ordinal(asset.round ?? 1)}s`
    : asset.swapWithPickId
      ? `${asset.label} (swap)`
      : asset.label;

export type PickMode = "unprotected" | "protected" | "swap";

export const pickModeOf = (asset: PickedAsset): PickMode =>
  asset.swapWithPickId
    ? "swap"
    : asset.protectedTopN || asset.pickMode === "protected"
      ? "protected"
      : "unprotected";

/** "2 Boston 2nds" / "a Boston 2nd round pick" / "2 2nd round picks". */
function secondsShort(
  seconds: SecondRound[],
  ctx: PickContext,
  long: boolean,
): string {
  const owners = seconds.map((one) => {
    const pick = ctx.picks.find((row) => row.id === one.pickId);
    return pick ? ctx.city(pick.originalTeam.id) : null;
  });
  const owner =
    owners.length > 0 && owners.every((name) => name && name === owners[0])
      ? `${owners[0]} `
      : "";
  const noun = long ? "2nd round pick" : "2nd";
  return seconds.length === 1
    ? `a ${owner}${noun}`
    : `${seconds.length} ${owner}${noun}s`;
}

/** The plain-words line under the pick's title. */
export function pickSummary(asset: PickedAsset, ctx: PickContext): string {
  if (asset.lockedProtection) return asset.lockedProtection;
  const sender = ctx.city(asset.fromTeamId);
  const receiver = asset.toTeamId ? ctx.city(asset.toTeamId) : "The other team";
  const year = asset.pickYear ?? 0;
  const round = asset.round ?? 1;
  const lottery = ctx.levels?.lottery ?? 0;

  if (asset.kind === "pickChoice") {
    const picks = (asset.choicePickIds ?? [])
      .map((id) => ctx.picks.find((pick) => pick.id === id))
      .filter((pick): pick is DraftPick => !!pick);
    const names = list(
      picks.map((pick) => `${ctx.city(pick.originalTeam.id)}'s`),
    );
    return `${receiver} gets the ${asset.choiceMode === "better" ? "better" : "worse"} of ${names} ${year} ${ordinal(round)}s. ${sender} keeps the other${picks.length > 2 ? "s" : ""}.`;
  }

  if (asset.swapWithPickId) {
    const other = ctx.picks.find((pick) => pick.id === asset.swapWithPickId);
    const theirs =
      other && asset.toTeamId && other.originalTeam.id !== asset.toTeamId
        ? `the ${ctx.city(other.originalTeam.id)} ${year} ${ordinal(round)}`
        : `its ${year} ${ordinal(round)}`;
    return `${receiver} can swap ${theirs} for ${sender}'s.${
      asset.swapTopN
        ? ` No swap if ${sender}'s pick is top-${asset.swapTopN}.`
        : ""
    }`;
  }

  if (asset.conveysAfterPickId && asset.pickYear) {
    return `Conveys the year after the ${asset.pickYear - 1} 1st conveys`;
  }
  if (!asset.protectedTopN) return "Unprotected";
  const cover = coverOf(asset.protectedTopN, lottery, round);
  const seconds = asset.secondRounds ?? [];
  switch (asset.protectionOutcome) {
    case "rollover":
      return asset.protectionFinalYear
        ? `${cover}. If it doesn't convey, rolls over with the same protection, then unprotected in ${asset.protectionFinalYear}.`
        : `${cover}. If it doesn't convey, rolls over with the same protection.`;
    case "changesEachYear": {
      const steps = asset.protectionSteps?.steps ?? [];
      const years = [
        `${cover} in ${year}`,
        ...steps.map((step) => `top-${step.topN} in ${step.year}`),
      ].join(", ");
      const last = steps[steps.length - 1]?.year ?? year;
      const then =
        asset.protectionSteps?.then === "unprotected"
          ? `Then unprotected in ${last + 1}.`
          : asset.protectionSteps?.then === "gone"
            ? "Then it's gone."
            : `Then converts to ${secondsShort(seconds, ctx, false)}.`;
      return `${years}. ${then}`;
    }
    case "convert":
      return `${cover}. If it doesn't convey, converts to ${secondsShort(seconds, ctx, true)}.`;
    case "end":
      return `${cover}. If it doesn't convey, ${sender} keeps it and nothing more is owed.`;
    default:
      return cover;
  }
}

const label =
  "mb-1 mt-3 block text-[10px] font-semibold uppercase tracking-wide text-brand-muted";
const select =
  "w-full rounded-md border border-brand-border bg-white px-2 py-1.5 text-xs text-brand-dark outline-none focus:border-brand-cta";
const note = "mt-1 block text-[11px] text-brand-muted";
const segment = (active: boolean) =>
  `rounded-lg border px-2 py-1.5 text-left text-xs transition ${
    active
      ? "border-brand-cta bg-brand-cta/10 text-brand-cta-dark"
      : "border-brand-border text-brand-dark hover:bg-white"
  }`;

/** Protection levels for a pick's round: the league's levels, or the 2nd round's. */
const levelsFor = (ctx: PickContext, round: number) =>
  round === 1
    ? (ctx.levels?.levels ?? [])
    : (ctx.levels?.secondRound ?? []).map((one) => ({
        topN: one.topN,
        label: `Top-${one.topN} of round protected`,
      }));

/**
 * The Protection section of a pick card: Unprotected, Protected or Swap.
 */
export function PickProtectionFields({
  asset,
  ctx,
  setTerms,
}: {
  asset: PickedAsset;
  ctx: PickContext;
  setTerms: (patch: Partial<ProtectionTerms>) => void;
}) {
  const mode = pickModeOf(asset);
  const year = asset.pickYear ?? 0;
  const round = asset.round ?? 1;
  const sender = ctx.city(asset.fromTeamId);
  const levels = levelsFor(ctx, round);
  const last = ctx.lastTradeableYear;

  const cleared: Partial<ProtectionTerms> = {
    protectedTopN: null,
    protectionOutcome: null,
    protectionFinalYear: null,
    rolloverTopN: null,
    convertSecondRounds: null,
    conveysAfterPickId: null,
    protectionSteps: null,
    secondRounds: null,
    swapWithPickId: null,
    swapTopN: null,
  };

  // The receiving team's picks in the same draft and round, for a swap.
  const swapOptions = ctx.picks.filter(
    (pick) =>
      asset.toTeamId !== null &&
      pick.currentTeam.id === asset.toTeamId &&
      pick.seasonStartYear === year &&
      pick.round === round &&
      !pick.usedAt &&
      !pick.swap,
  );

  // The sending team's 2nds in a year, for a conversion.
  const secondsIn = (y: number) =>
    ctx.picks.filter(
      (pick) =>
        pick.round === 2 &&
        pick.seasonStartYear === y &&
        pick.currentTeam.id === asset.fromTeamId &&
        !pick.usedAt,
    );
  const yearsAfter = (y: number) => {
    const years: number[] = [];
    for (let next = y + 1; next <= last; next += 1) years.push(next);
    return years;
  };

  const defaultSeconds = (count: number, after: number): SecondRound[] => {
    const rows: SecondRound[] = [];
    for (const y of yearsAfter(after)) {
      for (const pick of secondsIn(y)) {
        if (rows.length < count && !rows.some((row) => row.pickId === pick.id))
          rows.push({ year: y, pickId: pick.id, topN: null });
      }
      if (rows.length >= count) break;
    }
    return rows;
  };

  const protectedTopN = asset.protectedTopN ?? levels[0]?.topN ?? null;
  const outcome = asset.protectionOutcome ?? null;
  const steps = asset.protectionSteps?.steps ?? [];
  const lastStepYear = steps[steps.length - 1]?.year ?? year;

  const chooseOutcome = (value: string) => {
    if (value === "rollover") {
      setTerms({
        protectionOutcome: "rollover",
        protectionFinalYear: Math.min(year + 1, last),
        protectionSteps: null,
        secondRounds: null,
        convertSecondRounds: null,
        rolloverTopN: null,
      });
    } else if (value === "changesEachYear") {
      const lighter = levels.find((one) => one.topN < (protectedTopN ?? 0));
      setTerms({
        protectionOutcome: "changesEachYear",
        protectionFinalYear: null,
        rolloverTopN: null,
        protectionSteps: {
          steps: [
            { year: year + 1, topN: lighter?.topN ?? protectedTopN ?? 1 },
          ],
          then: "convert",
        },
        secondRounds: defaultSeconds(1, year + 1),
        convertSecondRounds: 1,
      });
    } else if (value === "convert") {
      const seconds = defaultSeconds(1, year);
      setTerms({
        protectionOutcome: "convert",
        protectionFinalYear: null,
        rolloverTopN: null,
        protectionSteps: null,
        secondRounds: seconds,
        convertSecondRounds: seconds.length || 1,
      });
    } else {
      setTerms({
        protectionOutcome: "end",
        protectionFinalYear: null,
        rolloverTopN: null,
        protectionSteps: null,
        secondRounds: null,
        convertSecondRounds: null,
      });
    }
  };

  const setSteps = (next: ProtectionSteps) => {
    const lastYear = next.steps[next.steps.length - 1]?.year ?? year;
    // The 2nds have to come after the last protected year.
    const seconds = (asset.secondRounds ?? []).filter(
      (one) => one.year > lastYear,
    );
    setTerms({
      protectionSteps: next,
      secondRounds:
        next.then === "convert"
          ? seconds.length
            ? seconds
            : defaultSeconds(1, lastYear)
          : null,
    });
  };

  return (
    <>
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
        Protection
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          className={segment(mode === "unprotected")}
          onClick={() => setTerms({ ...cleared, pickMode: "unprotected" })}
        >
          Unprotected
        </button>
        <button
          type="button"
          className={segment(mode === "protected")}
          disabled={levels.length === 0}
          onClick={() =>
            mode !== "protected" &&
            setTerms({
              ...cleared,
              pickMode: "protected",
              protectedTopN: levels[0]?.topN ?? null,
              protectionOutcome: year + 1 <= last ? "rollover" : "end",
              protectionFinalYear: year + 1 <= last ? year + 1 : null,
            })
          }
        >
          Protected
        </button>
        <button
          type="button"
          className={segment(mode === "swap")}
          disabled={swapOptions.length === 0 && mode !== "swap"}
          title={
            swapOptions.length === 0
              ? "The other team has no pick in this draft and round to swap with."
              : undefined
          }
          onClick={() =>
            mode !== "swap" &&
            setTerms({
              ...cleared,
              pickMode: "swap",
              swapWithPickId: swapOptions[0]?.id ?? null,
            })
          }
        >
          Swap
        </button>
      </div>

      {mode === "protected" ? (
        <>
          <span className={label}>Protection level</span>
          <select
            className={select}
            value={protectedTopN ?? ""}
            onChange={(e) => {
              const topN = Number(e.target.value);
              setTerms({
                protectedTopN: topN,
                // Later years can't be heavier than the first.
                ...(asset.protectionSteps
                  ? {
                      protectionSteps: {
                        ...asset.protectionSteps,
                        steps: asset.protectionSteps.steps.map((step) => ({
                          ...step,
                          topN: Math.min(step.topN, topN),
                        })),
                      },
                    }
                  : {}),
              });
            }}
          >
            {levels.map((one) => (
              <option key={one.topN} value={one.topN}>
                {one.label}
              </option>
            ))}
          </select>
          {round === 1 && ctx.levels?.blockedNote ? (
            <span className={note}>{ctx.levels.blockedNote}</span>
          ) : null}

          <span className={label}>If it doesn&apos;t convey</span>
          <select
            className={select}
            value={outcome ?? "end"}
            onChange={(e) => chooseOutcome(e.target.value)}
          >
            <option value="rollover" disabled={year + 1 > last}>
              Rolls over, same protection
            </option>
            <option value="changesEachYear" disabled={year + 1 > last}>
              Rolls over, protection changes each year
            </option>
            <option value="convert">Converts to 2nd round picks</option>
            <option value="end">Is gone</option>
          </select>

          {outcome === "rollover" ? (
            <>
              <span className={label}>Conveys unprotected in</span>
              <select
                className={select}
                value={asset.protectionFinalYear ?? year + 1}
                onChange={(e) =>
                  setTerms({ protectionFinalYear: Number(e.target.value) })
                }
              >
                {yearsAfter(year).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <span className={note}>
                Can&apos;t roll over past {last}, the last draft the league
                allows trading.
              </span>
            </>
          ) : null}

          {outcome === "changesEachYear" && asset.protectionSteps ? (
            <>
              <span className={label}>Protection in later years</span>
              <div className="space-y-1.5">
                <div className="flex items-center gap-3 text-xs">
                  <span className="w-10 shrink-0 text-brand-dark">{year}</span>
                  <span className="text-brand-muted">
                    {coverOf(
                      protectedTopN ?? 0,
                      ctx.levels?.lottery ?? 0,
                      round,
                    )}{" "}
                    (set above)
                  </span>
                </div>
                {steps.map((step, index) => {
                  const ceiling =
                    index === 0 ? (protectedTopN ?? 0) : steps[index - 1].topN;
                  return (
                    <div key={step.year} className="flex items-center gap-3">
                      <span className="w-10 shrink-0 text-xs text-brand-dark">
                        {step.year}
                      </span>
                      <select
                        className={select}
                        value={step.topN}
                        aria-label={`Protection in ${step.year}`}
                        onChange={(e) => {
                          const topN = Number(e.target.value);
                          setSteps({
                            ...asset.protectionSteps!,
                            steps: steps.map((one, i) =>
                              i === index
                                ? { ...one, topN }
                                : i > index
                                  ? { ...one, topN: Math.min(one.topN, topN) }
                                  : one,
                            ),
                          });
                        }}
                      >
                        {levels
                          .filter((one) => one.topN <= ceiling)
                          .map((one) => (
                            <option key={one.topN} value={one.topN}>
                              {one.label}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Remove ${step.year}`}
                        disabled={steps.length === 1}
                        onClick={() =>
                          setSteps({
                            ...asset.protectionSteps!,
                            steps: steps.slice(0, index),
                          })
                        }
                        className="shrink-0 px-1 text-brand-muted hover:text-red-500 disabled:opacity-30"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
              {lastStepYear + 1 <= last ? (
                <button
                  type="button"
                  onClick={() =>
                    setSteps({
                      ...asset.protectionSteps!,
                      steps: [
                        ...steps,
                        {
                          year: lastStepYear + 1,
                          topN: steps[steps.length - 1]?.topN ?? 1,
                        },
                      ],
                    })
                  }
                  className="mt-1.5 text-xs font-semibold text-brand-cta-dark"
                >
                  + Add a year
                </button>
              ) : null}
              <span className={note}>
                Each year must be the same or lighter than the year before.
              </span>

              <span className={label}>If it still hasn&apos;t conveyed</span>
              <select
                className={select}
                value={asset.protectionSteps.then}
                onChange={(e) =>
                  setSteps({
                    ...asset.protectionSteps!,
                    then: e.target.value as ProtectionSteps["then"],
                  })
                }
              >
                <option value="convert">Converts to 2nd round picks</option>
                <option value="unprotected" disabled={lastStepYear + 1 > last}>
                  Unprotected the next year
                </option>
                <option value="gone">Is gone</option>
              </select>
              {asset.protectionSteps.then === "convert" ? (
                <SecondsFields
                  asset={asset}
                  ctx={ctx}
                  after={lastStepYear}
                  years={yearsAfter(lastStepYear)}
                  secondsIn={secondsIn}
                  setTerms={setTerms}
                  showNote={false}
                />
              ) : null}
            </>
          ) : null}

          {outcome === "convert" ? (
            <SecondsFields
              asset={asset}
              ctx={ctx}
              after={year}
              years={yearsAfter(year)}
              secondsIn={secondsIn}
              setTerms={setTerms}
              showNote
            />
          ) : null}

          {outcome === "end" ? (
            <span className={note}>
              {sender} keeps the pick. The trade review warns the other owner it
              may never convey.
            </span>
          ) : null}
        </>
      ) : null}

      {mode === "swap" ? (
        <>
          <span className={label}>Swapped with</span>
          <select
            className={select}
            value={asset.swapWithPickId ?? ""}
            onChange={(e) =>
              setTerms({ swapWithPickId: Number(e.target.value) })
            }
          >
            {swapOptions.map((pick) => (
              <option key={pick.id} value={pick.id}>
                {pickOption(pick, ctx)}
              </option>
            ))}
          </select>
          <span className={label}>Swap protection</span>
          <select
            className={select}
            value={asset.swapTopN ?? ""}
            onChange={(e) =>
              setTerms({
                swapTopN: e.target.value ? Number(e.target.value) : null,
              })
            }
          >
            <option value="">No swap protection</option>
            {levels.map((one) => (
              <option key={one.topN} value={one.topN}>
                No swap if {sender}&apos;s pick is top-{one.topN}
              </option>
            ))}
          </select>
          <span className={note}>
            {asset.toTeamId
              ? `${ctx.city(asset.toTeamId)}, the team receiving this swap, holds the right. Once the draft order is set, Avora swaps automatically if ${ctx.city(asset.toTeamId)}'s pick would improve.`
              : "The team receiving this swap holds the right. Once the draft order is set, Avora swaps automatically if its pick would improve."}{" "}
            Both picks must be in the same draft and round. If either pick is
            traded later, the swap goes with it.
          </span>
        </>
      ) : null}
    </>
  );
}

/** Number of 2nd round picks, then Year / Whose / Protection for each. */
function SecondsFields({
  asset,
  ctx,
  after,
  years,
  secondsIn,
  setTerms,
  showNote,
}: {
  asset: PickedAsset;
  ctx: PickContext;
  after: number;
  years: number[];
  secondsIn: (year: number) => DraftPick[];
  setTerms: (patch: Partial<ProtectionTerms>) => void;
  showNote: boolean;
}) {
  const rows = asset.secondRounds ?? [];
  const write = (next: SecondRound[]) =>
    setTerms({ secondRounds: next, convertSecondRounds: next.length || 1 });

  const setCount = (count: number) => {
    const next = rows.slice(0, count);
    for (const y of years) {
      for (const pick of secondsIn(y)) {
        if (next.length < count && !next.some((row) => row.pickId === pick.id))
          next.push({ year: y, pickId: pick.id, topN: null });
      }
      if (next.length >= count) break;
    }
    write(next);
  };

  return (
    <>
      <span className={label}>Number of 2nd round picks</span>
      <select
        className={select}
        value={rows.length || 1}
        onChange={(e) => setCount(Number(e.target.value))}
      >
        {[1, 2, 3, 4].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.6fr)] gap-1.5 text-[11px] text-brand-muted">
        <span>Year</span>
        <span>Whose</span>
        <span>Protection</span>
        {rows.map((row, index) => {
          const options = secondsIn(row.year).filter(
            (pick) =>
              pick.id === row.pickId ||
              !rows.some((other) => other.pickId === pick.id),
          );
          return (
            <div key={index} className="contents">
              <select
                className={select}
                value={row.year}
                aria-label="Year"
                onChange={(e) => {
                  const y = Number(e.target.value);
                  const pick = secondsIn(y).find(
                    (one) => !rows.some((other) => other.pickId === one.id),
                  );
                  write(
                    rows.map((one, i) =>
                      i === index
                        ? { ...one, year: y, pickId: pick?.id ?? 0 }
                        : one,
                    ),
                  );
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <select
                className={select}
                value={row.pickId || ""}
                aria-label="Whose"
                onChange={(e) =>
                  write(
                    rows.map((one, i) =>
                      i === index
                        ? { ...one, pickId: Number(e.target.value) }
                        : one,
                    ),
                  )
                }
              >
                {options.length === 0 ? (
                  <option value="">No 2nd that year</option>
                ) : null}
                {options.map((pick) => (
                  <option key={pick.id} value={pick.id}>
                    {ctx.city(pick.originalTeam.id)}
                  </option>
                ))}
              </select>
              <select
                className={select}
                value={row.topN ?? ""}
                aria-label="Protection"
                onChange={(e) =>
                  write(
                    rows.map((one, i) =>
                      i === index
                        ? {
                            ...one,
                            topN: e.target.value
                              ? Number(e.target.value)
                              : null,
                          }
                        : one,
                    ),
                  )
                }
              >
                <option value="">Unprotected</option>
                {(ctx.levels?.secondRound ?? []).map((one) => (
                  <option key={one.topN} value={one.topN}>
                    {one.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
      {showNote ? (
        <span className={note}>
          A 2nd&apos;s protection counts spots within the round.
        </span>
      ) : null}
      {rows.length === 0 || rows.some((row) => !row.pickId) ? (
        <span className="mt-1 block text-[11px] text-amber-600">
          {ctx.city(asset.fromTeamId)} has no 2nd round pick to name after{" "}
          {after}.
        </span>
      ) : null}
    </>
  );
}

/** The sending team's picks a better/worse group can hold. */
export const choiceEligible = (
  ctx: PickContext,
  teamId: number,
  year: number,
  round: number,
) =>
  ctx.picks.filter(
    (pick) =>
      pick.currentTeam.id === teamId &&
      pick.seasonStartYear === year &&
      pick.round === round &&
      !pick.usedAt &&
      (pick.isTradeable || pick.untradeableReason === "backToBack"),
  );

/** View 7 — the better or worse of 2-3 picks. */
export function PickChoiceFields({
  asset,
  ctx,
  setTerms,
}: {
  asset: PickedAsset;
  ctx: PickContext;
  setTerms: (patch: Partial<ProtectionTerms>) => void;
}) {
  const round = asset.round ?? 1;
  const year = asset.pickYear ?? 0;
  const receiver = asset.toTeamId ? ctx.city(asset.toTeamId) : "The other team";
  const sender = ctx.city(asset.fromTeamId);
  const ids = asset.choicePickIds ?? [];
  const eligible = choiceEligible(ctx, asset.fromTeamId, year, round);
  const years = [
    ...new Set(
      ctx.picks
        .filter((pick) => pick.round === round)
        .map((pick) => pick.seasonStartYear),
    ),
  ]
    .filter((y) => choiceEligible(ctx, asset.fromTeamId, y, round).length >= 2)
    .sort((a, b) => a - b);

  return (
    <>
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
        {receiver} gets
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          className={segment(asset.choiceMode === "better")}
          onClick={() => setTerms({ choiceMode: "better" })}
        >
          The better pick
        </button>
        <button
          type="button"
          className={segment(asset.choiceMode !== "better")}
          onClick={() => setTerms({ choiceMode: "worse" })}
        >
          The worse pick
        </button>
      </div>

      <span className={label}>Draft</span>
      <select
        className={select}
        value={year}
        onChange={(e) => {
          const y = Number(e.target.value);
          setTerms({
            pickYear: y,
            choicePickIds: choiceEligible(ctx, asset.fromTeamId, y, round)
              .slice(0, 2)
              .map((pick) => pick.id),
          });
        }}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>

      <span className={label}>Picks in the group</span>
      <div className="space-y-1.5">
        {ids.map((id, index) => (
          <div key={index} className="flex items-center gap-2">
            <select
              className={select}
              value={id}
              aria-label={`Pick ${index + 1}`}
              onChange={(e) =>
                setTerms({
                  choicePickIds: ids.map((one, i) =>
                    i === index ? Number(e.target.value) : one,
                  ),
                })
              }
            >
              {eligible
                .filter((pick) => pick.id === id || !ids.includes(pick.id))
                .map((pick) => (
                  <option key={pick.id} value={pick.id}>
                    {pickOption(pick, ctx)}
                  </option>
                ))}
            </select>
            {ids.length > 2 ? (
              <button
                type="button"
                aria-label="Remove this pick"
                onClick={() =>
                  setTerms({ choicePickIds: ids.filter((_, i) => i !== index) })
                }
                className="shrink-0 px-1 text-brand-muted hover:text-red-500"
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {ids.length < 3 && eligible.length > ids.length ? (
        <button
          type="button"
          onClick={() =>
            setTerms({
              choicePickIds: [
                ...ids,
                eligible.find((pick) => !ids.includes(pick.id))!.id,
              ],
            })
          }
          className="mt-1.5 text-xs font-semibold text-brand-cta-dark"
        >
          + Add a pick (up to 3)
        </button>
      ) : null}
      <span className={note}>
        Protection already on a pick applies first. Leftover picks stay with{" "}
        {sender}.
      </span>
    </>
  );
}
