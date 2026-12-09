"use client";

import { useState } from "react";
import {
  CONTRACT_TYPE_LABEL,
  STATUS_LABEL,
  useDfaSignedQuery,
  useDfaSignedViewQuery,
} from "@/lib/store/api/endpoints/dfaApi";
import { ErrorBanner, Modal, btn, dateOnly, dateTime, errorText, money, salaryLine, seasonLabel } from "./shared";

/**
 * §15 Signed Players: every player signed through free agency, his team and
 * deal, and a View. Owners see every team's final offer, best to worst for
 * him, and the "why he chose" note; the commissioner and Super Admin see
 * every offer, revision, counter, score and the full reason.
 */
export default function SignedPlayersTab({ leagueId }: { leagueId: number }) {
  const { data = [], isLoading } = useDfaSignedQuery(leagueId);
  const [view, setView] = useState<number | null>(null);

  if (isLoading) return <p className="text-sm text-brand-muted">Loading…</p>;
  if (!data.length)
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center text-sm text-brand-muted shadow-card">
        No players signed through free agency yet.
      </div>
    );

  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-brand-border bg-white shadow-card">
        <table className="w-full text-sm">
          <thead className="bg-brand-soft text-xs text-brand-muted">
            <tr>
              <th className="px-3 py-2 text-left">Player</th>
              <th className="px-3 py-2 text-left">Team</th>
              <th className="px-3 py-2 text-left">Deal</th>
              <th className="px-3 py-2 text-left">Signed</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {data.map((s) => (
              <tr key={s.profileId} className="border-t border-brand-border">
                <td className="px-3 py-2">
                  <p className="font-medium text-brand-dark">{s.player.name}</p>
                  <p className="text-xs text-brand-muted">
                    {s.player.position ?? ""} · {seasonLabel(s.seasonStartYear)}
                  </p>
                </td>
                <td className="px-3 py-2">{s.deal?.team?.name ?? "—"}</td>
                <td className="px-3 py-2 text-xs">
                  {s.deal ? (
                    <>
                      {s.deal.length} yr{s.deal.length === 1 ? "" : "s"} · {money(s.deal.total)} · {s.deal.fundingLabel}
                      {s.deal.isSignAndTrade ? " · sign-and-trade" : ""}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-3 py-2 text-xs">{dateOnly(s.decidedAt)}</td>
                <td className="px-3 py-2 text-right">
                  <button type="button" className={btn.small} onClick={() => setView(s.profileId)}>
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SignedViewModal leagueId={leagueId} profileId={view} onClose={() => setView(null)} />
    </>
  );
}

function SignedViewModal({ leagueId, profileId, onClose }: { leagueId: number; profileId: number | null; onClose: () => void }) {
  const { data, error } = useDfaSignedViewQuery({ leagueId, profileId: profileId ?? 0 }, { skip: !profileId });
  return (
    <Modal
      open={!!profileId}
      wide
      onClose={onClose}
      title={data ? data.player.name : "Offers"}
      subtitle={data?.deal ? `Signed with ${data.deal.team?.name ?? "—"} · ${data.deal.fundingLabel}` : undefined}
    >
      <ErrorBanner message={error ? errorText(error, "Couldn’t load the offers.") : null} />
      {data ? (
        <div className="space-y-4">
          {data.whyHeChose ? (
            <div className="rounded-lg bg-brand-soft px-3 py-2 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Why he chose</p>
              <p className="text-brand-dark">{data.whyHeChose}</p>
            </div>
          ) : null}

          {data.access === "owner" ? (
            <table className="w-full text-sm">
              <thead className="text-xs text-brand-muted">
                <tr>
                  <th className="py-1.5 text-left">#</th>
                  <th className="py-1.5 text-left">Team</th>
                  <th className="py-1.5 text-left">Final offer</th>
                  <th className="py-1.5 text-left">Funding</th>
                </tr>
              </thead>
              <tbody>
                {data.offers.map((o) => (
                  <tr key={o.place} className={`border-t border-brand-border ${o.chosen ? "bg-emerald-50" : ""}`}>
                    <td className="py-1.5">{o.place}</td>
                    <td className="py-1.5">
                      {o.team.name}
                      {o.chosen ? <span className="ml-1 text-xs text-emerald-700">(chosen)</span> : null}
                    </td>
                    <td className="py-1.5 text-xs">
                      {salaryLine(o.salaries, o.playerOption, o.teamOption)} · {CONTRACT_TYPE_LABEL[o.contractType]}
                      {o.isOfferSheet ? " · offer sheet" : ""}
                    </td>
                    <td className="py-1.5 text-xs">{o.fundingLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <>
              <details className="rounded-lg border border-brand-border p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-brand-dark">Player agent values</summary>
                <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
                  {Object.entries(data.agent).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-brand-muted">{k}</dt>
                      <dd className="truncate text-right text-brand-dark">{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              {data.offers.map((o) => (
                <div key={o.id} className={`rounded-lg border p-3 text-sm ${o.chosen ? "border-emerald-300 bg-emerald-50" : "border-brand-border"}`}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-semibold text-brand-dark">
                      {o.team.name} {o.chosen ? <span className="text-xs text-emerald-700">(chosen)</span> : null}
                    </p>
                    <p className="text-xs text-brand-muted">
                      {STATUS_LABEL[o.status]} · score {money(o.value)} · avg {money(o.aav)}
                    </p>
                  </div>
                  <p className="text-xs text-brand-muted">
                    {o.fundingLabel} · {CONTRACT_TYPE_LABEL[o.contractType]} · {salaryLine(o.salaries, o.playerOption, o.teamOption)} · offers used{" "}
                    {o.offersUsed}
                    {o.burnedBridge ? " · burned bridge" : ""}
                    {o.closedReason ? ` · ${o.closedReason}` : ""}
                  </p>
                  <details className="mt-1 text-xs">
                    <summary className="cursor-pointer text-brand-dark">Revisions, counters and score adjustments ({o.revisions.length})</summary>
                    <pre className="mt-1 whitespace-pre-wrap text-[11px] text-brand-muted">{JSON.stringify(o.adjustments, null, 1)}</pre>
                    <ol className="mt-1 space-y-1">
                      {o.revisions.map((r) => (
                        <li key={r.seq} className="border-t border-brand-border pt-1">
                          {dateTime(r.at)} · <span className="font-medium">{r.event}</span> · {STATUS_LABEL[r.status]} ·{" "}
                          {salaryLine(r.salaries, r.playerOption, r.teamOption)} · score {money(r.value)}
                          {r.counterAsk ? ` · counter ${money(r.counterAsk)}` : ""}
                          {r.note ? ` · ${r.note}` : ""}
                        </li>
                      ))}
                    </ol>
                  </details>
                </div>
              ))}
            </>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
