"use client";

import { useState } from "react";
import { FiPause, FiPlay } from "react-icons/fi";
import {
  PHASE_LABEL,
  useDfaPauseMutation,
  useDfaResumeMutation,
  useDfaStatusQuery,
} from "@/lib/store/api/endpoints/dfaApi";
import SignedPlayersTab from "./SignedPlayersTab";
import {
  ErrorBanner,
  Notice,
  btn,
  dateTime,
  errorText,
  eventDate,
} from "./shared";

/**
 * §15 commissioner tools in a Dynamic Free Agency league. There is no live
 * view of offers (not even which players are in talks): the commissioner can
 * pause free agency, fix mistakes through the existing contract editing, and
 * after a player signs sees everything about his market in the View.
 */
export default function CommissionerDynamicFa({
  leagueId,
  canEdit,
}: {
  leagueId: number;
  canEdit: boolean;
}) {
  const { data: s } = useDfaStatusQuery(leagueId, { pollingInterval: 60_000 });
  const [pause, { isLoading: pausing }] = useDfaPauseMutation();
  const [resume, { isLoading: resuming }] = useDfaResumeMutation();
  const [error, setError] = useState<string | null>(null);

  if (!s) return <p className="text-sm text-brand-muted">Loading…</p>;

  const toggle = async () => {
    setError(null);
    try {
      if (s.paused) await resume(leagueId).unwrap();
      else await pause(leagueId).unwrap();
    } catch (e) {
      setError(errorText(e, "Couldn’t change the pause."));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-dark">
            Free Agency Management
          </h1>
          <p className="text-sm text-brand-muted">
            Dynamic Free Agency · {PHASE_LABEL[s.phase]}
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            className={s.paused ? btn.primary : btn.ghost}
            disabled={pausing || resuming}
            onClick={() => void toggle()}
          >
            <span className="inline-flex items-center gap-1.5">
              {s.paused ? <FiPlay /> : <FiPause />}{" "}
              {s.paused ? "Resume free agency" : "Pause free agency"}
            </span>
          </button>
        ) : null}
      </div>
      <ErrorBanner message={error} />
      {s.paused ? (
        <Notice tone="blue">
          Paused since {dateTime(s.pausedAt)}. Every clock is frozen (patience,
          24-hour clocks, match windows, 7-day signing windows, daily drops).
          Resuming moves every deadline forward by the paused time and notifies
          every owner.
        </Notice>
      ) : null}
      <Notice tone="blue">
        Offers are private: the player agent decides every signing, and nobody
        sees live offers. After a player signs, the View below shows every
        offer, revision, counter, score and the full reason. Fix mistakes
        through contract editing in commissioner settings.
      </Notice>
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          ["Own FA window", s.dates.ownWindowAt],
          ["Moratorium", s.dates.moratoriumAt],
          ["Free agency opens", s.dates.openAt],
          ["In-season rules", s.dates.inSeasonAt],
          ["Compliance (QO auto-sign)", s.dates.complianceAt],
          ["Closes", s.dates.closesAt],
        ].map(([label, at]) => (
          <span
            key={label}
            className="rounded-full border border-brand-border bg-white px-2.5 py-1 text-brand-muted"
          >
            {label}:{" "}
            <span className="font-medium text-brand-dark">{eventDate(at)}</span>
          </span>
        ))}
      </div>
      <h2 className="text-base font-semibold text-brand-dark">
        Signed Players
      </h2>
      <SignedPlayersTab leagueId={leagueId} />
    </div>
  );
}
