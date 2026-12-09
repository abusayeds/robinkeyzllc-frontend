"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useDfaAnswerPriorityMutation,
  useDfaMyOffersQuery,
  useDfaOfferSheetQuery,
  useDfaRespondToSheetMutation,
  useDfaSntCompleteMutation,
  useDfaSntPullMutation,
  useDfaWithdrawMutation,
  type Inbox,
  type MyOffer,
} from "@/lib/store/api/endpoints/dfaApi";
import { ErrorBanner, Modal, Notice, StatusPill, averageOf, btn, dateTime, errorText, money, salaryLine } from "./shared";

/** The team's own offers, agent replies, and everything waiting on it. */
export default function MyOffersTab({
  leagueId,
  teamId,
  inbox,
  onRevise,
  onFlash,
}: {
  leagueId: number;
  teamId: number;
  inbox: Inbox | undefined;
  onRevise: (leaguePlayerId: number) => void;
  onFlash: (m: string) => void;
}) {
  const { data: offers = [], isLoading } = useDfaMyOffersQuery({ leagueId, teamId }, { pollingInterval: 60_000 });
  const [withdraw] = useDfaWithdrawMutation();
  const [answerPriority] = useDfaAnswerPriorityMutation();
  const [pull] = useDfaSntPullMutation();
  const [complete] = useDfaSntCompleteMutation();
  const [sheetId, setSheetId] = useState<number | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState<MyOffer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string, fail: string) => {
    setError(null);
    try {
      await fn();
      onFlash(ok);
    } catch (e) {
      setError(errorText(e, fail));
    }
  };

  const live = offers.filter((o) => ["sent", "countered", "final", "awaitingApproval", "matchWindow"].includes(o.status));
  const closed = offers.filter((o) => !live.includes(o));

  return (
    <div className="space-y-4">
      <ErrorBanner message={error} />

      {inbox && inbox.offerSheetIds.length > 0 ? (
        <Notice>
          <p className="font-semibold">Offer sheets to match</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {inbox.offerSheetIds.map((id) => (
              <button key={id} type="button" className={btn.small} onClick={() => setSheetId(id)}>
                Review offer sheet #{id}
              </button>
            ))}
          </div>
        </Notice>
      ) : null}

      {inbox?.priorityPending.map((g) => (
        <Notice key={g.id}>
          <p>
            A lower-ranked player in your Priority group is ready to sign. Answer by {dateTime(g.pendingDeadline)} (no
            answer: {g.timeoutDefault === "pass" ? "pass" : "confirm"}).
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={btn.small}
              onClick={() =>
                void run(() => answerPriority({ leagueId, teamId, groupId: g.id, confirm: true }).unwrap(), "Signing confirmed.", "Couldn’t confirm.")
              }
            >
              Confirm him
            </button>
            <button
              type="button"
              className={btn.small}
              onClick={() =>
                void run(() => answerPriority({ leagueId, teamId, groupId: g.id, confirm: false }).unwrap(), "Passed.", "Couldn’t pass.")
              }
            >
              Pass
            </button>
          </div>
        </Notice>
      ))}

      {inbox && inbox.signAndTradeRequests.length > 0 ? (
        <div className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <p className="mb-2 text-sm font-semibold text-brand-dark">Sign-and-trade requests for your players</p>
          {inbox.signAndTradeRequests.map((r) => (
            <div key={r.offerId} className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-border py-2 text-sm first:border-t-0">
              <span>
                {r.team} → {r.player} · {salaryLine(r.salaries)} <StatusPill status={r.status} />
              </span>
              <span className="flex gap-2">
                {r.tradeId && r.status === "awaitingApproval" ? (
                  <Link className={btn.small} href="/my-team/trade-center?tab=pending">
                    Approve or decline in Trade Center
                  </Link>
                ) : null}
                {r.canPull ? (
                  <button
                    type="button"
                    className={btn.small}
                    onClick={() => void run(() => pull({ leagueId, teamId, offerId: r.offerId }).unwrap(), "Approval pulled.", "Couldn’t pull approval.")}
                  >
                    Pull approval
                  </button>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {isLoading ? <p className="text-sm text-brand-muted">Loading…</p> : null}
      {!isLoading && offers.length === 0 ? (
        <div className="rounded-xl border border-brand-border bg-white p-10 text-center text-sm text-brand-muted shadow-card">
          You haven’t made any offers yet.
        </div>
      ) : null}

      {[["Live offers", live] as const, ["Earlier offers", closed] as const].map(([title, rows]) =>
        rows.length ? (
          <div key={title} className="overflow-x-auto rounded-xl border border-brand-border bg-white shadow-card">
            <p className="border-b border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark">{title}</p>
            <table className="w-full text-sm">
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="border-t border-brand-border first:border-t-0">
                    <td className="px-4 py-2">
                      <p className="font-medium text-brand-dark">
                        {o.player.name}
                        {o.isSignAndTrade ? <span className="ml-1 rounded bg-sky-100 px-1.5 text-[10px] text-sky-800">Sign-and-trade</span> : null}
                        {o.kind === "extension" ? <span className="ml-1 rounded bg-violet-100 px-1.5 text-[10px] text-violet-800">Extension</span> : null}
                        {o.isOfferSheet ? <span className="ml-1 rounded bg-amber-100 px-1.5 text-[10px] text-amber-800">Offer sheet</span> : null}
                      </p>
                      <p className="text-xs text-brand-muted">
                        {o.fundingLabel} · {money(averageOf(o.salaries))}/yr · {salaryLine(o.salaries, o.playerOption, o.teamOption)}
                      </p>
                    </td>
                    <td className="px-4 py-2">
                      <StatusPill status={o.status} />
                      {o.replyPending ? <p className="text-[11px] text-brand-muted">Agent replies in 2–6 h</p> : null}
                      {o.nearingDecision ? <p className="text-[11px] text-amber-700">Nearing a decision</p> : null}
                    </td>
                    <td className="px-4 py-2 text-xs text-brand-dark">
                      {o.message ? `“${o.message}”` : null}
                      {o.counterAsk ? <p>Counter: {money(o.counterAsk)}/yr</p> : null}
                      {o.matchDeadline && o.status === "matchWindow" ? <p>Match window ends {dateTime(o.matchDeadline)}</p> : null}
                      {o.cooldownUntil ? <p>Cooldown until {dateTime(o.cooldownUntil)}</p> : null}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex justify-end gap-2">
                        {["sent", "countered"].includes(o.status) && o.kind !== "extension" && !o.isSignAndTrade ? (
                          <button type="button" className={btn.small} onClick={() => onRevise(o.leaguePlayerId)}>
                            Revise
                          </button>
                        ) : null}
                        {["sent", "countered", "final", "awaitingApproval"].includes(o.status) && o.kind !== "extension" ? (
                          <button type="button" className={btn.small} onClick={() => setConfirmWithdraw(o)}>
                            Withdraw
                          </button>
                        ) : null}
                        {o.isSignAndTrade && o.status === "agreed" ? (
                          <button
                            type="button"
                            className={btn.small}
                            onClick={() =>
                              void run(() => complete({ leagueId, teamId, offerId: o.id }).unwrap(), "Sign-and-trade completed.", "Couldn’t complete it.")
                            }
                          >
                            Complete sign-and-trade
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null,
      )}

      <Modal
        open={!!confirmWithdraw}
        title="Withdraw this offer?"
        onClose={() => setConfirmWithdraw(null)}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className={btn.ghost} onClick={() => setConfirmWithdraw(null)}>
              Keep it
            </button>
            <button
              type="button"
              className={btn.danger}
              onClick={() => {
                const o = confirmWithdraw!;
                setConfirmWithdraw(null);
                void run(() => withdraw({ leagueId, teamId, offerId: o.id }).unwrap(), "Offer withdrawn.", "Couldn’t withdraw.");
              }}
            >
              Withdraw
            </button>
          </div>
        }
      >
        <p className="text-sm text-brand-muted">
          Withdrawing still counts toward your offer limit, starts a 24-hour cooldown with him, and he’ll value your next
          offer a little less. You can’t withdraw once he’s nearing a decision.
        </p>
      </Modal>

      <OfferSheetModal leagueId={leagueId} teamId={teamId} offerId={sheetId} onClose={() => setSheetId(null)} onFlash={onFlash} />
    </div>
  );
}

function OfferSheetModal({
  leagueId,
  teamId,
  offerId,
  onClose,
  onFlash,
}: {
  leagueId: number;
  teamId: number;
  offerId: number | null;
  onClose: () => void;
  onFlash: (m: string) => void;
}) {
  const { data: sheet, error: loadError } = useDfaOfferSheetQuery({ leagueId, teamId, offerId: offerId ?? 0 }, { skip: !offerId });
  const [respond, { isLoading }] = useDfaRespondToSheetMutation();
  const [error, setError] = useState<string | null>(null);
  const act = async (match: boolean) => {
    if (!offerId) return;
    setError(null);
    try {
      await respond({ leagueId, teamId, offerId, match }).unwrap();
      onFlash(match ? "Offer sheet matched: he stays with your team." : "Offer sheet declined.");
      onClose();
    } catch (e) {
      setError(errorText(e, "Couldn’t answer the offer sheet."));
    }
  };
  return (
    <Modal
      open={!!offerId}
      title={sheet ? `Offer sheet: ${sheet.player}` : "Offer sheet"}
      subtitle={sheet ? `From ${sheet.offeringTeam} · match by ${dateTime(sheet.matchDeadline)}` : undefined}
      onClose={onClose}
      footer={
        sheet ? (
          <div className="flex justify-end gap-2">
            <button type="button" className={btn.ghost} disabled={isLoading} onClick={() => void act(false)}>
              Decline (let him go)
            </button>
            <button type="button" className={btn.primary} disabled={isLoading || !sheet.canMatch} onClick={() => void act(true)}>
              Match
            </button>
          </div>
        ) : null
      }
    >
      <ErrorBanner message={error ?? (loadError ? errorText(loadError, "Offer sheet not found.") : null)} />
      {sheet ? (
        <div className="space-y-2 text-sm">
          <p>
            {salaryLine(sheet.salaries, sheet.playerOption, sheet.teamOption)}
          </p>
          <ul className="text-xs text-brand-muted">
            {sheet.salaries.map((s, i) => (
              <li key={i}>
                Year {i + 1}: {money(s)}
              </li>
            ))}
          </ul>
          <p className="text-xs text-brand-muted">
            Matching signs him to exactly these terms with your Bird rights; hard caps still apply. A reminder is sent
            halfway through the 48 hours.
          </p>
          {sheet.problem ? <Notice tone="red">{sheet.problem}</Notice> : null}
        </div>
      ) : null}
    </Modal>
  );
}
