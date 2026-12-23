"use client";

import { useMemo } from "react";
import { useAppSelector } from "@/lib/store/hooks";
import {
  PHASE_COLOR,
  PHASE_LABEL,
  formatEventDate,
  getApiErrorMessage,
  useLeagueCalendarQuery,
} from "@/lib/store/api";
import { getEventIcon } from "@/components/commissioner/LeagueCalendarPage";

/** "2026-12-23" for today on this device, to compare with event dates. */
function todayKey() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/**
 * V7 item 19 — the league calendar for every member, read-only. It reads the
 * calendar the commissioner edits, so a moved date shows here at once. Past
 * events are greyed out and the next one coming up is highlighted.
 */
export default function LeagueCalendarView() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;
  const {
    data: calendar,
    isLoading,
    isError,
    error,
  } = useLeagueCalendarQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId },
  );

  const { events, nextId } = useMemo(() => {
    const sorted = [...(calendar?.events ?? [])].sort((a, b) =>
      a.startDate.localeCompare(b.startDate),
    );
    const today = todayKey();
    const next = sorted.find((e) => e.startDate.slice(0, 10) >= today);
    return {
      events: sorted.map((e) => ({
        ...e,
        // An event with an end date is past once that day has gone by.
        isPast: (e.endDate ?? e.startDate).slice(0, 10) < today,
      })),
      nextId: next?.id ?? null,
    };
  }, [calendar]);

  if (!leagueId) {
    return (
      <p className="py-20 text-center text-sm text-brand-muted">
        Open a league from Avora Home to see its calendar.
      </p>
    );
  }
  if (isError) {
    return (
      <p className="py-20 text-center text-sm font-medium text-red-600">
        {getApiErrorMessage(error, "Could not load the calendar.")}
      </p>
    );
  }
  if (isLoading || !calendar) {
    return (
      <p className="py-20 text-center text-sm text-brand-muted">
        Loading calendar…
      </p>
    );
  }

  return (
    <div className="space-y-4 pb-12">
      <p className="text-sm text-brand-muted">
        {calendar.season} season · the dates your commissioner has set.
      </p>
      <div className="overflow-hidden rounded-xl border border-brand-border bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-brand-forest">
              <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-white">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Phase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border bg-white">
              {events.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-12 text-center text-sm text-brand-muted"
                  >
                    No dates set for {calendar.season} yet.
                  </td>
                </tr>
              ) : (
                events.map((event) => {
                  const isNext = event.id === nextId;
                  return (
                    <tr
                      key={event.id}
                      data-testid={isNext ? "calendar-next" : undefined}
                      className={
                        isNext
                          ? "bg-brand-cta/10 ring-1 ring-inset ring-brand-cta/40"
                          : event.isPast
                            ? "opacity-50"
                            : ""
                      }
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="text-sm text-brand-dark">
                          {formatEventDate(event)}
                        </span>
                        {event.time ? (
                          <span className="mt-0.5 block text-[11px] text-brand-muted">
                            {event.time}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 items-center justify-center text-brand-muted">
                            {getEventIcon(event.title)}
                          </span>
                          <span className="text-sm font-medium text-brand-dark">
                            {event.title}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase ${
                            PHASE_COLOR[event.phase]
                          }`}
                        >
                          {PHASE_LABEL[event.phase]}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
