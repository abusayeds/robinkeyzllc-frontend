"use client";

import { RepeaterBadge, TaxPillRow } from "@/components/ui/TaxHistoryPills";
import type { PayrollOutlook } from "@/lib/store/api/endpoints/salaryApi";

const usd = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;

/**
 * V5 — the owner's read-only Tax History card, between Team Salary and
 * Exceptions on the Contracts page, as the client's mockup draws it.
 *
 * Shows the same four pills the commissioner edits, the team's status, and
 * on the right whichever of the three notes applies: restrictions active (a
 * Repeat Taxpayer over the line), restrictions lifted (a Repeat Taxpayer
 * under it), or the one-season-away warning.
 */
export default function TaxHistoryCard({
  history,
}: {
  history: PayrollOutlook["taxHistory"];
}) {
  const { pills, overCount, isRepeater, oneSeasonAway, restrictions } =
    history;
  // V6 — the current season's pill fills in at this season's trade deadline;
  // once it has, the next one to count is next season's.
  const thisSeasonOpen = (pills[pills.length - 1]?.status ?? null) === null;

  return (
    <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.4fr)] xl:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-brand-dark">Tax history</h2>
            <RepeaterBadge
              isRepeater={isRepeater}
              oneSeasonAway={false}
              long
            />
          </div>
          <p className="mt-1 text-xs text-brand-muted">
            Measured at each trade deadline · {overCount} of last{" "}
            {pills.length} seasons over the tax
          </p>
        </div>

        <TaxPillRow pills={pills} size="sm" />

        {isRepeater && restrictions.active ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
            <p className="text-sm font-bold text-red-600">
              Restrictions active · {usd(restrictions.overBy)} over the tax
              line
            </p>
            <p className="mt-1 text-sm text-red-600">
              {restrictions.items.join(" · ")}
            </p>
            <p className="mt-1.5 text-xs text-brand-muted">
              Get under the tax line to lift these for the rest of the season.
            </p>
          </div>
        ) : isRepeater ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
            <span className="inline-flex rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
              Restrictions lifted
            </span>
            <p className="mt-1.5 text-sm text-emerald-800">
              You are under the tax line, so the Repeat Taxpayer restrictions
              are lifted while you stay under. They return if you go back
              over.
            </p>
          </div>
        ) : oneSeasonAway ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm font-bold text-amber-700">
              One tax season away from Repeat Taxpayer
            </p>
            <p className="mt-1 text-sm text-amber-800">
              Finishing over the tax line at{" "}
              {thisSeasonOpen
                ? "this season\u2019s trade deadline would make you a Repeat Taxpayer from that day"
                : "next season\u2019s trade deadline would make you a Repeat Taxpayer"}
              : no mid-level, bi-annual or traded player exceptions while over
              the line, and trades matched at 100%.
            </p>
          </div>
        ) : (
          <p className="text-sm text-brand-muted">
            Not a Repeat Taxpayer. A team becomes one when it is over the tax
            line at 3 of the last 4 trade deadlines.
          </p>
        )}
      </div>
    </section>
  );
}
