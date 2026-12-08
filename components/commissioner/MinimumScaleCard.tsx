"use client";

import { LuInfo } from "react-icons/lu";
import { useMinimumScaleQuery } from "@/lib/store/api/endpoints/salaryApi";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** 0.823 → "0.823%", 2.35 → "2.350%": the client's three decimals. */
const pct3 = (n: number) => `${n.toFixed(3)}%`;

/**
 * V6 (client notes pages 3–6) — read-only: the minimum salary scale, the
 * maximum salary by years of service, and the cap hold rules, all at this
 * league's own cap.
 *
 * Every amount is a percentage of the cap rounded to the nearest dollar, so
 * it grows with the cap and works for a custom-cap league with no extra
 * setting.
 */
export default function MinimumScaleCard({ leagueId }: { leagueId: number }) {
  const { data, isLoading } = useMinimumScaleQuery({ leagueId });

  return (
    <section
      id="minimum-scale"
      className="rounded-xl border border-brand-border bg-white shadow-card"
    >
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">
          Minimum Salary, Maximum Salary and Cap Holds
        </h2>
        <p className="mt-0.5 text-xs text-brand-muted">
          Set by the AVORA rule book. Each amount is a percentage of this
          league&apos;s salary cap
          {data && data.salaryCap > 0 ? ` (${usd(data.salaryCap)})` : ""},
          rounded to the nearest dollar.
        </p>
      </div>

      {isLoading || !data ? (
        <p className="px-5 py-4 text-sm text-brand-muted">Loading…</p>
      ) : (
        <div className="grid gap-6 px-5 py-4 xl:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-brand-dark">
              Minimum salary scale
            </h3>
            <table
              className="mt-2 w-full text-sm"
              data-testid="minimum-scale-table"
            >
              <thead>
                <tr className="border-b border-brand-border text-left text-[11px] uppercase tracking-wide text-brand-muted">
                  <th className="py-1.5 pr-2 font-semibold">Years of service</th>
                  <th className="py-1.5 pr-2 text-right font-semibold">
                    % of cap
                  </th>
                  <th className="py-1.5 text-right font-semibold">Minimum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {data.steps.map((step) => (
                  <tr key={step.yearsOfService}>
                    <td className="py-1.5 pr-2 text-brand-dark">
                      {step.yearsOfService}
                      {step.isOrMore ? "+" : ""}
                    </td>
                    <td className="py-1.5 pr-2 text-right text-brand-muted">
                      {pct3(step.percentOfCap)}
                    </td>
                    <td className="py-1.5 text-right font-semibold text-brand-dark">
                      {data.salaryCap > 0 ? usd(step.amount) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-3 space-y-1 text-xs text-brand-muted">
              <li className="flex gap-1.5">
                <LuInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" />A veteran
                minimum contract is 1 or 2 seasons.
              </li>
              <li className="flex gap-1.5">
                <LuInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Its second season pays his minimum for that season: his years
                of service then × that season&apos;s cap.
              </li>
              <li className="flex gap-1.5">
                <LuInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" />A minimum
                contract counts against the cap at its full salary.
              </li>
            </ul>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-brand-dark">
                Maximum salary
              </h3>
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="border-b border-brand-border text-left text-[11px] uppercase tracking-wide text-brand-muted">
                    <th className="py-1.5 pr-2 font-semibold">
                      Years of service
                    </th>
                    <th className="py-1.5 pr-2 text-right font-semibold">
                      % of cap
                    </th>
                    <th className="py-1.5 text-right font-semibold">Maximum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {data.maximums.map((row) => (
                    <tr key={row.years}>
                      <td className="py-1.5 pr-2 text-brand-dark">
                        {row.years}
                      </td>
                      <td className="py-1.5 pr-2 text-right text-brand-muted">
                        {row.percentOfCap}%
                      </td>
                      <td className="py-1.5 text-right font-semibold text-brand-dark">
                        {data.salaryCap > 0 ? usd(row.amount) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-brand-dark">
                Cap holds
              </h3>
              <p className="mt-1 text-xs text-brand-muted">
                A percentage of his previous salary, compared with the league
                average salary of the season just ended
                {data.capHolds.leagueAverage > 0
                  ? ` (${usd(data.capHolds.leagueAverage)})`
                  : ""}
                .
              </p>
              <div className="mt-2 overflow-x-auto">
                <table
                  className="w-full min-w-[320px] text-sm"
                  data-testid="cap-hold-table"
                >
                  <thead>
                    <tr className="border-b border-brand-border text-left text-[11px] uppercase tracking-wide text-brand-muted">
                      <th className="py-1.5 pr-2 font-semibold">Rights</th>
                      <th className="py-1.5 pr-2 text-right font-semibold">
                        Below avg
                      </th>
                      <th className="py-1.5 text-right font-semibold">
                        At / above avg
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border">
                    {[
                      {
                        label: "Bird (3+), off a rookie scale",
                        below: data.capHolds.percents.rookieBelowAvg,
                        above: data.capHolds.percents.rookieAtOrAboveAvg,
                      },
                      {
                        label: "Bird (3+), any other contract",
                        below: data.capHolds.percents.fullBirdBelowAvg,
                        above: data.capHolds.percents.fullBirdAtOrAboveAvg,
                      },
                      {
                        label: "Early Bird (2)",
                        below: data.capHolds.percents.earlyBird,
                        above: data.capHolds.percents.earlyBird,
                      },
                      {
                        label: "Non-Bird (0-1)",
                        below: data.capHolds.percents.nonBird,
                        above: data.capHolds.percents.nonBird,
                      },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td className="py-1.5 pr-2 text-brand-dark">
                          {row.label}
                        </td>
                        <td className="py-1.5 pr-2 text-right font-semibold text-brand-dark">
                          {row.below}%
                        </td>
                        <td className="py-1.5 text-right font-semibold text-brand-dark">
                          {row.above}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-brand-muted">
                <li>Two-way player: no cap hold.</li>
                <li>
                  Non-Bird off a minimum contract: the 2-year veteran minimum
                  (1-year with one year of service).
                </li>
                <li>
                  Declined rookie-scale option: the option amount, and that
                  team can&apos;t re-sign him for more.
                </li>
                <li>
                  Restricted free agent: the higher of the formula and the
                  qualifying offer.
                </li>
                <li>
                  Never below his minimum (the 2-year minimum with 2+ years of
                  service) and never above his maximum.
                </li>
                <li className="font-medium text-brand-dark">
                  Cap holds count toward cap room only, never the luxury tax
                  or the aprons.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
