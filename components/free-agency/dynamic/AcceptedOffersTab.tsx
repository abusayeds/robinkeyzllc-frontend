"use client";

import { useState } from "react";
import {
  CONTRACT_TYPE_LABEL,
  useDfaAcceptedQuery,
  useDfaConfirmMutation,
  type AcceptedDeal,
} from "@/lib/store/api/endpoints/dfaApi";
import { ErrorBanner, Modal, Notice, btn, dateTime, errorStatus, errorText, money, salaryLine } from "./shared";

/**
 * §7 Accepted Offers: confirm agreed deals in any order within 7 days, with a
 * suggested order; unconfirmed deals sign automatically on Day 7 (or are
 * voided if they no longer fit).
 */
export default function AcceptedOffersTab({
  leagueId,
  teamId,
  onFlash,
}: {
  leagueId: number;
  teamId: number;
  onFlash: (m: string) => void;
}) {
  const { data, isLoading } = useDfaAcceptedQuery({ leagueId, teamId }, { pollingInterval: 60_000 });
  const [confirm, { isLoading: busy }] = useDfaConfirmMutation();
  const [warning, setWarning] = useState<{ deal: AcceptedDeal; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sign = async (deal: AcceptedDeal, acknowledge = false) => {
    setError(null);
    try {
      await confirm({ leagueId, teamId, offerId: deal.offerId, acknowledge }).unwrap();
      setWarning(null);
      onFlash(`${deal.name} signed.`);
    } catch (e) {
      if (errorStatus(e) === 409 && !acknowledge) {
        setWarning({ deal, text: errorText(e, "Please confirm.") });
        return;
      }
      setError(errorText(e, "Couldn’t sign this deal."));
    }
  };

  if (isLoading) return <p className="text-sm text-brand-muted">Loading…</p>;
  const deals = [...(data?.deals ?? [])].sort((a, b) => a.suggestedPosition - b.suggestedPosition);
  if (!deals.length)
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center text-sm text-brand-muted shadow-card">
        No agreed deals waiting to be confirmed.
      </div>
    );

  return (
    <div className="space-y-3">
      <ErrorBanner message={error} />
      {data?.paused ? <Notice tone="blue">Free agency is paused: deals can be confirmed once it resumes.</Notice> : null}
      <p className="text-xs text-brand-muted">
        Confirm in any order within 7 days. Suggested order: Bird rights and exceptions first, cap room last, biggest
        first. Unconfirmed deals sign automatically on Day 7 if they still fit.
      </p>
      {deals.map((d) => (
        <div key={d.offerId} className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-brand-dark">
                <span className="mr-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand-muted">#{d.suggestedPosition}</span>
                {d.name}
                {d.isSignAndTrade ? <span className="ml-1 rounded bg-sky-100 px-1.5 text-[10px] text-sky-800">Sign-and-trade</span> : null}
              </p>
              <p className="text-xs text-brand-muted">
                {d.fundingLabel} · {CONTRACT_TYPE_LABEL[d.contractType]} · {salaryLine(d.salaries, d.playerOption, d.teamOption)} · Year 1{" "}
                {money(d.salaries[0])}
              </p>
              <p className="text-xs text-brand-muted">Confirm by {dateTime(d.confirmDeadline)}</p>
            </div>
            {d.isSignAndTrade ? (
              <span className="text-xs text-brand-muted">Completed from My Offers</span>
            ) : (
              <button type="button" className={btn.primary} disabled={busy || !d.canConfirm} onClick={() => void sign(d)}>
                Confirm signing
              </button>
            )}
          </div>
          {d.warning ? <p className="mt-2 text-xs text-amber-700">{d.warning}</p> : null}
          {d.problem ? <p className="mt-2 text-xs text-red-700">{d.problem}</p> : null}
        </div>
      ))}

      <Modal
        open={!!warning}
        title={warning ? `Sign ${warning.deal.name}?` : ""}
        onClose={() => setWarning(null)}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className={btn.ghost} onClick={() => setWarning(null)}>
              Not now
            </button>
            <button type="button" className={btn.primary} disabled={busy} onClick={() => warning && void sign(warning.deal, true)}>
              I understand, sign him
            </button>
          </div>
        }
      >
        <p className="text-sm text-brand-dark">{warning?.text}</p>
      </Modal>
    </div>
  );
}
