"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  useLeagueStandingsQuery,
  useSetTeamRecordMutation,
  type StandingRow,
} from "@/lib/store/api/endpoints/standingsApi";
import { useLeagueTeamsQuery } from "@/lib/store/api/endpoints/teamApi";
import { useSavedFlash } from "@/lib/useSavedFlash";
import NumberField from "@/components/ui/NumberField";
import TeamLogo from "@/components/ui/TeamLogo";

type Record3 = { w: number; l: number; t: number };

const cellClass =
  "w-14 rounded-lg border border-brand-border bg-white px-2 py-1.5 text-center text-sm font-semibold text-brand-dark outline-none focus:border-brand-cta focus:ring-2 focus:ring-brand-cta/20 disabled:bg-brand-soft disabled:text-brand-muted";

const sameRecord = (a: Record3, b: Record3) =>
  a.w === b.w && a.l === b.l && a.t === b.t;

/**
 * V6 — the commissioner sets every team's record from Commissioner Settings,
 * for an owner who forgets and a team with no owner at all. It saves through
 * the same record endpoint as the Standings page, so the two never disagree.
 */
export default function StandingsEditor({
  leagueId,
  canEdit,
}: {
  leagueId: number | undefined;
  canEdit: boolean;
}) {
  const { data, isLoading, error: loadError } = useLeagueStandingsQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId },
  );
  const { data: teamList } = useLeagueTeamsQuery(leagueId as number, {
    skip: !leagueId,
  });
  const [saveRecord] = useSetTeamRecordMutation();
  const { saved: done, flash, clear } = useSavedFlash();

  const [draft, setDraft] = useState<Record<number, Record3>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Alphabetical, so a team is easy to find; the Standings page ranks them.
  const rows = useMemo<StandingRow[]>(
    () =>
      [...(data?.standings ?? [])].sort((a, b) => a.team.localeCompare(b.team)),
    [data],
  );

  const ownerOf = useMemo(() => {
    const map = new Map<number, string | null>();
    for (const team of teamList?.teams ?? []) {
      map.set(team.id, team.owner?.name ?? null);
    }
    return map;
  }, [teamList]);

  const saved = useMemo(() => {
    const map: Record<number, Record3> = {};
    for (const row of rows) map[row.id] = { w: row.w, l: row.l, t: row.t };
    return map;
  }, [rows]);

  // Start from the saved table each time it changes on the server.
  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const changed = rows.filter(
    (row) => draft[row.id] && !sameRecord(draft[row.id], saved[row.id]),
  );

  const setCell = (teamId: number, key: keyof Record3, value: number) => {
    clear();
    setDraft((d) => ({ ...d, [teamId]: { ...d[teamId], [key]: value } }));
  };

  const save = async () => {
    if (!leagueId || changed.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      // One team at a time: each save re-ranks the table, and a failure
      // should name the team it stopped at.
      for (const row of changed) {
        const next = draft[row.id];
        try {
          await saveRecord({
            leagueId,
            teamId: row.id,
            wins: next.w,
            losses: next.l,
            ties: next.t,
          }).unwrap();
        } catch (err) {
          throw new Error(
            `${row.team}: ${getApiErrorMessage(err, "the record could not be saved.")}`,
          );
        }
      }
      flash();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="standings"
      className="rounded-xl border border-brand-border bg-white shadow-card"
    >
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">Standings</h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          Enter the win-loss record for any team in the league, including teams
          with no owner. Ranks update on the{" "}
          <Link href="/league/standings" className="font-medium text-brand-cta-dark underline">
            Standings
          </Link>{" "}
          page as soon as you save.
        </p>
      </div>

      {isLoading ? (
        <p className="px-5 py-6 text-sm text-brand-muted">Loading standings…</p>
      ) : loadError ? (
        <p className="px-5 py-6 text-sm text-red-600">
          {getApiErrorMessage(loadError, "Could not load the standings.")}
        </p>
      ) : rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-brand-muted">
          This league has no teams yet.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-brand-border bg-brand-soft/60 text-left text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
                  <th className="px-5 py-2.5">Team</th>
                  <th className="px-2 py-2.5 text-center">W</th>
                  <th className="px-2 py-2.5 text-center">L</th>
                  <th className="px-2 py-2.5 text-center">T</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {rows.map((row) => {
                  const value = draft[row.id] ?? saved[row.id];
                  const owner = ownerOf.get(row.id);
                  const edited = !sameRecord(value, saved[row.id]);
                  return (
                    <tr
                      key={row.id}
                      className={edited ? "bg-brand-cta/5" : undefined}
                    >
                      <td className="px-5 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <TeamLogo name={row.team} src={row.logo} className="h-8 w-8" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-brand-dark">
                              {row.team}
                            </p>
                            <p
                              className={`truncate text-xs ${
                                owner ? "text-brand-muted" : "font-medium text-amber-600"
                              }`}
                            >
                              {owner ?? "No owner"}
                            </p>
                          </div>
                        </div>
                      </td>
                      {(["w", "l", "t"] as const).map((key) => (
                        <td key={key} className="px-2 py-2.5 text-center">
                          <NumberField
                            min={0}
                            value={value[key]}
                            disabled={!canEdit || saving}
                            onChange={(v) => setCell(row.id, key, v)}
                            className={cellClass}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {canEdit ? (
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-brand-border px-5 py-3">
              {error ? (
                <p className="mr-auto text-sm text-red-600">{error}</p>
              ) : done ? (
                <p className="mr-auto text-sm font-medium text-brand-cta-dark">
                  Standings saved.
                </p>
              ) : changed.length > 0 ? (
                <p className="mr-auto text-sm text-brand-muted">
                  {changed.length} {changed.length === 1 ? "team" : "teams"} changed
                </p>
              ) : null}
              <button
                type="button"
                disabled={changed.length === 0 || saving}
                onClick={() => {
                  setError(null);
                  setDraft(saved);
                }}
                className="rounded-lg border border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark transition hover:bg-brand-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={changed.length === 0 || saving}
                onClick={save}
                className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save standings"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
