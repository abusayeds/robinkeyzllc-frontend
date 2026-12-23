"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LuInfo } from "react-icons/lu";
import { useAppSelector } from "@/lib/store/hooks";
import { useCapYearsQuery } from "@/lib/store/api/endpoints/capYearApi";
import {
  useLeagueCapQuery,
  type LeagueAverageSalary,
} from "@/lib/store/api/endpoints/salaryApi";
import { canManageLeague } from "@/lib/store/features/activeLeagueSlice";
import { useSavedFlash } from "@/lib/useSavedFlash";
import NumberField from "@/components/ui/NumberField";
import SaveBar from "@/components/ui/SaveBar";
import Toggle from "@/components/ui/Toggle";
import MinimumScaleCard from "./MinimumScaleCard";
import {
  CAP_MULTIPLIERS,
  HARD_CAP_LABEL,
  getApiErrorMessage,
  useLeagueSettingsQuery,
  useResetSalaryCapMutation,
  useUpdateLeagueSettingsMutation,
  type CapThresholds,
  type HardCapThreshold,
  type LeagueSettingsPatch,
} from "@/lib/store/api";

const THRESHOLD_OPTIONS: HardCapThreshold[] = [
  "luxuryTax",
  "firstApron",
  "secondApron",
  "none",
];

// Shown beside each row. The amounts themselves come from the API, so the
// percentages here are labels only.
const THRESHOLD_ROWS: { key: keyof CapThresholds; label: string }[] = [
  { key: "salaryFloor", label: "Salary Floor (90%)" },
  { key: "luxuryTax", label: "Luxury Tax Threshold (121.5%)" },
  { key: "firstApron", label: "First Apron (126.71%)" },
  { key: "secondApron", label: "Second Apron (134.39%)" },
  { key: "maxPlayerSalary", label: "Maximum Player Salary (35%)" },
];

const THRESHOLD_PERCENT: Partial<Record<HardCapThreshold, string>> = {
  luxuryTax: "121.5",
  firstApron: "126.71",
  secondApron: "134.39",
};

type Draft = {
  salaryCap: number;
  hardCapEnabled: boolean;
  hardCapThreshold: HardCapThreshold;
};

function usd(n: number) {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** Asks before the league's cap goes back to the Super Admin's figure. */
function ResetCapDialog({
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-dark/50 p-4"
      onMouseDown={busy ? undefined : onCancel}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="border-b border-brand-border px-5 py-3.5">
          <h2 className="text-sm font-semibold text-brand-dark">
            Reset to default?
          </h2>
        </div>
        <div className="space-y-3 px-5 py-4 text-sm text-brand-dark">
          <p>
            The league&apos;s salary cap goes back to the default the Super
            Admin sets for this season, and every threshold recalculates from
            it. The reset is recorded in the league activity log.
          </p>
          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600"
            >
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-brand-border px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-brand-border px-3 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-soft disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-brand-cta px-3 py-2 text-xs font-semibold text-white hover:bg-brand-cta-dark disabled:opacity-50"
          >
            {busy ? "Resetting…" : "Reset to default"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SettingsCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-brand-border bg-white shadow-card">
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">{title}</h2>
      </div>
      <div className="divide-y divide-brand-border">{children}</div>
    </section>
  );
}

function seasonLabel(start: number) {
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

const AVERAGE_STATUS: Record<
  LeagueAverageSalary["status"],
  { label: string; tone: string; note: string }
> = {
  locked: {
    label: "Locked",
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    note: "Fixed for this season. It is recalculated at the next rollover.",
  },
  provisional: {
    label: "Provisional",
    tone: "bg-amber-50 text-amber-700 ring-amber-200",
    note: "Worked out from the league's current salaries. It locks when the league's contracts are imported or the season rolls over.",
  },
  projected: {
    label: "Projected",
    tone: "bg-sky-50 text-sky-700 ring-sky-200",
    note: "Grown at 104.5% a season from the last locked figure until this season is rolled over.",
  },
};

/**
 * V5 — the league's own Average Player Salary, read-only.
 *
 * Nobody types this number in. It comes from the league's own books, so the
 * card shows the working (total, divisor, growth) for a commissioner to check
 * by hand.
 */
export function AverageSalaryCard({ data }: { data: LeagueAverageSalary }) {
  const status = AVERAGE_STATUS[data.status];
  const grew = data.method === "rollover" || data.status === "projected";
  return (
    <SettingsCard title="Average Player Salary">
      <div className="px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-muted">
              Estimated average · {seasonLabel(data.seasonStartYear)}
            </p>
            <p className="mt-1 text-2xl font-bold text-brand-dark">
              {usd(data.estimatedAverage)}
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${status.tone}`}
          >
            {status.label}
          </span>
        </div>
        <p className="mt-1 text-xs text-brand-muted">
          Calculated automatically from this league&apos;s salaries. It cannot
          be edited.
        </p>

        <dl className="mt-4 divide-y divide-brand-border rounded-lg border border-brand-border text-sm">
          {data.totalSalaries !== null ? (
            <div className="flex items-center justify-between gap-4 px-4 py-2">
              <dt className="text-brand-muted">
                {data.fromNbaSalaries
                  ? "NBA starting salaries (league reference)"
                  : `Total league salaries${
                      data.sourceSeasonStartYear !== null
                        ? ` · ${seasonLabel(data.sourceSeasonStartYear)}`
                        : ""
                    }`}
              </dt>
              <dd className="font-semibold text-brand-dark">
                {usd(data.totalSalaries)}
              </dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 px-4 py-2">
            <dt className="text-brand-muted">
              Divisor ({data.teamCount} teams × 13.2)
            </dt>
            <dd className="font-semibold text-brand-dark">
              {data.divisor.toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2">
            <dt className="text-brand-muted">Average player salary</dt>
            <dd className="font-semibold text-brand-dark">
              {usd(data.average)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2">
            <dt className="text-brand-muted">
              {grew
                ? "Estimated average (× 104.5%)"
                : "Estimated average (first season, no growth)"}
            </dt>
            <dd className="font-semibold text-brand-dark">
              {usd(data.estimatedAverage)}
            </dd>
          </div>
        </dl>

        <p className="mt-3 flex items-start gap-1.5 text-xs text-brand-muted">
          <LuInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {status.note} Counts active contracts and dead money; two-way
            contracts and cap holds are left out. Rounded to the nearest
            $1,000.
          </span>
        </p>
      </div>
    </SettingsCard>
  );
}

export default function SalaryCapSettingsPage() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;
  const canEdit = canManageLeague(activeLeague);

  // The Super Admin's figure for the newest season on the platform. Used
  // only to seed a league that has entered nothing of its own.
  const { data: capYears = [] } = useCapYearsQuery();
  const { data: leagueCap } = useLeagueCapQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId },
  );
  const defaultCap = useMemo(
    () =>
      [...capYears].sort(
        (a, b) => b.seasonStartYear - a.seasonStartYear,
      )[0]?.salaryCap ?? null,
    [capYears],
  );

  const {
    data: settings,
    isLoading,
    isError,
    error: loadError,
  } = useLeagueSettingsQuery(leagueId as number, { skip: !leagueId });

  const [updateSettings, { isLoading: saving }] =
    useUpdateLeagueSettingsMutation();
  const [resetCap, { isLoading: resetting }] = useResetSalaryCapMutation();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const [form, setForm] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { saved: done, flash, clear: clearDone } = useSavedFlash();

  // Re-sync only when the server copy actually moved on, so a refetch cannot
  // throw away edits in progress.
  const syncedAt = useRef<string | null>(null);
  useEffect(() => {
    if (!settings || syncedAt.current === settings.updatedAt) return;
    syncedAt.current = settings.updatedAt;
    setForm({
      // A league that has not entered a cap starts from the Super Admin's
      // figure for this season rather than from zero, which is what the
      // page used to show and what nobody could work from.
      salaryCap: settings.salaryCap || (defaultCap ?? 0),
      hardCapEnabled: settings.hardCapEnabled,
      hardCapThreshold: settings.hardCapThreshold,
    });
    setError(null);
  }, [settings, defaultCap]);

  const saved: Draft | null = useMemo(
    () =>
      settings
        ? {
            salaryCap: settings.salaryCap,
            hardCapEnabled: settings.hardCapEnabled,
            hardCapThreshold: settings.hardCapThreshold,
          }
        : null,
    [settings],
  );

  const dirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(saved),
    [form, saved],
  );

  // The server works these out from salaryCap, but they have to follow the
  // field while it is being typed, before anything is saved. Computed from the
  // multipliers rather than scaled from the saved figures, because a new
  // league's saved cap is 0 and nothing can be scaled from that.
  const thresholds = useMemo(() => {
    if (!form) return null;
    // The saved cap shows the figures the app actually uses (trades, the
    // Contracts page, the owners' League Settings page): a season's own
    // published figures where the Super Admin entered them.
    if (settings && form.salaryCap === settings.salaryCap) {
      return settings.thresholds;
    }
    return Object.fromEntries(
      Object.entries(CAP_MULTIPLIERS).map(([key, multiplier]) => [
        key,
        form.salaryCap * multiplier,
      ]),
    ) as CapThresholds;
  }, [form, settings]);

  if (!leagueId) {
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
        <p className="text-sm font-semibold text-brand-dark">
          No league selected
        </p>
        <p className="mt-1 text-xs text-brand-muted">
          Open a league from Avora Home to configure its salary cap.
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <p className="py-20 text-center text-sm font-medium text-red-600">
        {getApiErrorMessage(loadError, "Could not load the salary cap.")}
      </p>
    );
  }

  if (isLoading || !form || !saved || !thresholds) {
    return (
      <p className="py-20 text-center text-sm text-brand-muted">
        Loading salary cap…
      </p>
    );
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const capInput = () => {
    const className =
      "w-full rounded-lg border border-brand-cta bg-white px-3 py-2 text-sm font-semibold text-brand-dark outline-none focus:ring-2 focus:ring-brand-cta/30 disabled:border-brand-border disabled:bg-brand-soft/50";

    if (!canEdit) {
      return (
        <p className={`mt-2 ${className} bg-brand-soft/50`}>
          {usd(form.salaryCap)}
        </p>
      );
    }

    return (
      <div className="mt-2 flex items-center gap-2">
        <div className="flex-1">
          <NumberField
            value={form.salaryCap}
            onChange={(v) => set("salaryCap", v)}
            formatter={usd}
            className={className}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setResetError(null);
            setConfirmReset(true);
          }}
          className="shrink-0 rounded-lg border border-brand-border bg-white px-3 py-2 text-xs font-semibold text-brand-dark transition hover:bg-brand-soft"
        >
          Reset to default
        </button>
      </div>
    );
  };

  async function reset() {
    setResetError(null);
    clearDone();
    try {
      await resetCap({ leagueId: leagueId as number }).unwrap();
      setConfirmReset(false);
      flash();
    } catch (err) {
      setResetError(
        getApiErrorMessage(err, "Could not reset the salary cap."),
      );
    }
  }

  async function save() {
    if (!form || !saved) return;
    setError(null);
    clearDone();

    const patch: LeagueSettingsPatch = {};
    if (form.salaryCap !== saved.salaryCap) patch.salaryCap = form.salaryCap;
    if (form.hardCapEnabled !== saved.hardCapEnabled) {
      patch.hardCapEnabled = form.hardCapEnabled;
    }
    if (form.hardCapThreshold !== saved.hardCapThreshold) {
      patch.hardCapThreshold = form.hardCapThreshold;
    }

    if (!Object.keys(patch).length) return;

    try {
      await updateSettings({ leagueId: leagueId as number, patch }).unwrap();
      flash();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not save the salary cap."));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">
          Salary Cap Settings
        </h1>
        <p className="text-sm text-brand-muted">
          {canEdit
            ? "Set the league-wide salary cap and all derived thresholds."
            : "The salary cap is managed by the commissioner of this league."}
        </p>
      </div>

      <SettingsCard title="Salary Cap Settings">
        <div className="px-5 py-4">
          <label
            htmlFor="salary-cap"
            className="text-sm font-semibold text-brand-dark"
          >
            Salary Cap
          </label>
          <p className="mt-0.5 text-xs text-brand-muted">
            Primary input — auto-calculates all thresholds below
          </p>
          {capInput()}

          <div className="mt-4 rounded-lg border border-brand-cta/30 bg-brand-cta/5 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-cta-dark">
              Auto-calculated (reference only)
            </p>
            {form.salaryCap === 0 ? (
              <p className="mt-2 text-xs text-brand-muted">
                Enter a salary cap above and these thresholds will be worked
                out from it.
              </p>
            ) : (
              <dl className="mt-2 divide-y divide-brand-cta/15 text-sm">
                {THRESHOLD_ROWS.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between py-2"
                  >
                    <dt className="text-brand-muted">{row.label}</dt>
                    <dd className="font-semibold text-brand-dark">
                      {usd(thresholds[row.key])}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </SettingsCard>

      {confirmReset ? (
        <ResetCapDialog
          busy={resetting}
          error={resetError}
          onCancel={() => setConfirmReset(false)}
          onConfirm={reset}
        />
      ) : null}

      {leagueCap?.averageSalary ? (
        <AverageSalaryCard data={leagueCap.averageSalary} />
      ) : null}

      <SettingsCard title="Hard Cap">
        <div className="flex items-center justify-between gap-6 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-brand-dark">Hard Cap</p>
            <p className="mt-0.5 text-xs text-brand-muted">
              A salary limit no team can exceed under any circumstance
            </p>
          </div>
          <Toggle
            label="Hard Cap"
            checked={form.hardCapEnabled}
            onChange={(v) => set("hardCapEnabled", v)}
            disabled={!canEdit}
          />
        </div>
        {form.hardCapEnabled ? (
          <div className="px-5 py-4">
            <div className="rounded-lg bg-brand-soft/60 p-4">
              <label
                htmlFor="hard-cap-threshold"
                className="text-[11px] font-bold uppercase tracking-wide text-brand-muted"
              >
                Hard Cap Threshold
              </label>
              <select
                id="hard-cap-threshold"
                value={form.hardCapThreshold}
                disabled={!canEdit}
                onChange={(e) =>
                  set("hardCapThreshold", e.target.value as HardCapThreshold)
                }
                className="mt-2 w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:ring-2 focus:ring-brand-cta/30 disabled:bg-brand-soft/50"
              >
                {THRESHOLD_OPTIONS.map((threshold) => (
                  <option key={threshold} value={threshold}>
                    {HARD_CAP_LABEL[threshold]}
                  </option>
                ))}
              </select>
              {form.hardCapThreshold !== "none" ? (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-brand-muted">
                  <LuInfo className="h-3.5 w-3.5 shrink-0" />
                  Teams cannot exceed{" "}
                  {HARD_CAP_LABEL[form.hardCapThreshold]} (
                  {THRESHOLD_PERCENT[form.hardCapThreshold]}%) under any trade
                  or signing scenario.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </SettingsCard>

      {/* V6 — the minimum scale, the maximums and the cap hold rules. */}
      <MinimumScaleCard leagueId={leagueId} />

      {canEdit ? (
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={done}
          error={error}
          onSave={save}
          onDiscard={() => {
            setError(null);
            clearDone();
            setForm(saved);
          }}
        />
      ) : null}
    </div>
  );
}
