"use client";

import { useState } from "react";
import { FiArrowDown, FiArrowUp } from "react-icons/fi";
import {
  useDfaGroupsQuery,
  useDfaReorderGroupsMutation,
  useDfaUngroupMutation,
  useDfaUpdateGroupMutation,
  type Group,
} from "@/lib/store/api/endpoints/dfaApi";
import { ErrorBanner, StatusPill, btn, dateTime, errorText, money } from "./shared";

/**
 * §5 either/or groups: up to 3 offers to different players on one funding
 * source; the group holds only its largest Year 1. First to accept, or
 * Priority (a lower-ranked player who's ready waits up to 12 hours for the
 * team's answer). Groups have a priority order of their own.
 */
export default function GroupsTab({ leagueId, teamId }: { leagueId: number; teamId: number }) {
  const { data: groups = [], isLoading } = useDfaGroupsQuery({ leagueId, teamId });
  const [update] = useDfaUpdateGroupMutation();
  const [reorder] = useDfaReorderGroupsMutation();
  const [ungroup] = useDfaUngroupMutation();
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e, "Couldn’t update the group."));
    }
  };

  const move = (i: number, d: -1 | 1) => {
    const ids = groups.map((g) => g.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void run(() => reorder({ leagueId, teamId, order: ids }).unwrap());
  };

  const moveOffer = (g: Group, i: number, d: -1 | 1) => {
    const ids = g.offers.map((o) => o.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void run(() => update({ leagueId, teamId, groupId: g.id, patch: { order: ids } }).unwrap());
  };

  if (isLoading) return <p className="text-sm text-brand-muted">Loading…</p>;
  if (!groups.length)
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center text-sm text-brand-muted shadow-card">
        No either/or groups. Start one from the offer screen.
      </div>
    );

  return (
    <div className="space-y-3">
      <ErrorBanner message={error} />
      {groups.map((g, i) => (
        <div key={g.id} className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-brand-dark">
                Group {i + 1} · {g.fundingLabel}
              </p>
              <p className="text-xs text-brand-muted">Holds {money(g.hold)} (the largest Year 1)</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                className="rounded-lg border border-brand-border px-2 py-1 text-sm"
                value={g.mode}
                onChange={(e) =>
                  void run(() => update({ leagueId, teamId, groupId: g.id, patch: { mode: e.target.value as Group["mode"] } }).unwrap())
                }
              >
                <option value="firstToAccept">First to accept</option>
                <option value="priority">Priority</option>
              </select>
              {g.mode === "priority" ? (
                <select
                  className="rounded-lg border border-brand-border px-2 py-1 text-sm"
                  value={g.timeoutDefault}
                  onChange={(e) =>
                    void run(() =>
                      update({ leagueId, teamId, groupId: g.id, patch: { timeoutDefault: e.target.value as "confirm" | "pass" } }).unwrap(),
                    )
                  }
                >
                  <option value="confirm">No answer: confirm</option>
                  <option value="pass">No answer: pass</option>
                </select>
              ) : null}
              <button type="button" className={btn.small} aria-label="Move group up" onClick={() => move(i, -1)}>
                <FiArrowUp />
              </button>
              <button type="button" className={btn.small} aria-label="Move group down" onClick={() => move(i, 1)}>
                <FiArrowDown />
              </button>
            </div>
          </div>
          {g.pendingOfferId ? (
            <p className="mt-2 text-xs text-amber-700">Waiting for your answer until {dateTime(g.pendingDeadline)} (My Offers tab).</p>
          ) : null}
          <ol className="mt-3 space-y-1">
            {g.offers.map((o, j) => (
              <li key={o.id} className="flex items-center justify-between gap-2 text-sm">
                <span>
                  {g.mode === "priority" ? `${j + 1}. ` : ""}
                  {o.name} · {money(o.year1)} Year 1 <StatusPill status={o.status} />
                </span>
                <span className="flex gap-1">
                  {g.mode === "priority" ? (
                    <>
                      <button type="button" className={btn.small} aria-label="Up" onClick={() => moveOffer(g, j, -1)}>
                        <FiArrowUp />
                      </button>
                      <button type="button" className={btn.small} aria-label="Down" onClick={() => moveOffer(g, j, 1)}>
                        <FiArrowDown />
                      </button>
                    </>
                  ) : null}
                  <button type="button" className={btn.small} onClick={() => void run(() => ungroup({ leagueId, teamId, offerId: o.id }).unwrap())}>
                    Remove from group
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
