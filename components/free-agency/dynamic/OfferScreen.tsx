"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FiCheck, FiX } from "react-icons/fi";
import {
  CONTRACT_TYPE_LABEL,
  useDfaFixMutation,
  useDfaOfferScreenQuery,
  useDfaPreviewMutation,
  useDfaSendMutation,
  useDfaSntProposeMutation,
  type DfaContractType,
  type DfaFunding,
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

const SHAPES: { key: Exclude<Shape, "custom">; label: string }[] = [
  { key: "flat", label: "Flat" },
  { key: "rising", label: "Rising" },
  { key: "declining", label: "Declining" },
];

const OFFERABLE: DfaContractType[] = [
  "standard",
  "supermax",
  "nonGuaranteed",
  "partiallyGuaranteed",
  "veteranMinimum",
  "twoWay",
];

/**
 * §20 offer screen: the player on the left (range, breakdown card, checklist,
 * limits), the offer on the right (funding, length, shape, Average per year
 * with each year below it, live check, collapsible Cap impact, Fix).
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
  const [preview, { data: checked }] = useDfaPreviewMutation();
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
    setPlayerOption(s.length > 1 && (base?.playerOption ?? f.playerOption));
    setTeamOption(base?.teamOption ?? false);
    setGuaranteed(s.map(() => 0));
    setGroupChoice(base?.groupId ? String(base.groupId) : "none");
    setIsFinal(false);
    setError(null);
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

  // V6 (screen fix 4): a mutation's data empties while the next check runs,
  // which made the live check and Cap impact vanish and the page jump on
  // every change. Keep the last answer on screen until the new one lands.
  useEffect(() => {
    if (checked) setLastCheck(checked);
  }, [checked]);
  const p: OfferPreview | undefined = checked ?? lastCheck;
  const legalPcts = p?.legalChangePcts ?? screen?.legalChangePcts ?? [0];
  const rules = p?.rules ?? screen?.rules;

  const refill = (avg: number, n = years, sh: Shape = shape, pct = changePct) => {
    const s = sh === "custom" ? fillByShape(avg, n, "flat", 0) : fillByShape(avg, n, sh, pct);
    setSalaries(s);
    setGuaranteed((g) => s.map((_, i) => g[i] ?? 0));
    if (sh === "custom") setShape("flat");
  };

  const onAverage = (v: number) => {
    if (v > 0) refill(v);
  };

  // §20: changing the years refills to what he'd need at that length,
  // keeping the shape, capped by his max and the funding source.
  const [capNote, setCapNote] = useState<string | null>(null);
  const minimumDeal = funding === "minimum" || contractType === "veteranMinimum";
  const onYears = (n: number) => {
    setYears(n);
    // V6: no options or shape on a 1-year deal.
    if (n === 1) {
      setPlayerOption(false);
      setTeamOption(false);
    }
    // A minimum deal pays the scale for his years of service, year by year:
    // ask the server for those amounts rather than spreading an average.
    if (minimumDeal && screen) {
      const first = Array.from({ length: n }, () => screen.player.minSalary);
      setSalaries(first);
      setGuaranteed(first.map(() => 0));
      if (offer) {
        fix({ leagueId, teamId, offer: { ...offer, salaries: first } })
          .unwrap()
          .then((r) => setSalaries(r.salaries))
          .catch(() => undefined);
      }
      return;
    }
    const needed = screen?.player.minimumTrack ? undefined : screen?.neededByYears?.find((x) => x.years === n)?.average;
    if (!needed) {
      refill(averageOf(salaries), n);
      return;
    }
    const sh = shape === "custom" ? "flat" : shape;
    const pct = sh === "flat" ? 0 : changePct;
    let next = fillByShape(needed, n, sh, pct);
    if (rules && next[0] > rules.year1Cap) {
      next = fromYear1(rules.year1Cap, n, sh, pct);
      setCapNote(`Capped by ${rules.year1CapReason}: the screen couldn’t reach what he’d need at ${n} year${n === 1 ? "" : "s"}.`);
    } else {
      setCapNote(null);
    }
    setSalaries(next);
    setGuaranteed((g) => next.map((_, i) => g[i] ?? 0));
    if (shape === "custom") setShape("flat");
  };

  const onShape = (sh: Exclude<Shape, "custom">) => {
    setShape(sh);
    const pct = sh === "flat" ? 0 : changePct || Math.min(5, Math.max(...legalPcts));
    setChangePct(pct);
    refill(averageOf(salaries), years, sh, pct);
  };

  const onPct = (pct: number) => {
    setChangePct(pct);
    refill(averageOf(salaries), years, shape === "custom" ? "rising" : shape, pct);
    if (shape === "custom") setShape("rising");
  };

  const onYearSalary = (i: number, v: number) => {
    const next = salaries.map((s, j) => (j === i ? v : s));
    setSalaries(next);
    setShape("custom");
  };

  const useMaximum = () => {
    if (!rules) return;
    const s = fromYear1(rules.year1Cap, years, shape, changePct);
    setSalaries(s);
  };

  const topOfRange = () => {
    if (!p?.topOfRange) return;
    refill(p.topOfRange);
  };

  const doFix = async () => {
    if (!offer) return;
    try {
      const r = await fix({ leagueId, teamId, offer }).unwrap();
      setSalaries(r.salaries);
      setShape("custom");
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
              <button
                type="button"
                className={btn.primary}
                disabled={sending || proposing || blocked || problems.length > 0 || screen.paused}
                onClick={() => void doSend()}
              >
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
        <div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* Left: the player */}
          <div className="space-y-4">
            <div className="rounded-xl border border-brand-border p-4">
              <p className="text-sm font-semibold text-brand-dark">{screen.player.name}</p>
              <p className="text-xs text-brand-muted">
                Rank {screen.player.rank ?? "unranked"} · Age {screen.player.age} · {screen.player.yearsOfService} yrs of
                service
                {screen.player.isRestricted ? " · RFA" : ""}
                {screen.player.minimumTrack ? " · minimum track" : ""}
              </p>
              <div className="mt-3 rounded-lg bg-brand-soft p-3">
                {screen.player.minimumTrack ? (
                  <>
                    {/* V6: only his minimum and 1–2 years; no range, no years by age. */}
                    <p className="text-xs text-brand-muted">His minimum</p>
                    <p className="text-lg font-bold text-brand-dark">{money(screen.player.minSalary)} / yr</p>
                    <p className="mt-1 text-xs text-brand-dark">1–2 years</p>
                  </>
                ) : screen.player.ask !== null ? (
                  <>
                    <p className="text-xs text-brand-muted">His ask</p>
                    <p className="text-lg font-bold text-brand-dark">{money(screen.player.ask)} / yr</p>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-brand-muted">Asking range</p>
                    <p className="text-lg font-bold text-brand-dark">
                      {money(screen.player.range?.low)} – {money(screen.player.range?.high)}
                    </p>
                    {p?.rangeAtLength && years !== screen.player.yearsWanted ? (
                      <p className="text-xs text-brand-muted">
                        For {years} year{years === 1 ? "" : "s"}: {money(p.rangeAtLength.low)} – {money(p.rangeAtLength.high)}
                      </p>
                    ) : null}
                  </>
                )}
                {screen.player.minimumTrack ? null : (
                  <p className="mt-1 text-xs text-brand-dark">
                    Wants: {screen.player.yearsWanted} year{screen.player.yearsWanted === 1 ? "" : "s"}
                    {screen.player.wantsOption ? ", player option" : ""}
                  </p>
                )}
              </div>
              {screen.player.minimumTrack ? null : (
                <BreakdownCard b={screen.player.breakdown} rank={screen.player.rank} age={screen.player.age} />
              )}
            </div>

            <div className="rounded-xl border border-brand-border p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">Before you send</p>
              <ul className="space-y-1.5">
                {(p?.checklist ?? screen.checklist).map((c) => (
                  <li key={c.label} className="flex items-start gap-2 text-sm">
                    {c.ok ? (
                      <FiCheck className="mt-0.5 h-4 w-4 text-emerald-600" />
                    ) : (
                      <FiX className="mt-0.5 h-4 w-4 text-amber-600" />
                    )}
                    <span className="text-brand-dark">{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>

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

            {limits?.barred ? <Notice tone="red">He won’t negotiate with your team again this free agency.</Notice> : null}
            {limits?.burnedBridge ? (
              <Notice>You withdrew from him once: he values your next offer a little less.</Notice>
            ) : null}
            {limits?.locked ? (
              <Notice>
                He’s nearing a decision. Offers are locked
                {limits.finalAvailable ? "; you can send one sealed final offer (raise only)." : "."}
              </Notice>
            ) : null}
            {screen.paused ? <Notice tone="blue">Free agency is paused by the commissioner.</Notice> : null}
          </div>

          {/* Right: the offer */}
          <div className="space-y-4">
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

            <div className="grid gap-3 sm:grid-cols-2">
              <label className={fieldLabel}>
                Funding
                <select className={input} value={funding} onChange={(e) => setFunding(e.target.value as DfaFunding)}>
                  {screen.fundingOptions.map((o) => (
                    <option key={o.funding} value={o.funding} disabled={!o.available}>
                      {o.label}
                      {o.year1Cap !== null && o.available
                        ? o.funding === "capSpace"
                          ? ` (${shortMoney(o.year1Cap)} room)`
                          : o.funding === "disabledPlayerException"
                            ? ` (${shortMoney(o.year1Cap)} left)`
                            : ` (${shortMoney(o.year1Cap)})`
                        : ""}
                      {!o.available && o.why ? ` — ${o.why}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className={fieldLabel}>
                Contract type
                <select
                  className={input}
                  value={contractType}
                  onChange={(e) => setContractType(e.target.value as DfaContractType)}
                >
                  {OFFERABLE.map((t) => (
                    <option key={t} value={t}>
                      {CONTRACT_TYPE_LABEL[t]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm text-brand-dark">
              <input
                type="checkbox"
                checked={signAndTrade}
                disabled={!screen.fundingOptions.some((o) => o.funding === "signAndTrade")}
                onChange={(e) => setFunding(e.target.checked ? "signAndTrade" : screen.fill.funding)}
              />
              Sign-and-trade
              <span className="text-xs text-brand-muted">(his team signs him and trades him to you)</span>
            </label>

            {signAndTrade ? (
              <div className="rounded-lg border border-brand-border p-3">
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

            <div className="grid gap-3 sm:grid-cols-3">
              <label className={fieldLabel}>
                Years
                <select className={input} value={years} onChange={(e) => onYears(Number(e.target.value))}>
                  {Array.from(
                    {
                      length:
                        (screen.player.minimumTrack ? Math.min(2, rules?.maxYears ?? 2) : (rules?.maxYears ?? 5)) -
                        (rules?.minYears ?? 1) +
                        1,
                    },
                    (_, i) => (rules?.minYears ?? 1) + i,
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n} year{n === 1 ? "" : "s"}
                      {n === screen.player.yearsWanted && !screen.player.minimumTrack ? " (wanted)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {years > 1 ? (
              <div className={`${fieldLabel} sm:col-span-2`}>
                Shape
                <div className="mt-0.5 flex gap-1">
                  {SHAPES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => onShape(s.key)}
                      className={`flex-1 rounded-lg border px-2 py-2 text-sm ${
                        shape === s.key
                          ? "border-brand-cta bg-brand-cta/10 font-semibold text-brand-dark"
                          : "border-brand-border text-brand-dark"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                  <select
                    className="rounded-lg border border-brand-border bg-white px-2 text-sm text-brand-dark disabled:bg-brand-soft disabled:text-brand-muted"
                    value={changePct}
                    disabled={shape === "flat"}
                    onChange={(e) => onPct(Number(e.target.value))}
                    aria-label="Change per year"
                  >
                    {legalPcts.map((n) => (
                      <option key={n} value={n}>
                        {n}%
                      </option>
                    ))}
                  </select>
                </div>
                {shape === "custom" ? <p className="mt-1 text-[11px] font-normal text-brand-muted">Custom: edited by year.</p> : null}
              </div>
              ) : null}
            </div>

            <div className="rounded-xl border border-brand-border p-3">
              <label className={fieldLabel}>
                Average per year
                <MoneyInput
                  className="text-base font-semibold"
                  value={salaries.length ? Math.round(averageOf(salaries)) : null}
                  onChange={onAverage}
                  ariaLabel="Average per year"
                />
              </label>
              {minimumDeal ? null : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={btn.small} onClick={useMaximum}>
                  Use maximum
                </button>
                {p?.topOfRange && !screen.player.minimumTrack ? (
                  <button type="button" className={btn.small} onClick={topOfRange}>
                    Top of range
                  </button>
                ) : null}
              </div>
              )}
              <div className="mt-3 space-y-1.5">
                {salaries.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 text-xs font-medium text-brand-dark">{seasonLabel(screen.seasonStartYear + i)}</span>
                    <MoneyInput
                      value={s}
                      onChange={(v) => onYearSalary(i, v)}
                      ariaLabel={`${seasonLabel(screen.seasonStartYear + i)} salary`}
                    />
                    {contractType === "partiallyGuaranteed" ? (
                      <MoneyInput
                        className="w-36"
                        placeholder="Guaranteed"
                        value={guaranteed[i] ? guaranteed[i] : null}
                        onChange={(v) => setGuaranteed((g) => salaries.map((_, j) => (j === i ? v : (g[j] ?? 0))))}
                        ariaLabel={`${seasonLabel(screen.seasonStartYear + i)} guaranteed`}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
              <p className="mt-2 text-sm text-brand-dark">
                Total <span className="font-semibold">{money(total)}</span> · average {money(average)} / yr
              </p>
              {p?.capImpact?.prorated && p.capImpact.prorated.amount !== salaries[0] ? (
                <p className="mt-0.5 text-sm text-brand-dark">
                  Prorated {seasonLabel(p.capImpact.prorated.seasonStartYear)} cap hit:{" "}
                  <span className="font-semibold">{money(p.capImpact.prorated.amount)}</span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-brand-dark">
              {years > 1 ? (
              <>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={playerOption}
                  onChange={(e) => {
                    setPlayerOption(e.target.checked);
                    if (e.target.checked) setTeamOption(false);
                  }}
                />
                Player option (final year)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={teamOption}
                  onChange={(e) => {
                    setTeamOption(e.target.checked);
                    if (e.target.checked) setPlayerOption(false);
                  }}
                />
                Team option (final year)
              </label>
              </>
              ) : null}
              {limits?.finalAvailable ? (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isFinal} onChange={(e) => setIsFinal(e.target.checked)} />
                  Sealed final offer (raise only)
                </label>
              ) : null}
            </div>

            {!signAndTrade && screen.kind === "freeAgency" ? (
              <div className="rounded-xl border border-brand-border p-3 text-sm">
                <label className={fieldLabel}>
                  Either/or group (up to 3 players on one funding source; only the largest Year 1 is held)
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

            {/* Live check */}
            {p ? (
              <div className={`rounded-lg px-3 py-2 text-sm ${p.liveCheck.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                {p.liveCheck.text}
              </div>
            ) : screen.fill.liveCheck ? (
              <div className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{screen.fill.liveCheck.text}</div>
            ) : null}
            {screen.fill.note ? <Notice>{screen.fill.note}</Notice> : null}
            {capNote ? <Notice>{capNote}</Notice> : null}

            {problems.length ? (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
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

            {/* Cap impact, collapsible (§20) */}
            {p?.capImpact ? <CapImpactPanel impact={p.capImpact} /> : null}
          </div>
        </div>
      ) : null}
    </Modal>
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
