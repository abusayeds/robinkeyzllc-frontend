"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useDfaExtensionPreviewMutation,
  useDfaExtensionScreenQuery,
  useDfaExtensionSendMutation,
  type ExtensionInput,
  type ExtensionPreview,
  type Shape,
} from "@/lib/store/api/endpoints/dfaApi";
import CapImpactPanel from "./CapImpactPanel";
import {
  ErrorBanner,
  Modal,
  MoneyInput,
  Notice,
  PreviousOffersPanel,
  averageOf,
  btn,
  errorText,
  fieldLabel,
  fillByShape,
  fromYear1,
  input,
  money,
  seasonLabel,
  totalOf,
} from "./shared";

/**
 * §8 / §19 extensions in a Dynamic Free Agency league: the player agent sees
 * the offer. The screen fills in his exact ask (no market temperature), or the
 * most the team can offer when his ask is above the limit. Accepted
 * extensions sign at once; 3 offers per team per player per season; no
 * counters; no trades for 6 months after extending.
 */
export default function DynamicExtensionModal({
  leagueId,
  teamId,
  leaguePlayerId,
  playerName,
  onClose,
  onDone,
}: {
  leagueId: number;
  teamId: number;
  leaguePlayerId: number | null;
  playerName: string;
  onClose: () => void;
  onDone: (message: string, ok?: boolean) => void;
}) {
  const open = leaguePlayerId !== null;
  const { data, error: loadError, isFetching } = useDfaExtensionScreenQuery(
    { leagueId, teamId, leaguePlayerId: leaguePlayerId ?? 0 },
    { skip: !open, refetchOnMountOrArgChange: true },
  );
  const [preview, { data: checked }] = useDfaExtensionPreviewMutation();
  const [send, { isLoading: sending }] = useDfaExtensionSendMutation();
  const [salaries, setSalaries] = useState<number[]>([]);
  const [shape, setShape] = useState<Shape>("flat");
  const [pct, setPct] = useState(0);
  const [playerOption, setPlayerOption] = useState(false);
  const [teamOption, setTeamOption] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capNote, setCapNote] = useState<string | null>(null);
  // V6 (screen fix 4): keep the last check on screen while the next one
  // runs, so the live check and Cap impact don't vanish and jump the page.
  const [lastCheck, setLastCheck] = useState<ExtensionPreview | undefined>(undefined);
  useEffect(() => {
    if (checked) setLastCheck(checked);
  }, [checked]);
  useEffect(() => {
    if (!open) setLastCheck(undefined);
  }, [open]);
  const shown = checked ?? lastCheck;

  useEffect(() => {
    if (!data || !data.eligible) return;
    setSalaries(data.fill.salaries);
    setShape(data.fill.shape);
    setPct(data.fill.changePct);
    setPlayerOption(data.fill.salaries.length > 1 && data.fill.playerOption);
    setTeamOption(false);
  }, [data]);

  const offer: ExtensionInput | null = useMemo(
    () => (salaries.length ? { salaries, playerOption, teamOption } : null),
    [salaries, playerOption, teamOption],
  );

  useEffect(() => {
    if (!offer || !leaguePlayerId) return;
    const t = setTimeout(() => {
      preview({ leagueId, teamId, leaguePlayerId, offer }).catch(() => undefined);
    }, 250);
    return () => clearTimeout(t);
  }, [offer, preview, leagueId, teamId, leaguePlayerId]);

  const refill = (avg: number, years = salaries.length, sh = shape, p = pct) =>
    setSalaries(fillByShape(avg, years, sh === "custom" ? "flat" : sh, sh === "flat" ? 0 : p));

  // §20: changing the years refills to his ask at that length, keeping the
  // shape, capped by his Year 1 limit.
  const onYears = (n: number) => {
    if (!data || !data.eligible) return;
    // V6: no options or shape on a 1-year deal.
    if (n === 1) {
      setPlayerOption(false);
      setTeamOption(false);
    }
    const needed = data.neededByYears?.find((x) => x.years === n)?.average ?? averageOf(salaries);
    const sh = shape === "custom" ? "flat" : shape;
    const p = sh === "flat" ? 0 : pct;
    let next = fillByShape(needed, n, sh, p);
    if (next[0] > data.limit) {
      next = fromYear1(data.limit, n, sh === "flat" ? "rising" : sh, sh === "flat" ? 8 : p);
      if (sh === "flat") {
        setShape("rising");
        setPct(8);
      }
      setCapNote(`Capped by his Year 1 limit (${money(data.limit)}): this is the most you can offer at ${n} year${n === 1 ? "" : "s"}.`);
    } else {
      setCapNote(null);
      if (shape === "custom") setShape("flat");
    }
    setSalaries(next);
  };

  // Use maximum: Year 1 at his extension limit (§20).
  const useMaximum = () => {
    if (!data || !data.eligible) return;
    setSalaries(fromYear1(data.limit, salaries.length, shape === "custom" ? "flat" : shape, shape === "flat" ? 0 : pct));
  };

  const submit = async () => {
    if (!offer || !leaguePlayerId) return;
    setError(null);
    try {
      const r = await send({ leagueId, teamId, leaguePlayerId, offer }).unwrap();
      // V6: extensions are answered the moment they're sent.
      onDone(
        r.status === "signed"
          ? `${playerName} agreed to the extension.`
          : r.status === "declined"
            ? `${playerName}: ${r.message ?? "Not enough. He'd rather wait."}`
            : `Extension offer sent to ${playerName}'s agent.`,
        r.status !== "declined",
      );
      onClose();
    } catch (e) {
      setError(errorText(e, "The extension offer could not be sent."));
    }
  };

  const problems = shown?.problems ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Extension: ${playerName}`}
      subtitle={data && data.eligible ? data.note : undefined}
      footer={
        data && data.eligible ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-brand-muted">{data.offersLeft} of 3 offers left this season</span>
            <button
              type="button"
              className={btn.primary}
              disabled={sending || problems.length > 0 || data.offersLeft <= 0}
              onClick={() => void submit()}
            >
              Send extension offer
            </button>
          </div>
        ) : null
      }
    >
      {isFetching && !data ? <p className="text-sm text-brand-muted">Loading…</p> : null}
      <ErrorBanner message={error ?? (loadError ? errorText(loadError, "He can’t be extended right now.") : null)} />
      {data && !data.eligible ? <Notice>{data.reason}</Notice> : null}
      {data && data.eligible ? (
        <div className="space-y-3 text-sm">
          <div className="rounded-lg bg-brand-soft p-3">
            <p className="text-xs text-brand-muted">His ask</p>
            <p className="text-lg font-bold text-brand-dark">{money(data.ask)} / yr</p>
            <p className="text-xs text-brand-dark">
              Wants {data.yearsWanted} year{data.yearsWanted === 1 ? "" : "s"}
              {data.wantsOption ? ", player option" : ""} · Rank {data.rank ?? "unranked"}
            </p>
            {data.askUsesPreviousSeason ? (
              <p className="mt-1 text-xs text-amber-700">Ask based on previous season</p>
            ) : null}
            <p className="mt-1 text-xs text-brand-muted">
              Year 1 limit {money(data.limit)} ({data.limitRule})
            </p>
          </div>
          {data.fill.note ? <Notice>{data.fill.note}</Notice> : null}

          <div className="grid grid-cols-3 gap-2">
            <label className={fieldLabel}>
              Years
              <select
                className={input}
                value={salaries.length}
                onChange={(e) => onYears(Number(e.target.value))}
              >
                {Array.from({ length: data.rules.maxYears - data.rules.minYears + 1 }, (_, i) => data.rules.minYears + i).map((n) => (
                  <option key={n} value={n}>
                    {n} year{n === 1 ? "" : "s"}
                    {n === data.yearsWanted ? " (wanted)" : ""}
                  </option>
                ))}
              </select>
            </label>
            {salaries.length > 1 ? (
            <label className={fieldLabel}>
              Shape
              <select
                className={input}
                value={shape}
                onChange={(e) => {
                  const sh = e.target.value as Shape;
                  if (sh === "custom") return;
                  setShape(sh);
                  refill(averageOf(salaries), salaries.length, sh);
                }}
              >
                {shape === "custom" ? (
                  <option value="custom" disabled>
                    Custom
                  </option>
                ) : null}
                <option value="flat">Flat</option>
                <option value="rising">Rising</option>
                <option value="declining">Declining</option>
              </select>
            </label>
            ) : null}
            {salaries.length > 1 ? (
            <label className={fieldLabel}>
              Change / yr
              <select
                className={input}
                value={pct}
                disabled={shape === "flat"}
                onChange={(e) => {
                  setPct(Number(e.target.value));
                  refill(averageOf(salaries), salaries.length, shape, Number(e.target.value));
                }}
              >
                {data.legalChangePcts.map((n) => (
                  <option key={n} value={n}>
                    {n}%
                  </option>
                ))}
              </select>
            </label>
            ) : null}
          </div>

          <label className={fieldLabel}>
            Average per year
            <MoneyInput
              className="font-semibold"
              value={salaries.length ? Math.round(averageOf(salaries)) : null}
              onChange={(v) => {
                if (v > 0) refill(v);
              }}
              ariaLabel="Average per year"
            />
          </label>
          <div>
            <button type="button" className={btn.small} onClick={useMaximum}>
              Use maximum
            </button>
          </div>
          {capNote ? <Notice>{capNote}</Notice> : null}
          <div className="space-y-1">
            {salaries.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-brand-dark">{seasonLabel(data.startSeason + i)}</span>
                <MoneyInput
                  value={s}
                  onChange={(v) => {
                    setSalaries((cur) => cur.map((x, j) => (j === i ? v : x)));
                    setShape("custom");
                  }}
                  ariaLabel={`${seasonLabel(data.startSeason + i)} salary`}
                />
              </div>
            ))}
          </div>
          <p>
            Total <span className="font-semibold">{money(totalOf(salaries))}</span>
          </p>
          {salaries.length > 1 ? (
          <div className="flex gap-4 text-brand-dark">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={playerOption}
                onChange={(e) => {
                  setPlayerOption(e.target.checked);
                  if (e.target.checked) setTeamOption(false);
                }}
              />
              Player option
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
              Team option
            </label>
          </div>
          ) : null}
          {shown?.liveCheck ? (
            <div className={`rounded-lg px-3 py-2 ${shown.liveCheck.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              {shown.liveCheck.text}
            </div>
          ) : null}
          {problems.length ? (
            <ul className="list-disc rounded-lg bg-red-50 py-2 pl-7 pr-3 text-red-700">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
              {shown?.fixed ? (
                <li className="list-none pt-1">
                  <button
                    type="button"
                    className={btn.small}
                    onClick={() => {
                      if (!shown.fixed) return;
                      setSalaries(shown.fixed);
                      setShape("custom");
                    }}
                  >
                    Fix to nearest legal amounts
                  </button>
                </li>
              ) : null}
            </ul>
          ) : null}
          {shown?.capImpact ? <CapImpactPanel impact={shown.capImpact} /> : null}
          {data.lastOffer?.message ? <p className="text-xs text-brand-muted">Last reply: “{data.lastOffer.message}”</p> : null}
          <PreviousOffersPanel offers={data.previousOffers} />
        </div>
      ) : null}
    </Modal>
  );
}
