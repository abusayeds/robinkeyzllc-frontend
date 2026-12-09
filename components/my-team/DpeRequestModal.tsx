"use client";

import { useState } from "react";
import { FiAlertTriangle, FiX } from "react-icons/fi";
import {
  useDpePreviewQuery,
  useRequestDpeMutation,
} from "@/lib/store/api/endpoints/dpeApi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import { money } from "@/lib/money";
import { useEscape } from "./contract-actions/ActionDialog";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const today = () => new Date().toISOString().slice(0, 10);

/**
 * V6 3.8 — Apply for Disabled Player Exception. The request goes to the
 * commissioner (Part 4), who approves or denies it.
 */
export default function DpeRequestModal({
  leagueId,
  teamId,
  player,
  onClose,
}: {
  leagueId: number;
  teamId: number;
  player: {
    leaguePlayerId: number;
    name: string;
    injury: { status: string; description?: string | null } | null;
  };
  onClose: () => void;
}) {
  useEscape(onClose);
  const { data: preview, isLoading } = useDpePreviewQuery({
    leagueId,
    teamId,
    leaguePlayerId: player.leaguePlayerId,
  });
  const [send, { isLoading: sending }] = useRequestDpeMutation();
  const [details, setDetails] = useState(player.injury?.description ?? "");
  const [injuryDate, setInjuryDate] = useState(today());
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const denied = preview?.requests.filter((r) => r.status === "denied") ?? [];

  const submit = async () => {
    setError(null);
    try {
      await send({
        leagueId,
        teamId,
        leaguePlayerId: player.leaguePlayerId,
        injuryDetails: details,
        injuryDate,
      }).unwrap();
      setSent(true);
    } catch (e) {
      setError(getApiErrorMessage(e, "The request could not be sent."));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-brand-dark/60 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dpe-title"
      onMouseDown={onClose}
    >
      <div
        data-testid="dpe-modal"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-brand-border px-5 py-4">
          <div>
            <h2 id="dpe-title" className="text-base font-bold text-brand-dark">
              Apply for Disabled Player Exception
            </h2>
            <p className="text-xs text-brand-muted">{player.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-brand-muted hover:bg-brand-soft"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        {sent ? (
          <div className="space-y-3 px-5 py-6 text-sm">
            <p className="font-semibold text-brand-dark">
              Request sent to the commissioner.
            </p>
            <p className="text-brand-muted">
              You&apos;ll get a notification when it is approved or denied.
              Until then the menu shows &quot;Request pending&quot;.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white hover:bg-brand-cta-dark"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 px-5 py-4 text-sm">
            {isLoading || !preview ? (
              <p className="text-brand-muted">Loading…</p>
            ) : (
              <div className="rounded-lg bg-brand-soft/60 px-4 py-3 text-xs">
                <p className="text-brand-muted">Exception if approved</p>
                <p className="text-lg font-bold text-brand-dark">
                  {money(preview.amount)}
                </p>
                <p className="text-brand-muted">
                  The lesser of 50% of his {money(preview.playerSalary)} salary
                  or the {money(preview.nonTaxpayerMle)} Non-Taxpayer MLE.
                  Apply by {day(preview.applicationDeadline)}; an approved
                  exception can be used until {day(preview.useDeadline)} to
                  sign one player to a one-year contract.
                </p>
              </div>
            )}

            {player.injury ? (
              <p className="text-xs text-brand-muted">
                Injury report: <strong>{player.injury.status}</strong>
                {player.injury.description ? ` · ${player.injury.description}` : ""}
              </p>
            ) : null}

            {denied.length > 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                An earlier request was denied
                {denied[0].note ? ` (“${denied[0].note}”)` : ""}. You can ask
                again only for a new injury, one after{" "}
                {day(denied[0].injuryDate)}.
              </div>
            ) : null}

            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
                Injury details
              </span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="What happened, and why he will miss the rest of the regular season"
                className="mt-1 w-full rounded-lg border border-brand-border px-3 py-2 text-sm outline-none focus:border-brand-cta"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
                Date of injury
              </span>
              <input
                type="date"
                value={injuryDate}
                max={today()}
                onChange={(e) => setInjuryDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-brand-border px-3 py-2 text-sm outline-none focus:border-brand-cta"
              />
            </label>

            {error ? (
              <p className="flex items-start gap-1.5 text-xs text-red-600">
                <FiAlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-brand-border pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-soft"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending || details.trim().length < 3 || !injuryDate}
                onClick={() => void submit()}
                className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white hover:bg-brand-cta-dark disabled:opacity-60"
              >
                Send request
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
