"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FiCheck, FiMinus, FiPlus, FiX } from "react-icons/fi";
import {
  CONTRACT_TYPE_LABEL,
  useDfaFixMutation,
  useDfaOfferScreenQuery,
  useDfaPreviewMutation,
  useDfaSendMutation,
  useDfaSntProposeMutation,
  type DfaContractType,
  type DfaFunding,
  type FundingOption,
  type OfferInput,
  type OfferPreview,
  type Shape,
} from "@/lib/store/api/endpoints/dfaApi";
import { useTeamRosterQuery } from "@/lib/store/api/endpoints/rosterApi";
import {
  ErrorBanner,
  Modal,
  MoneyInput,
  Notice,
  PreviousOffersPanel,
  averageOf,
  btn,
  dateTime,
  errorStatus,
  errorText,
  fieldLabel,
  fillByShape,
  fromYear1,
  input,
  money,
  seasonLabel,
  shortMoney,
  totalOf,
} from "./shared";
import CapImpactPanel from "./CapImpactPanel";

const OFFERABLE: DfaContractType[] = [
  "standard",
  "supermax",
  "nonGuaranteed",
  "partiallyGuaranteed",
  "veteranMinimum",
  "twoWay",
];

/** V6 (page 20): the amount moves in $100K steps. */
const STEP = 100_000;

const TEMPERATURE_LABEL = { hot: "Hot", normal: "Normal", cold: "Cold" } as const;

/**
 * V6 offer screen (PDF page 20): the player on top, then four steps:
 * 1 how you'll pay him, 2 length and options, 3 the amount and its shape,
 * 4 check and send. Send stays off until every step is valid.
 */
export default function OfferScreen({
  leagueId,
  teamId,
  leaguePlayerId,
  onClose,
  onSent,
}: {
  leagueId: number;
  teamId: number;
  leaguePlayerId: number | null;
  onClose: () => void;
  onSent: (message: string) => void;
}) {
  const open = leaguePlayerId !== null;
  const { data: screen, isFetching, error: loadError } = useDfaOfferScreenQuery(
    { leagueId, teamId, leaguePlayerId: leaguePlayerId ?? 0 },
    { skip: !open, refetchOnMountOrArgChange: true },
  );
  const [preview, { data: checked, originalArgs: checkedArgs }] = useDfaPreviewMutation();
  const [fix, { isLoading: fixing }] = useDfaFixMutation();
  const [send, { isLoading: sending }] = useDfaSendMutation();
  const [propose, { isLoading: proposing }] = useDfaSntProposeMutation();

  const [funding, setFunding] = useState<DfaFunding>("capSpace");
  const [contractType, setContractType] = useState<DfaContractType>("standard");
  const [years, setYears] = useState(1);
  const [shape, setShape] = useState<Shape>("flat");
  const [changePct, setChangePct] = useState(0);
  const [salaries, setSalaries] = useState<number[]>([]);
  const [playerOption, setPlayerOption] = useState(false);
  const [teamOption, setTeamOption] = useState(false);
  const [guaranteed, setGuaranteed] = useState<number[]>([]);
  const [groupChoice, setGroupChoice] = useState<string>("none");
  const [newGroupMode, setNewGroupMode] = useState<"firstToAccept" | "priority">("firstToAccept");
  const [timeoutDefault, setTimeoutDefault] = useState<"confirm" | "pass">("confirm");
  const [isFinal, setIsFinal] = useState(false);
  const [pkg, setPkg] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [switchWarning, setSwitchWarning] = useState<string | null>(null);
  const [lastCheck, setLastCheck] = useState<OfferPreview | undefined>(undefined);
  const [capNote, setCapNote] = useState<string | null>(null);
  // V6: the amount follows the middle of his range until the owner sets it.
  const [edited, setEdited] = useState(false);
  const middledFor = useRef<string | null>(null);

  const signAndTrade = funding === "signAndTrade";
  const { data: roster } = useTeamRosterQuery({ leagueId, teamId }, { skip: !open || !signAndTrade });

  // Fill once per screen load (§20: exact ask in the own window, middle of the range otherwise).
  const filledFor = useRef<number | null>(null);
  useEffect(() => {
    if (!screen || filledFor.current === screen.player.leaguePlayerId) return;
    filledFor.current = screen.player.leaguePlayerId;
    const f = screen.fill;
    const mine = screen.myOffer;
    const base = mine && ["sent", "countered", "final"].includes(mine.status) ? mine : null;
    setFunding(base?.funding ?? f.funding);
    setContractType(base?.contractType ?? f.contractType);
    const s = base?.salaries ?? f.salaries;
    setSalaries(s);
    setYears(s.length);
    setShape(base ? "custom" : f.shape);
    setChangePct(base ? 0 : f.changePct);
    const po = s.length > 1 && (base?.playerOption ?? f.playerOption);
    const to = s.length > 1 && !po && (base?.teamOption ?? false);
    setPlayerOption(po);
    setTeamOption(to);
    setGuaranteed(s.map(() => 0));
    setGroupChoice(base?.groupId ? String(base.groupId) : "none");
    setIsFinal(false);
    setError(null);
    setCapNote(null);
    // Revising an offer keeps his own amount; a fresh one starts at the middle.
    setEdited(!!base);
    middledFor.current = `${s.length}|${po}|${to}|${base?.contractType ?? f.contractType}`;
  }, [screen]);

  useEffect(() => {
    if (!open) {
      filledFor.current = null;
      setLastCheck(undefined);
    }
  }, [open]);

  const offer: OfferInput | null = useMemo(() => {
    if (!screen || !salaries.length) return null;
    return {
      leaguePlayerId: screen.player.leaguePlayerId,
      funding,
      contractType,
      salaries,
      shape,
      changePct,
      playerOption,
      teamOption,
      ...(contractType === "partiallyGuaranteed" ? { guaranteedAmounts: guaranteed } : {}),
      ...(groupChoice === "new"
        ? { newGroup: { mode: newGroupMode, timeoutDefault } }
        : groupChoice !== "none"
          ? { groupId: Number(groupChoice) }
          : { groupId: null }),
      ...(isFinal ? { final: true } : {}),
    };
  }, [screen, funding, contractType, salaries, shape, changePct, playerOption, teamOption, guaranteed, groupChoice, newGroupMode, timeoutDefault, isFinal]);

  // Live check as the owner types.
  useEffect(() => {
    if (!offer) return;
    const t = setTimeout(() => {
      preview({ leagueId, teamId, offer }).catch(() => undefined);
    }, 250);
    return () => clearTimeout(t);
  }, [offer, preview, leagueId, teamId]);

  // V6 (screen fix 4): keep the last answer on screen until the new one lands.
  useEffect(() => {
    if (checked) setLastCheck(checked);
  }, [checked]);
  const p: OfferPreview | undefined = checked ?? lastCheck;
  const legalPcts = p?.legalChangePcts ?? screen?.legalChangePcts ?? [0];
  const rules = p?.rules ?? screen?.rules;
  const minimumDeal = funding === "minimum" || contractType === "veteranMinimum";
  const own = screen?.kind === "ownWindow";
  const option: FundingOption | undefined = screen?.fundingOptions.find((o) => o.funding === funding);

  /** Salaries for an average, keeping the shape and capped by the source's Year 1. */
  const layAverage = (avg: number, n = years, sh: Shape = shape, pct = changePct) => {
    const use = sh === "custom" ? "flat" : sh;
    const usePct = use === "flat" ? 0 : pct;
    let next = fillByShape(avg, n, use, usePct);
    if (rules && next[0] > rules.year1Cap) {
      next = fromYear1(rules.year1Cap, n, use, usePct);
      setCapNote(`Capped by ${rules.year1CapReason}: the amount can’t go higher with this source.`);
    } else {
      setCapNote(null);
    }
    setSalaries(next);
    setGuaranteed((g) => next.map((_, i) => g[i] ?? 0));
    if (sh === "custom") setShape("flat");
  };

  /** The owner sets the amount: it stops following the middle. */
  const setAmount = (v: number) => {
    if (v <= 0) return;
    setEdited(true);
    layAverage(v);
  };

  // A minimum deal pays the scale for his years of service, year by year:
  // the server works those amounts out.
  const fillMinimum = (n: number, f: DfaFunding = funding) => {
    if (!screen) return;
    const first = Array.from({ length: n }, () => screen.player.minSalary);
    setSalaries(first);
    setGuaranteed(first.map(() => 0));
    setShape("flat");
    setChangePct(0);
    if (offer) {
      fix({ leagueId, teamId, offer: { ...offer, funding: f, contractType: "veteranMinimum", salaries: first } })
        .unwrap()
        .then((r) => setSalaries(r.salaries))
        .catch(() => undefined);
    }
  };

  const onYears = (n: number, minimum = minimumDeal) => {
    setYears(n);
    // V6: no options on a 1-year deal.
    if (n === 1) {
      setPlayerOption(false);
      setTeamOption(false);
    }
    if (minimum) {
      fillMinimum(n);
      return;
    }
    if (!edited && !own) {
      // A first guess at the middle for this length; the live check corrects it.
      const guess = screen?.neededByYears?.find((x) => x.years === n);
      const mid = guess?.range ? (guess.range.low + guess.range.high) / 2 : guess?.average;
      if (mid) {
        layAverage(mid, n);
        return;
      }
    }
    layAverage(averageOf(salaries), n);
  };

  const onFunding = (f: DfaFunding) => {
    if (!screen) return;
    const opt = screen.fundingOptions.find((o) => o.funding === f);
    if (!opt || !opt.available) return;
    setFunding(f);
    if (groupChoice !== "none" && groupChoice !== "new") setGroupChoice("none");
    const n = Math.min(Math.max(years, opt.minYears), screen.player.minimumTrack ? 2 : opt.maxYears);
    if (f === "minimum") {
      setContractType("veteranMinimum");
      setYears(n);
      if (n === 1) {
        setPlayerOption(false);
        setTeamOption(false);
      }
      fillMinimum(n, f);
      return;
    }
    if (contractType === "veteranMinimum") {
      setContractType("standard");
      setEdited(false);
      middledFor.current = null;
    }
    if (n !== years) onYears(n, false);
    else if (minimumDeal) layAverage(averageOf(salaries), n);
  };

  const onContractType = (t: DfaContractType) => {
    setContractType(t);
    if (t === "veteranMinimum") {
      const minOpt = screen?.fundingOptions.find((o) => o.funding === "minimum");
      if (minOpt) setFunding("minimum");
      const n = Math.min(years, 2);
      setYears(n);
      fillMinimum(n, "minimum");
    }
  };

  const onOption = (o: "none" | "player" | "team") => {
    setPlayerOption(o === "player");
    setTeamOption(o === "team");
  };

  const onShape = (sh: Exclude<Shape, "custom">) => {
    setShape(sh);
    const pct = sh === "flat" ? 0 : changePct || Math.min(5, Math.max(...legalPcts));
    setChangePct(pct);
    layAverage(averageOf(salaries), years, sh, pct);
  };

  const onPct = (pct: number) => {
    const sh = shape === "custom" || shape === "flat" ? "rising" : shape;
    setChangePct(pct);
    setShape(sh);
    layAverage(averageOf(salaries), years, sh, pct);
  };

  const onYearSalary = (i: number, v: number) => {
    setSalaries(salaries.map((s, j) => (j === i ? v : s)));
    setShape("custom");
    setEdited(true);
  };

  // V6: his range for these years and options comes from the live check.
  // When the years or options change and the owner hasn't set the amount,
  // move it to the new middle once.
  const optKey = `${years}|${playerOption}|${teamOption}|${contractType}`;
  useEffect(() => {
    if (!checked || !checkedArgs || edited || minimumDeal || own) return;
    const o = checkedArgs.offer;
    const k = `${o.salaries.length}|${!!o.playerOption}|${!!o.teamOption}|${o.contractType}`;
    if (k !== optKey || middledFor.current === k || !checked.rangeAtLength) return;
    middledFor.current = k;
    const mid = (checked.rangeAtLength.low + checked.rangeAtLength.high) / 2;
    if (Math.abs(mid - averageOf(salaries)) >= 1000) layAverage(mid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked, checkedArgs]);

  const doFix = async () => {
    if (!offer) return;
    try {
      const r = await fix({ leagueId, teamId, offer }).unwrap();
      setSalaries(r.salaries);
      setShape("custom");
      setEdited(true);
    } catch (e) {
      setError(errorText(e, "Couldn’t fix this offer."));
    }
  };

  const doSend = async (confirmSwitchRoute = false) => {
    if (!offer || !screen) return;
    setError(null);
    try {
      if (signAndTrade) {
        const homeTeamId = screen.player.homeTeamId;
        if (!homeTeamId) throw new Error("No team holds his rights.");
        await propose({
          leagueId,
          teamId,
          offer,
          package: pkg.map((id) => ({ kind: "player", fromTeamId: teamId, toTeamId: homeTeamId, leaguePlayerId: id })),
        }).unwrap();
        onSent(`Sign-and-trade for ${screen.player.name} sent to his team for approval.`);
      } else {
        const r = await send({ leagueId, teamId, offer: { ...offer, ...(confirmSwitchRoute ? { confirmSwitchRoute: true } : {}) } }).unwrap();
        // V6: no reply timing; an offer below his range is declined right away.
        onSent(
          r.status === "declined"
            ? `${screen.player.name}: ${r.message ?? "Below his asking range: declined automatically."}`
            : `Offer sent to ${screen.player.name}'s agent.`,
        );
      }
      setSwitchWarning(null);
      onClose();
    } catch (e) {
      if (errorStatus(e) === 409 && !signAndTrade) {
        setSwitchWarning(errorText(e, "Sending this withdraws your offers on the other route."));
        return;
      }
      setError(errorText(e, "That offer could not be sent."));
    }
  };

  const limits = screen?.limits;
  const total = totalOf(salaries);
  const average = averageOf(salaries);
  const problems = p?.problems ?? [];
  const blocked = !!limits && (limits.barred || (limits.locked && !limits.finalAvailable));

  // His range at the chosen years and options (free agency, priced players).
  const range = !own && !screen?.player.minimumTrack ? (p?.rangeAtLength ?? screen?.player.rangeAtLength ?? null) : null;
  const middle = range ? Math.round((range.low + range.high) / 2) : null;
  const status: { tone: "green" | "amber" | "red"; text: string } | null = !screen
    ? null
    : range
      ? average < range.low
        ? { tone: "red", text: "Below his range: he’ll decline this offer right away." }
        : average > range.high
          ? { tone: "amber", text: "Above his range: you’re paying more than he asks." }
          : { tone: "green", text: `Inside his range for ${years} year${years === 1 ? "" : "s"}.` }
      : p
        ? { tone: p.liveCheck.ok ? "green" : "amber", text: p.liveCheck.text }
        : null;

  // Step 4 numbers: tax room after signing and the hard cap from the source.
  const firstRow = p?.capImpact?.rows[0];
  const taxRoom = firstRow ? (firstRow.taxRoom ?? firstRow.lines.tax - firstRow.teamTotal) : null;

  const sourceReady = !!option && option.available;
  const canSend =
    !!screen &&
    !!p &&
    sourceReady &&
    salaries.length > 0 &&
    !sending &&
    !proposing &&
    !blocked &&
    problems.length === 0 &&
    !screen.paused;

  const maxYears = screen?.player.minimumTrack ? Math.min(2, rules?.maxYears ?? 2) : (rules?.maxYears ?? 5);
  const minYears = rules?.minYears ?? 1;
  const yearChoices = Array.from({ length: Math.max(0, maxYears - minYears + 1) }, (_, i) => minYears + i);
  const cards = (screen?.fundingOptions ?? []).filter((o) => o.funding !== "signAndTrade");
  const snt = screen?.fundingOptions.find((o) => o.funding === "signAndTrade");
  const rangeForWanted =
    screen?.neededByYears?.find((x) => x.years === screen.player.yearsWanted)?.range ?? screen?.player.range ?? null;

  return (
    <Modal
      open={open}
      wide
      onClose={onClose}
      title={screen ? `Offer: ${screen.player.name}` : "Offer"}
      subtitle={
        screen
          ? screen.kind === "ownWindow"
            ? "Own free agent window: only your team can negotiate with him."
            : screen.player.isRestricted && !screen.team.isHome
              ? "Restricted free agent: if he picks your offer it becomes an offer sheet his team can match within 48 hours."
              : "Your offer is private. Only you see it until he signs."
          : undefined
      }
      footer={
        screen ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-brand-muted">
              Offers used {limits?.used ?? 0} of {limits?.allowed ?? 0}
              {limits?.cooldownUntil ? ` · cooldown until ${dateTime(limits.cooldownUntil)}` : ""}
            </p>
            <div className="flex gap-2">
              <button type="button" className={btn.ghost} onClick={onClose}>
                Cancel
              </button>
              <button type="button" className={btn.primary} disabled={!canSend} onClick={() => void doSend()}>
                {signAndTrade
                  ? "Send for approval"
                  : isFinal
                    ? "Send final offer"
                    : screen.myOffer && ["sent", "countered"].includes(screen.myOffer.status)
                      ? "Send revised offer"
                      : "Send offer"}
              </button>
            </div>
          </div>
        ) : null
      }
    >
      {isFetching && !screen ? <p className="text-sm text-brand-muted">Loading…</p> : null}
      {loadError ? <ErrorBanner message={errorText(loadError, "This player can’t be offered right now.")} /> : null}
      {screen ? (
        <div className="space-y-4">
          {/* The player */}
          <div className="rounded-xl border border-brand-border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-semibold text-brand-dark">{screen.player.name}</p>
                <p className="text-xs text-brand-muted">
                  {screen.player.rank ? `Rank ${screen.player.rank}` : "Unranked"} · Age {screen.player.age}
                  {screen.player.position ? ` · ${screen.player.position}` : ""} · {screen.player.yearsOfService} yrs of
                  service
                  {screen.player.isRestricted ? " · RFA" : ""}
                  {screen.player.minimumTrack ? " · minimum track" : ""}
                </p>
              </div>
              {screen.market.temperature ? (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    screen.market.temperature === "hot"
                      ? "bg-red-50 text-red-700"
                      : screen.market.temperature === "cold"
                        ? "bg-sky-50 text-sky-700"
                        : "bg-brand-soft text-brand-dark"
                  }`}
                >
                  {TEMPERATURE_LABEL[screen.market.temperature]} market
                  {screen.market.temperaturePct
                    ? ` (${screen.market.temperaturePct > 0 ? "+" : ""}${screen.market.temperaturePct}%)`
                    : ""}
                </span>
              ) : null}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-brand-soft p-3">
                {screen.player.minimumTrack ? (
                  <>
                    {/* V6: only his minimum and 1–2 years; no range, no years by age. */}
                    <p className="text-xs text-brand-muted">His minimum</p>
                    <p className="text-lg font-bold text-brand-dark">{money(screen.player.minSalary)} / yr</p>
                  </>
                ) : screen.player.ask !== null ? (
                  <>
                    <p className="text-xs text-brand-muted">His ask</p>
                    <p className="text-lg font-bold text-brand-dark">{money(screen.player.ask)} / yr</p>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-brand-muted">
                      Asking range for {screen.player.yearsWanted} year{screen.player.yearsWanted === 1 ? "" : "s"}
                    </p>
                    <p className="text-lg font-bold text-brand-dark">
                      {money(rangeForWanted?.low)} – {money(rangeForWanted?.high)}
                    </p>
                  </>
                )}
              </div>
              <div className="rounded-lg bg-brand-soft p-3">
                <p className="text-xs text-brand-muted">Years he wants</p>
                <p className="text-lg font-bold text-brand-dark">
                  {screen.player.minimumTrack
                    ? "1–2 years"
                    : `${screen.player.yearsWanted} year${screen.player.yearsWanted === 1 ? "" : "s"}`}
                </p>
                {screen.player.wantsOption && !screen.player.minimumTrack ? (
                  <p className="text-xs text-brand-dark">With a player option</p>
                ) : null}
              </div>
            </div>
            {screen.player.minimumTrack ? null : (
              <BreakdownCard b={screen.player.breakdown} rank={screen.player.rank} age={screen.player.age} />
            )}
          </div>

          {limits?.barred ? <Notice tone="red">He won’t negotiate with your team again this free agency.</Notice> : null}
          {limits?.burnedBridge ? <Notice>You withdrew from him once: he values your next offer a little less.</Notice> : null}
          {limits?.locked ? (
            <Notice>
              He’s nearing a decision. Offers are locked
              {limits.finalAvailable ? "; you can send one sealed final offer (raise only)." : "."}
            </Notice>
          ) : null}
          {screen.paused ? <Notice tone="blue">Free agency is paused by the commissioner.</Notice> : null}

          {screen.myOffer ? (
            <div className="rounded-xl border border-brand-border p-4 text-sm">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-muted">Your current offer</p>
              <p className="text-brand-dark">
                {money(averageOf(screen.myOffer.salaries))} / yr × {screen.myOffer.salaries.length}
              </p>
              {screen.myOffer.message ? <p className="mt-1 text-brand-muted">“{screen.myOffer.message}”</p> : null}
              {screen.myOffer.counterAsk ? (
                <p className="mt-1 text-brand-dark">He countered at {money(screen.myOffer.counterAsk)} / yr.</p>
              ) : null}
            </div>
          ) : null}
          <PreviousOffersPanel offers={screen.previousOffers} />

          <ErrorBanner message={error} />
          {switchWarning ? (
            <Notice>
              <p>{switchWarning}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={btn.small} onClick={() => void doSend(true)}>
                  Withdraw them and send
                </button>
                <button type="button" className={btn.small} onClick={() => setSwitchWarning(null)}>
                  Keep my other offers
                </button>
              </div>
            </Notice>
          ) : null}

          {/* Step 1 */}
          <Step n={1} title="How you’ll pay him">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((o) => (
                <FundingCard
                  key={o.funding}
                  o={o}
                  selected={funding === o.funding}
                  minimumTrack={screen.player.minimumTrack}
                  onPick={() => onFunding(o.funding)}
                />
              ))}
            </div>
            <label
              className={`mt-3 flex items-start gap-2 text-sm ${snt?.available ? "text-brand-dark" : "text-brand-muted"}`}
            >
              <input
                type="checkbox"
                className="mt-0.5"
                checked={signAndTrade}
                disabled={!snt?.available}
                onChange={(e) => {
                  if (e.target.checked) {
                    setFunding("signAndTrade");
                    if (snt && (years < snt.minYears || years > snt.maxYears))
                      onYears(Math.min(Math.max(years, snt.minYears), snt.maxYears), false);
                  } else {
                    onFunding(screen.fill.funding);
                  }
                }}
              />
              <span>
                Sign-and-trade
                <span className="block text-xs text-brand-muted">
                  {snt
                    ? `His team signs him and trades him to you: ${snt.minYears}–${snt.maxYears} years, hard cap at the first apron.`
                    : "Only when another team holds his rights, before the season starts."}
                </span>
              </span>
            </label>
            {signAndTrade ? (
              <div className="mt-2 rounded-lg border border-brand-border p-3">
                <p className="mb-2 text-xs text-brand-muted">
                  What you send his team in return (optional). His team must approve before the offer reaches him.
                </p>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {(roster?.players ?? [])
                    .filter((pl) => pl.status === "rostered")
                    .map((pl) => (
                      <label key={pl.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={pkg.includes(pl.id)}
                          onChange={(e) =>
                            setPkg((cur) => (e.target.checked ? [...cur, pl.id] : cur.filter((x) => x !== pl.id)))
                          }
                        />
                        {pl.name} <span className="text-xs text-brand-muted">{money(pl.salary)}</span>
                      </label>
                    ))}
                </div>
              </div>
            ) : null}
          </Step>

          {/* Step 2 */}
          <Step n={2} title="Length and options">
            <p className={fieldLabel}>Years</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {yearChoices.map((n) => {
                const wanted = n === screen.player.yearsWanted && !screen.player.minimumTrack;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onYears(n)}
                    aria-pressed={years === n}
                    className={`min-w-16 rounded-lg border px-3 py-2 text-sm ${
                      years === n
                        ? "border-brand-cta bg-brand-cta/10 font-semibold text-brand-dark"
                        : "border-brand-border text-brand-dark hover:bg-brand-soft"
                    }`}
                  >
                    {n} yr{n === 1 ? "" : "s"}
                    {wanted ? <span className="block text-[10px] font-medium text-emerald-700">He wants</span> : null}
                  </button>
                );
              })}
            </div>
            {rules?.lengthReason ? <p className="mt-1 text-xs text-brand-muted">{rules.lengthReason}</p> : null}

            <p className={`${fieldLabel} mt-3`}>Final-year option</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {(
                [
                  ["none", "No option"],
                  ["player", "Player option"],
                  ["team", "Team option"],
                ] as const
              ).map(([k, label]) => {
                const on = k === "player" ? playerOption : k === "team" ? teamOption : !playerOption && !teamOption;
                const off = k !== "none" && (years === 1 || minimumDeal);
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={off}
                    onClick={() => onOption(k)}
                    aria-pressed={on}
                    className={`rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                      on
                        ? "border-brand-cta bg-brand-cta/10 font-semibold text-brand-dark"
                        : "border-brand-border text-brand-dark hover:bg-brand-soft"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {years === 1 ? (
              <p className="mt-1 text-xs text-brand-muted">No options on a 1-year deal.</p>
            ) : teamOption ? (
              <p className="mt-1 text-xs text-amber-700">A team option lowers what he thinks your offer is worth by 5%.</p>
            ) : null}

            <label className={`${fieldLabel} mt-3 max-w-xs`}>
              Contract type
              <select
                className={input}
                value={contractType}
                onChange={(e) => onContractType(e.target.value as DfaContractType)}
              >
                {OFFERABLE.map((t) => (
                  <option key={t} value={t}>
                    {CONTRACT_TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
          </Step>

          {/* Step 3 */}
          <Step n={3} title="Amount">
            {range && middle !== null ? <RangeBar low={range.low} high={range.high} value={average} /> : null}
            {minimumDeal ? (
              <p className="text-sm text-brand-dark">
                A minimum deal pays his minimum: <span className="font-semibold">{money(salaries[0])}</span> in Year 1,
                set by his years of service.
              </p>
            ) : (
              <>
                <label className={`${fieldLabel} mt-3`}>
                  Average per year
                  <div className="mt-0.5 flex items-center gap-2">
                    <button
                      type="button"
                      className={`${btn.ghost} px-3`}
                      aria-label="Lower by $100,000"
                      onClick={() => setAmount(Math.round(average) - STEP)}
                    >
                      <FiMinus />
                    </button>
                    <MoneyInput
                      className="text-base font-semibold"
                      value={salaries.length ? Math.round(average) : null}
                      onChange={setAmount}
                      ariaLabel="Average per year"
                    />
                    <button
                      type="button"
                      className={`${btn.ghost} px-3`}
                      aria-label="Raise by $100,000"
                      onClick={() => setAmount(Math.round(average) + STEP)}
                    >
                      <FiPlus />
                    </button>
                  </div>
                </label>
                {range && middle !== null ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className={btn.small} onClick={() => setAmount(range.low)}>
                      Bottom
                    </button>
                    <button
                      type="button"
                      className={btn.small}
                      onClick={() => {
                        layAverage(middle);
                        setEdited(false);
                        middledFor.current = optKey;
                      }}
                    >
                      Middle
                    </button>
                    <button type="button" className={btn.small} onClick={() => setAmount(range.high)}>
                      Top
                    </button>
                  </div>
                ) : null}
                {capNote ? <p className="mt-1 text-xs text-amber-700">{capNote}</p> : null}

                {years > 1 ? (
                  <div className="mt-3">
                    <p className={fieldLabel}>Shape</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {(["flat", "rising", "declining"] as const).map((sh) => (
                        <button
                          key={sh}
                          type="button"
                          onClick={() => onShape(sh)}
                          aria-pressed={shape === sh}
                          className={`rounded-lg border px-3 py-2 text-sm ${
                            shape === sh
                              ? "border-brand-cta bg-brand-cta/10 font-semibold text-brand-dark"
                              : "border-brand-border text-brand-dark hover:bg-brand-soft"
                          }`}
                        >
                          {sh === "flat"
                            ? "Flat"
                            : `${sh === "rising" ? "Rising" : "Declining"} ${shape === sh ? changePct : Math.min(5, Math.max(...legalPcts))}%`}
                        </button>
                      ))}
                      {legalPcts.length > 6 && shape !== "flat" ? (
                        <select
                          className="rounded-lg border border-brand-border bg-white px-2 text-sm text-brand-dark"
                          value={changePct}
                          onChange={(e) => onPct(Number(e.target.value))}
                          aria-label="Change per year"
                        >
                          {legalPcts.map((n) => (
                            <option key={n} value={n}>
                              {n}%
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                    {shape === "custom" ? (
                      <p className="mt-1 text-[11px] text-brand-muted">Custom: edited by year.</p>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}

            <div className="mt-3 overflow-hidden rounded-lg border border-brand-border">
              <table className="w-full text-sm">
                <thead className="bg-brand-soft text-left text-xs text-brand-muted">
                  <tr>
                    <th className="px-3 py-1.5 font-medium">Season</th>
                    <th className="px-3 py-1.5 font-medium">Salary</th>
                    {contractType === "partiallyGuaranteed" ? <th className="px-3 py-1.5 font-medium">Guaranteed</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {salaries.map((s, i) => (
                    <tr key={i} className="border-t border-brand-border">
                      <td className="whitespace-nowrap px-3 py-1.5 text-xs font-medium text-brand-dark">
                        {seasonLabel(screen.seasonStartYear + i)}
                        {i === salaries.length - 1 && (playerOption || teamOption) ? (
                          <span className="ml-1 text-brand-muted">({playerOption ? "PO" : "TO"})</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-1">
                        <MoneyInput
                          value={s}
                          disabled={minimumDeal}
                          onChange={(v) => onYearSalary(i, v)}
                          ariaLabel={`${seasonLabel(screen.seasonStartYear + i)} salary`}
                        />
                      </td>
                      {contractType === "partiallyGuaranteed" ? (
                        <td className="px-3 py-1">
                          <MoneyInput
                            placeholder="Guaranteed"
                            value={guaranteed[i] ? guaranteed[i] : null}
                            onChange={(v) => setGuaranteed((g) => salaries.map((_, j) => (j === i ? v : (g[j] ?? 0))))}
                            ariaLabel={`${seasonLabel(screen.seasonStartYear + i)} guaranteed`}
                          />
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-brand-border bg-brand-soft">
                    <td className="px-3 py-1.5 text-xs font-semibold text-brand-dark">Total</td>
                    <td className="px-3 py-1.5 text-sm font-semibold text-brand-dark" colSpan={2}>
                      {money(total)} <span className="font-normal text-brand-muted">· {money(average)} / yr</span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Step>

          {/* Step 4 */}
          <Step n={4} title="Check and send">
            {status ? (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  status.tone === "green"
                    ? "bg-emerald-50 text-emerald-800"
                    : status.tone === "red"
                      ? "bg-red-50 text-red-700"
                      : "bg-amber-50 text-amber-800"
                }`}
              >
                {status.text}
              </div>
            ) : null}
            {screen.fill.note ? <div className="mt-2"><Notice>{screen.fill.note}</Notice></div> : null}

            <ul className="mt-3 space-y-1.5">
              {(p?.checklist ?? screen.checklist).map((c) => (
                <li key={c.label} className="flex items-start gap-2 text-sm">
                  {c.ok ? (
                    <FiCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <FiX className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <span className="text-brand-dark">{c.label}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
              <Fact label={p?.capImpact?.prorated ? `${seasonLabel(p.capImpact.prorated.seasonStartYear)} cap hit (prorated)` : "Year 1 cap hit"}>
                {money(p?.capImpact?.prorated?.amount ?? salaries[0])}
              </Fact>
              <Fact label="Room under the tax after signing">
                {taxRoom === null ? "—" : taxRoom >= 0 ? money(taxRoom) : <span className="text-red-700">{money(-taxRoom)} over</span>}
              </Fact>
              <Fact label="Hard cap">
                {option?.hardCap
                  ? `${option.hardCap.apron === "first" ? "First" : "Second"} apron, ${shortMoney(option.hardCap.amount)}`
                  : screen.team.hardCap
                    ? `Already hard-capped at ${shortMoney(screen.team.hardCap.amount)}`
                    : "None from this source"}
              </Fact>
            </dl>

            {problems.length ? (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                <ul className="list-disc pl-4">
                  {problems.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <button type="button" className={`${btn.small} mt-2`} disabled={fixing} onClick={() => void doFix()}>
                  Fix to nearest legal amounts
                </button>
              </div>
            ) : null}

            {!signAndTrade && screen.kind === "freeAgency" ? (
              <div className="mt-3">
                <label className={fieldLabel}>
                  Either/or group (optional)
                  <select className={input} value={groupChoice} onChange={(e) => setGroupChoice(e.target.value)}>
                    <option value="none">Not in a group</option>
                    {screen.groups
                      .filter((g) => g.funding === funding)
                      .map((g) => (
                        <option key={g.id} value={g.id} disabled={g.full}>
                          Group {g.priority} · {g.mode === "priority" ? "Priority" : "First to accept"} ({g.size}/3)
                        </option>
                      ))}
                    <option value="new">Start a new group</option>
                  </select>
                </label>
                <p className="mt-1 text-xs text-brand-muted">
                  Up to 3 players on one funding source; only the largest Year 1 is held.
                </p>
                {groupChoice === "new" ? (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <select
                      className={input}
                      value={newGroupMode}
                      onChange={(e) => setNewGroupMode(e.target.value as "firstToAccept" | "priority")}
                    >
                      <option value="firstToAccept">First to accept</option>
                      <option value="priority">Priority</option>
                    </select>
                    {newGroupMode === "priority" ? (
                      <select
                        className={input}
                        value={timeoutDefault}
                        onChange={(e) => setTimeoutDefault(e.target.value as "confirm" | "pass")}
                      >
                        <option value="confirm">No answer in 12 h: confirm</option>
                        <option value="pass">No answer in 12 h: pass</option>
                      </select>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {limits?.finalAvailable ? (
              <label className="mt-3 flex items-center gap-2 text-sm text-brand-dark">
                <input type="checkbox" checked={isFinal} onChange={(e) => setIsFinal(e.target.checked)} />
                Sealed final offer (raise only)
              </label>
            ) : null}

            {p?.capImpact ? (
              <div className="mt-3">
                <CapImpactPanel impact={p.capImpact} />
              </div>
            ) : null}
          </Step>
        </div>
      ) : null}
    </Modal>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-brand-border p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-dark">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-cta text-xs text-white">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-brand-soft px-3 py-2">
      <dt className="text-xs text-brand-muted">{label}</dt>
      <dd className="font-semibold text-brand-dark">{children}</dd>
    </div>
  );
}

/** V6 (page 20): one card per funding source, greyed with the reason when it can't be used. */
function FundingCard({
  o,
  selected,
  minimumTrack,
  onPick,
}: {
  o: FundingOption;
  selected: boolean;
  minimumTrack: boolean;
  onPick: () => void;
}) {
  const maxYears = minimumTrack ? Math.min(2, o.maxYears) : o.maxYears;
  return (
    <button
      type="button"
      disabled={!o.available}
      onClick={onPick}
      aria-pressed={selected}
      className={`rounded-lg border p-3 text-left text-sm transition disabled:cursor-not-allowed ${
        selected
          ? "border-brand-cta bg-brand-cta/10"
          : o.available
            ? "border-brand-border hover:bg-brand-soft"
            : "border-brand-border bg-brand-soft/60 opacity-60"
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold text-brand-dark">{o.label}</span>
        {selected ? <FiCheck className="h-4 w-4 shrink-0 text-brand-cta" /> : null}
      </span>
      {o.available ? (
        <span className="mt-1 block space-y-0.5 text-xs text-brand-muted">
          <span className="block">
            Year 1:{" "}
            <span className="font-medium text-brand-dark">
              {o.year1Cap === null
                ? "—"
                : o.funding === "minimum"
                  ? money(o.year1Cap)
                  : `up to ${shortMoney(o.year1Cap)}`}
            </span>
            {o.funding === "capSpace" ? " of room" : o.funding === "disabledPlayerException" ? " left" : ""}
          </span>
          <span className="block">
            {o.minYears === maxYears ? `${maxYears} year${maxYears === 1 ? "" : "s"}` : `${o.minYears}–${maxYears} years`} ·{" "}
            {o.maxRaisePct ? `raises up to ${o.maxRaisePct}%` : "no raises"}
          </span>
          <span className="block">
            {o.hardCap ? `Hard cap: ${o.hardCap.apron} apron` : "No hard cap"}
          </span>
        </span>
      ) : (
        <span className="mt-1 block text-xs text-brand-muted">{o.why ?? "Not available."}</span>
      )}
    </button>
  );
}

/** V6 (page 20): his range for the chosen years, with a marker for the offer. */
function RangeBar({ low, high, value }: { low: number; high: number; value: number }) {
  const span = Math.max(high - low, high * 0.1, 1);
  const min = Math.max(0, low - span * 0.6);
  const max = high + span * 0.6;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
  const tone = value < low ? "bg-red-600" : value > high ? "bg-amber-500" : "bg-emerald-700";
  return (
    <div className="mb-1">
      <div className="flex justify-between text-xs text-brand-muted">
        <span>His range for these years</span>
        <span className="font-medium text-brand-dark">
          {money(low)} – {money(high)}
        </span>
      </div>
      <div className="relative mt-3 h-2 rounded-full bg-brand-soft" role="img" aria-label={`Your offer ${money(value)} against his range ${money(low)} to ${money(high)}`}>
        <div className="absolute h-2 rounded-full bg-emerald-200" style={{ left: `${pos(low)}%`, width: `${pos(high) - pos(low)}%` }} />
        <div className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-emerald-700/40" style={{ left: `${pos((low + high) / 2)}%` }} />
        <div
          className={`absolute -top-1.5 h-5 w-1.5 -translate-x-1/2 rounded-full ${tone}`}
          style={{ left: `${pos(value)}%` }}
        />
      </div>
      <div className="relative mt-1 h-4 text-[10px] text-brand-muted">
        <span className="absolute -translate-x-1/2" style={{ left: `${pos(low)}%` }}>Bottom</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${pos((low + high) / 2)}%` }}>Middle</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${pos(high)}%` }}>Top</span>
      </div>
    </div>
  );
}

function BreakdownCard({
  b,
  rank,
  age,
}: {
  b: { marketValue: number; basis: string | null; askUsesPreviousSeason?: boolean; agePct: number; temperaturePct: number; interestBumpPct: number; dropsApplied: number };
  rank: number | null;
  age: number;
}) {
  const pct = (n: number) => `${n > 0 ? "+" : ""}${n}%`;
  return (
    <div className="mt-3 space-y-1 text-xs">
      <div className="flex justify-between">
        <span className="text-brand-muted">Market value{b.basis ? ` (${b.basis})` : rank ? ` (rank ${rank})` : ""}</span>
        <span className="font-medium text-brand-dark">{money(b.marketValue)}</span>
      </div>
      {b.askUsesPreviousSeason ? (
        <p className="text-amber-700">Ask based on previous season</p>
      ) : null}
      {/* V6: age sets only the years he wants, so it no longer moves the price. */}
      {b.agePct ? (
        <div className="flex justify-between">
          <span className="text-brand-muted">Age {age}</span>
          <span className="font-medium text-brand-dark">{pct(b.agePct)}</span>
        </div>
      ) : null}
      {b.temperaturePct ? (
        <div className="flex justify-between">
          <span className="text-brand-muted">{b.temperaturePct > 0 ? "Hot" : "Cold"} market</span>
          <span className="font-medium text-brand-dark">{pct(b.temperaturePct)}</span>
        </div>
      ) : null}
      {b.interestBumpPct ? (
        <div className="flex justify-between">
          <span className="text-brand-muted">Interest</span>
          <span className="font-medium text-brand-dark">{pct(b.interestBumpPct)}</span>
        </div>
      ) : null}
      {b.dropsApplied ? (
        <div className="flex justify-between">
          <span className="text-brand-muted">Price drops</span>
          <span className="font-medium text-brand-dark">{b.dropsApplied}</span>
        </div>
      ) : null}
    </div>
  );
}
