"use client";

import { useState } from "react";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";
import type { CapImpact } from "@/lib/store/api/endpoints/dfaApi";
import { money, seasonLabel } from "./shared";

const LEVEL_CLASS: Record<string, string> = {
  green: "text-emerald-700",
  amber: "text-amber-700",
  red: "text-red-700",
};

/**
 * §20 Cap impact: closed by default, showing one line for the deal's first
 * season. Open, a row per season, then each season's cap, tax and apron
 * lines (projected seasons labelled) and the notes (funding source, hard
 * cap, in-season proration, or "the current season doesn't change").
 */
export default function CapImpactPanel({ impact }: { impact: CapImpact }) {
  const [open, setOpen] = useState(false);
  const notes = impact.notes ?? [];
  return (
    <div className="rounded-xl border border-brand-border">
      <button
        type="button"
        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm"
        onClick={() => setOpen((o) => !o)}
      >
        <span>
          <span className="font-semibold text-brand-dark">Cap impact</span>{" "}
          <span className="text-brand-muted">{impact.summary}</span>
        </span>
        {open ? <FiChevronUp /> : <FiChevronDown />}
      </button>
      {open ? (
        <div className="overflow-x-auto border-t border-brand-border">
          <table className="w-full text-xs">
            <thead className="text-brand-muted">
              <tr>
                <th className="px-3 py-1.5 text-left">Season</th>
                <th className="px-3 py-1.5 text-right">Rest of roster</th>
                <th className="px-3 py-1.5 text-right">This deal</th>
                <th className="px-3 py-1.5 text-right">Team total</th>
                <th className="px-3 py-1.5 text-left">Where it lands</th>
              </tr>
            </thead>
            <tbody>
              {impact.rows.map((r) => (
                <tr key={r.seasonStartYear} className="border-t border-brand-border">
                  <td className="px-3 py-1.5">
                    {seasonLabel(r.seasonStartYear)}
                    {r.projected ? <span className="text-brand-muted"> (projected)</span> : null}
                  </td>
                  <td className="px-3 py-1.5 text-right">{money(r.restOfRoster)}</td>
                  <td className="px-3 py-1.5 text-right">{money(r.thisDeal)}</td>
                  <td className="px-3 py-1.5 text-right font-semibold">{money(r.teamTotal)}</td>
                  <td className={`px-3 py-1.5 ${LEVEL_CLASS[r.lands.level] ?? "text-red-700"}`}>{r.lands.text}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Each season's lines. */}
          <table className="w-full border-t border-brand-border text-xs text-brand-muted">
            <thead>
              <tr>
                <th className="px-3 py-1.5 text-left">Lines</th>
                <th className="px-3 py-1.5 text-right">Cap</th>
                <th className="px-3 py-1.5 text-right">Tax</th>
                <th className="px-3 py-1.5 text-right">First apron</th>
                <th className="px-3 py-1.5 text-right">Second apron</th>
              </tr>
            </thead>
            <tbody>
              {impact.rows.map((r) => (
                <tr key={r.seasonStartYear}>
                  <td className="px-3 py-1">
                    {seasonLabel(r.seasonStartYear)}
                    {r.projected ? " (projected)" : ""}
                  </td>
                  <td className="px-3 py-1 text-right">{money(r.lines.cap)}</td>
                  <td className="px-3 py-1 text-right">{money(r.lines.tax)}</td>
                  <td className="px-3 py-1 text-right">{money(r.lines.firstApron)}</td>
                  <td className="px-3 py-1 text-right">{money(r.lines.secondApron)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {notes.length || impact.hardCap ? (
            <ul className="space-y-0.5 border-t border-brand-border px-3 py-2 text-xs text-brand-muted">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
              {impact.hardCap ? <li>Your team is hard-capped at {money(impact.hardCap.amount)} for this league year.</li> : null}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
