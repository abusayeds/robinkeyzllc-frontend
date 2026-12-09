"use client";

import { useState } from "react";
import { FiAlertTriangle, FiCheck, FiX } from "react-icons/fi";
import {
  useDecideDpeMutation,
  useDpeRequestsQuery,
  type DpeRequest,
} from "@/lib/store/api/endpoints/dpeApi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import { money } from "@/lib/money";

const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

const STATUS_TONE: Record<DpeRequest["status"], string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  denied: "bg-red-100 text-red-600",
};

/**
 * V6 Part 4 — one Disabled Player Exception request: team, player, injury,
 * date submitted and the exception it would give, with Approve and Deny and
 * an optional note to the team. Used in Commissioner Settings and in the
 * Action Center.
 */
export function DpeRequestCard({
  request,
  leagueId,
  canDecide,
}: {
  request: DpeRequest;
  leagueId: number;
  canDecide: boolean;
}) {
  const [decide, { isLoading }] = useDecideDpeMutation();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pending = request.status === "pending";

  const run = async (approve: boolean) => {
    setError(null);
    try {
      await decide({
        leagueId,
        id: request.id,
        approve,
        note: note.trim() || undefined,
      }).unwrap();
    } catch (e) {
      setError(getApiErrorMessage(e, "That request could not be decided."));
    }
  };

  return (
    <div
      data-testid="dpe-request"
      className="rounded-xl border border-brand-border bg-white shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-brand-dark">
            {request.leaguePlayer.player.name}
            <span className="ml-2 text-xs font-medium text-brand-muted">
              {request.team.name}
            </span>
          </p>
          <p className="text-[11px] text-brand-muted">
            Submitted {day(request.createdAt)} by {request.requestedBy.name}
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS_TONE[request.status]}`}
        >
          {request.status}
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-2 border-t border-brand-border px-4 py-3 text-xs sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="font-semibold text-brand-muted">Injury</dt>
          <dd className="text-brand-dark">
            {request.injuryDetails}
            <span className="text-brand-muted">
              {" "}
              · injured {day(request.injuryDate)}
              {request.leaguePlayer.player.injury
                ? ` · feed: ${request.leaguePlayer.player.injury.status}`
                : ""}
            </span>
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-brand-muted">
            {request.status === "approved" ? "Exception" : "Exception if approved"}
          </dt>
          <dd className="font-semibold text-brand-dark">
            {money(request.amount)}
            <span className="ml-1 font-normal text-brand-muted">
              (lesser of 50% of {money(request.playerSalary)} or the
              Non-Taxpayer MLE)
            </span>
          </dd>
        </div>
        {request.status === "approved" ? (
          <div>
            <dt className="font-semibold text-brand-muted">Use by</dt>
            <dd className="text-brand-dark">
              {request.usedAt
                ? `Used: ${request.usedFor ?? day(request.usedAt)}`
                : day(request.expiresAt)}
            </dd>
          </div>
        ) : null}
        {!pending ? (
          <div className="sm:col-span-2">
            <dt className="font-semibold text-brand-muted">Decision</dt>
            <dd className="text-brand-dark">
              {request.status === "approved" ? "Approved" : "Denied"}
              {request.decidedBy ? ` by ${request.decidedBy.name}` : ""} on{" "}
              {day(request.decidedAt)}
              {request.note ? (
                <span className="text-brand-muted"> · “{request.note}”</span>
              ) : null}
            </dd>
          </div>
        ) : null}
      </dl>

      {pending && canDecide ? (
        <div className="space-y-2 border-t border-brand-border px-4 py-3">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Note to the team (optional)"
            aria-label="Note to the team"
            className="w-full rounded-lg border border-brand-border px-3 py-1.5 text-sm outline-none focus:border-brand-cta"
          />
          {error ? (
            <p className="flex items-center gap-1.5 text-xs text-red-600">
              <FiAlertTriangle className="h-3.5 w-3.5" />
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void run(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
            >
              <FiX className="h-3.5 w-3.5" />
              Deny
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void run(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-cta px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-60"
            >
              <FiCheck className="h-3.5 w-3.5" />
              Approve
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** V6 Part 4.1 — the Commissioner Settings section: pending, then history. */
export default function DpeRequestsSection({
  leagueId,
  canEdit,
}: {
  leagueId: number;
  canEdit: boolean;
}) {
  const { data, isLoading } = useDpeRequestsQuery(leagueId, {
    skip: !canEdit,
  });

  return (
    <section
      id="disabled-player-exceptions"
      data-testid="dpe-section"
      className="rounded-xl border border-brand-border bg-white shadow-card"
    >
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">
          Disabled Player Exception Requests
        </h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          Teams apply for a player expected to miss the rest of the regular
          season. An approved exception is worth the lesser of 50% of his
          salary or the Non-Taxpayer MLE and can be used until the use deadline
          on the league calendar. A denied team can ask again only for a new
          injury, before the application deadline.
        </p>
      </div>

      <div className="space-y-5 px-5 py-4">
        {!canEdit ? (
          <p className="text-sm text-brand-muted">
            Only the commissioner and co-commissioners can see requests.
          </p>
        ) : isLoading ? (
          <p className="text-sm text-brand-muted">Loading…</p>
        ) : (
          <>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-brand-dark">
                Pending ({data?.pending.length ?? 0})
              </h3>
              {data?.pending.length ? (
                data.pending.map((request) => (
                  <DpeRequestCard
                    key={request.id}
                    request={request}
                    leagueId={leagueId}
                    canDecide={canEdit}
                  />
                ))
              ) : (
                <p className="text-sm text-brand-muted">
                  No requests waiting.
                </p>
              )}
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-brand-dark">
                History ({data?.history.length ?? 0})
              </h3>
              {data?.history.length ? (
                data.history.map((request) => (
                  <DpeRequestCard
                    key={request.id}
                    request={request}
                    leagueId={leagueId}
                    canDecide={false}
                  />
                ))
              ) : (
                <p className="text-sm text-brand-muted">No decisions yet.</p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
