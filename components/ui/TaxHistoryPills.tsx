"use client";

import {
  TAX_PILL_LABEL,
  shortSeasonLabel,
  type TaxHistoryPill,
  type TaxPill,
} from "@/lib/store/api/endpoints/salaryApi";

/**
 * V5 — the Repeat Taxpayer pills, drawn the same way on Salary Management and
 * on the owner's Contracts page: green for Under, amber for Over tax, red for
 * Over 2nd apron, grey for a season nothing was recorded for.
 */
export const TAX_PILL_TONE: Record<TaxPill, string> = {
  under: "border-emerald-200 bg-emerald-50 text-emerald-700",
  overTax: "border-amber-200 bg-amber-50 text-amber-700",
  overSecondApron: "border-red-200 bg-red-50 text-red-600",
};

/** The small bars on a team row and in the legend. */
export const TAX_PILL_SWATCH: Record<TaxPill, string> = {
  under: "bg-emerald-200",
  overTax: "bg-amber-300",
  overSecondApron: "bg-red-400",
};

const EMPTY_SWATCH = "bg-slate-200";

/** Four compact bars, oldest first, as on every team row. */
export function MiniTaxPills({
  pills,
  className = "",
}: {
  pills: { seasonStartYear: number; status: TaxPill | null }[];
  className?: string;
}) {
  return (
    <div
      className={`flex items-center gap-1 ${className}`}
      aria-label="Tax history"
    >
      {pills.map((pill) => (
        <span
          key={pill.seasonStartYear}
          title={`${shortSeasonLabel(pill.seasonStartYear)}: ${
            pill.status ? TAX_PILL_LABEL[pill.status] : "Not recorded"
          }`}
          className={`h-1.5 w-5 rounded-full ${
            pill.status ? TAX_PILL_SWATCH[pill.status] : EMPTY_SWATCH
          }`}
        />
      ))}
    </div>
  );
}

/** "Tax history (22-23 → 25-26): Under · Over tax · Over 2nd apron". */
export function TaxPillLegend({ seasons }: { seasons: number[] }) {
  if (seasons.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-muted">
      <span>
        Tax history ({shortSeasonLabel(seasons[0])} →{" "}
        {shortSeasonLabel(seasons[seasons.length - 1])}):
      </span>
      {(Object.keys(TAX_PILL_LABEL) as TaxPill[]).map((pill) => (
        <span key={pill} className="inline-flex items-center gap-1.5">
          <span className={`h-1.5 w-5 rounded-full ${TAX_PILL_SWATCH[pill]}`} />
          {TAX_PILL_LABEL[pill]}
        </span>
      ))}
    </div>
  );
}

/**
 * The four full-size pills with their season above each. Tappable when
 * `onCycle` is given (the commissioner's editor), read-only otherwise (the
 * owner's card).
 */
export function TaxPillRow({
  pills,
  onCycle,
  size = "md",
}: {
  pills: Pick<TaxHistoryPill, "seasonStartYear" | "status">[];
  onCycle?: (seasonStartYear: number) => void;
  size?: "sm" | "md";
}) {
  const pad = size === "md" ? "px-3 py-2 text-sm" : "px-2.5 py-1.5 text-xs";
  return (
    <div className="grid grid-cols-4 gap-2">
      {pills.map((pill) => {
        const label = pill.status ? TAX_PILL_LABEL[pill.status] : "Not set";
        const tone = pill.status
          ? TAX_PILL_TONE[pill.status]
          : "border-dashed border-slate-300 bg-white text-brand-muted";
        const body = (
          <span
            className={`block w-full rounded-full border text-center font-medium ${pad} ${tone}`}
          >
            {label}
          </span>
        );
        return (
          <div key={pill.seasonStartYear} className="min-w-0 text-center">
            <p className="mb-1 text-[11px] text-brand-muted">
              {shortSeasonLabel(pill.seasonStartYear)}
            </p>
            {onCycle ? (
              <button
                type="button"
                onClick={() => onCycle(pill.seasonStartYear)}
                className="w-full rounded-full transition hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cta/40"
                aria-label={`${shortSeasonLabel(pill.seasonStartYear)}: ${label}. Tap to change.`}
              >
                {body}
              </button>
            ) : (
              body
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The red "Repeater" badge, or the amber one-season-away note. */
export function RepeaterBadge({
  isRepeater,
  oneSeasonAway,
  long = false,
}: {
  isRepeater: boolean;
  oneSeasonAway: boolean;
  /** "Repeat taxpayer" on the owner's card, "Repeater" on a team row. */
  long?: boolean;
}) {
  if (isRepeater) {
    return (
      <span className="inline-flex shrink-0 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white">
        {long ? "Repeat taxpayer" : "Repeater"}
      </span>
    );
  }
  if (oneSeasonAway) {
    return (
      <span className="shrink-0 text-[11px] font-semibold text-amber-700">
        1 season from repeater
      </span>
    );
  }
  return null;
}
