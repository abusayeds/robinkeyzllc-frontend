"use client";

import type { CapHoldRow } from "@/lib/store/api/endpoints/salaryApi";
import { money } from "@/lib/money";

/**
 * V6 — one team's cap holds, each with the rule that set its amount
 * ("Bird · 190% of $8.0M"), so an owner can check the figure instead of
 * taking it on trust. Cap holds count toward cap room only, never the luxury
 * tax or the aprons, and the list says so once.
 */
export default function CapHoldList({
  rows,
  title = "Cap holds this season",
  showNote = true,
}: {
  rows: CapHoldRow[];
  title?: string;
  showNote?: boolean;
}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
        <span className="h-2 w-2 rounded-full bg-brand-muted" />
        {title}
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {rows.map((row) => (
          <li key={row.id} className="text-xs text-brand-muted">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 font-medium text-brand-dark">
                {row.name}
                {row.isQualifyingOffer ? (
                  <span className="ml-1.5 rounded bg-sky-50 px-1 py-px text-[9px] font-semibold uppercase text-sky-700 ring-1 ring-sky-200">
                    RFA
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 font-medium text-brand-dark">
                {row.amount === 0 ? "to be set" : money(row.amount)}
              </span>
            </div>
            {row.basis ? (
              <p
                className="mt-0.5 text-[11px] leading-snug text-brand-muted"
                data-testid="cap-hold-basis"
              >
                {row.basis}
              </p>
            ) : null}
            {row.reSignCeiling ? (
              <p className="mt-0.5 text-[11px] leading-snug text-amber-700">
                Option declined: can&apos;t re-sign him above{" "}
                {money(row.reSignCeiling)}.
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      {showNote ? (
        <p className="mt-2 text-[11px] leading-snug text-brand-muted">
          Cap holds count toward cap room only. They don&apos;t count toward
          the luxury tax or the aprons.
        </p>
      ) : null}
    </div>
  );
}
