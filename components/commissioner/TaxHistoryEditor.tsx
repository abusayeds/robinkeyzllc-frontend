"use client";

import { TaxPillRow } from "@/components/ui/TaxHistoryPills";
import {
  TAX_PILL_CYCLE,
  isOverTaxPill,
  type SalaryOverview,
  type TaxPill,
} from "@/lib/store/api/endpoints/salaryApi";

export type DraftPill = { seasonStartYear: number; status: TaxPill | null };

/** The next pill on a tap: Under → Over tax → Over 2nd apron → Under. */
export function cyclePill(status: TaxPill | null): TaxPill {
  if (status === null) return TAX_PILL_CYCLE[0];
  const at = TAX_PILL_CYCLE.indexOf(status);
  return TAX_PILL_CYCLE[(at + 1) % TAX_PILL_CYCLE.length];
}

/**
 * The same arithmetic as the server's `taxStanding`, so the Repeater badge
 * can update the moment a pill is tapped, before anything is saved.
 */
export function standingOf(pills: DraftPill[]) {
  const statuses = pills.map((pill) => pill.status);
  const overCount = statuses.filter(isOverTaxPill).length;
  const isRepeater = overCount >= 3;
  // V6 — the seasons that count when the next pill fills in: this season's
  // own while it is empty, otherwise next year's window.
  const current = statuses[statuses.length - 1] ?? null;
  const counting = current === null ? statuses : statuses.slice(1);
  const over = counting.filter(isOverTaxPill).length;
  return { overCount, isRepeater, oneSeasonAway: !isRepeater && over >= 2 };
}

const formatDeadline = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/**
 * V5 — the Repeat Taxpayer history editor, in a team's expanded panel on
 * Salary Management. Laid out as the client's mockup: the count on the left,
 * the four tap-to-cycle pills in the middle, the deadline and the buttons on
 * the right.
 */
export default function TaxHistoryEditor({
  pills,
  editor,
  canEdit,
  dirty,
  saving,
  error,
  notice,
  onCycle,
  onCancel,
  onSave,
}: {
  pills: DraftPill[];
  editor: SalaryOverview["taxHistoryEditor"];
  canEdit: boolean;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  notice: string | null;
  onCycle: (seasonStartYear: number) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const { overCount } = standingOf(pills);
  const deadline = editor.importDeadline
    ? formatDeadline(editor.importDeadline)
    : null;

  return (
    <div className="border-b border-brand-border bg-brand-soft/30 px-4 py-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,17rem)] lg:items-center">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
            Repeat taxpayer history
          </p>
          <p className="mt-1 text-sm text-brand-dark">
            Over the tax in{" "}
            <span className="font-bold">
              {overCount} of {pills.length}
            </span>{" "}
            seasons
          </p>
          {canEdit ? (
            <p className="mt-0.5 text-xs text-brand-muted">
              Tap a pill to cycle: Under → Over tax → Over 2nd apron
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-brand-muted">
              Measured at each trade deadline.
            </p>
          )}
        </div>

        <TaxPillRow pills={pills} onCycle={canEdit ? onCycle : undefined} />

        <div className="text-left lg:text-right">
          {editor.deadlinePassed ? (
            <>
              <p className="text-xs font-semibold text-amber-700">
                Import deadline passed{deadline ? ` · ${deadline}` : ""}
              </p>
              <p className="mt-0.5 text-xs text-brand-muted">
                Changes now are overrides and are posted to the league
                activity log for every owner.
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold text-brand-cta-dark">
                {deadline
                  ? `Editable until import deadline · ${deadline}`
                  : "Editable until the import deadline"}
              </p>
              <p className="mt-0.5 text-xs text-brand-muted">
                {deadline
                  ? "After the deadline, edits are saved to the league activity log."
                  : "No import deadline is set yet. Set one in League Settings."}
              </p>
            </>
          )}

          {canEdit ? (
            <div className="mt-2 flex justify-start gap-2 lg:justify-end">
              <button
                type="button"
                onClick={onCancel}
                disabled={!dirty || saving}
                className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-sm font-medium text-brand-dark transition hover:bg-brand-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={!dirty || saving}
                className="rounded-lg bg-brand-cta px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save history"}
              </button>
            </div>
          ) : null}
          {error ? (
            <p className="mt-1.5 text-xs text-red-600">{error}</p>
          ) : notice ? (
            <p className="mt-1.5 text-xs text-brand-cta-dark">{notice}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
