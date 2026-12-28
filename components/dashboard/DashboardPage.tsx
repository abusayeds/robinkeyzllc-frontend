"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiCalendar,
  FiFileText,
  FiInfo,
  FiRepeat,
  FiLayers,
  FiUserPlus,
  FiUserMinus,
} from "react-icons/fi";
import { Card, CardHeader } from "@/components/ui/Card";
import TeamLogo from "@/components/ui/TeamLogo";
import StandingsModal from "./StandingsModal";
import NotificationsCard from "@/components/notifications/NotificationsCard";
import LeagueFinancesCard from "./LeagueFinancesCard";
import RecentNewsCard from "./RecentNewsCard";
import {
  PHASE_COLOR,
  PHASE_LABEL,
} from "@/lib/store/api/endpoints/calendarApi";
import {
  useTeamDashboardQuery,
  type ActivityItem,
  type AttentionItem,
  type AttentionSeverity,
  type DashboardEvent,
} from "@/lib/store/api/endpoints/dashboardApi";
import { useMyLeaguesQuery } from "@/lib/store/api/endpoints/leagueApi";
import { useLeagueStandingsQuery } from "@/lib/store/api/endpoints/standingsApi";
import { useAppSelector } from "@/lib/store/hooks";

const seasonLabel = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** "3 days ago" for the activity list, which is about recency, not dates. */
const timeAgo = (value: string) => {
  const diff = Date.now() - new Date(value).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days >= 30) return `${Math.floor(days / 30)}mo ago`;
  if (days >= 1) return `${days}d ago`;
  const hours = Math.floor(diff / 3_600_000);
  if (hours >= 1) return `${hours}h ago`;
  return "just now";
};

const eventDate = (event: DashboardEvent) => {
  if (event.displayLabel) return event.displayLabel;
  const start = formatDate(event.startDate);
  return event.endDate ? `${start} – ${formatDate(event.endDate)}` : start;
};

const SEVERITY_STYLE: Record<
  AttentionSeverity,
  { box: string; icon: React.ReactNode }
> = {
  action: {
    box: "border-red-200 bg-red-50 text-red-700",
    icon: <FiAlertTriangle className="h-4 w-4" />,
  },
  warning: {
    box: "border-amber-200 bg-amber-50 text-amber-700",
    icon: <FiAlertTriangle className="h-4 w-4" />,
  },
  info: {
    box: "border-brand-border bg-brand-soft/50 text-brand-dark",
    icon: <FiInfo className="h-4 w-4" />,
  },
};

/**
 * What only this owner can clear.
 *
 * Shown when there is something and dropped entirely when there is not: a card
 * reading "nothing needs your attention" is noise on a page opened every day.
 */
function Attention({ items }: { items: AttentionItem[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const style = SEVERITY_STYLE[item.severity];
        return (
          <Link
            key={item.kind}
            href={item.href}
            className={`flex items-start gap-3 rounded-xl border p-4 transition hover:shadow-card ${style.box}`}
          >
            <span className="mt-0.5 shrink-0">{style.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="mt-0.5 block text-xs opacity-80">
                {item.detail}
              </span>
            </span>
            <FiArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 opacity-60" />
          </Link>
        );
      })}
    </div>
  );
}

const ACTIVITY_ICON: Record<ActivityItem["type"], React.ReactNode> = {
  "Trade Accepted": <FiRepeat className="h-4 w-4" />,
  "Draft Pick Traded": <FiLayers className="h-4 w-4" />,
  "Player Signed": <FiUserPlus className="h-4 w-4" />,
  "Free Agent Signed": <FiUserPlus className="h-4 w-4" />,
  "Extension Signed": <FiUserPlus className="h-4 w-4" />,
  "Player Waived": <FiUserMinus className="h-4 w-4" />,
  "Player Drafted": <FiLayers className="h-4 w-4" />,
  "Option Exercised": <FiFileText className="h-4 w-4" />,
  "Option Declined": <FiFileText className="h-4 w-4" />,
  "Qualifying Offer": <FiFileText className="h-4 w-4" />,
};

export default function DashboardPage() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;

  const { data: memberships = [] } = useMyLeaguesQuery(undefined, {
    skip: !leagueId,
  });
  const myTeamId = useMemo(
    () =>
      memberships.find((league) => league.id === leagueId)?.team?.id ?? null,
    [memberships, leagueId],
  );

  const { data, isLoading } = useTeamDashboardQuery(
    { leagueId: leagueId as number, teamId: myTeamId as number },
    { skip: !leagueId || !myTeamId },
  );

  // The record and this week's matchups come from the scoring engine, which
  // is a league-wide thing rather than a team one — hence two more queries
  // rather than more fields on the dashboard payload.
  const { data: table } = useLeagueStandingsQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId },
  );

  // V7 item 10 — the record on the League Overview card follows the team it
  // shows; tapping it opens that team's record, as the Record card did.
  const [recordTeamId, setRecordTeamId] = useState<number | null>(null);
  const recordRow = useMemo(
    () => table?.standings.find((row) => row.id === recordTeamId) ?? null,
    [table, recordTeamId],
  );
  const recordRank = useMemo(() => {
    const index = (table?.standings ?? []).findIndex(
      (row) => row.id === recordTeamId,
    );
    return index < 0 ? null : index + 1;
  }, [table, recordTeamId]);

  // Rank within the conference, which the record modal shows beside the
  // overall one. The table is already in rank order, so position in the
  // filtered list is the answer.
  const recordConferenceRank = useMemo(() => {
    if (!recordRow) return null;
    const index = (table?.standings ?? [])
      .filter((row) => row.conference === recordRow.conference)
      .findIndex((row) => row.id === recordTeamId);
    return index < 0 ? null : index + 1;
  }, [table, recordRow, recordTeamId]);

  if (!leagueId) {
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
        <p className="text-sm font-semibold text-brand-dark">
          No league selected
        </p>
        <p className="mt-1 text-xs text-brand-muted">
          Open a league from Avora Home to see your front office.
        </p>
      </div>
    );
  }

  // A commissioner without a franchise, or a member who has not been assigned
  // one yet. There is no team to show rather than an empty one.
  if (!myTeamId && memberships.length > 0) {
    return (
      <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
        <p className="text-sm font-semibold text-brand-dark">
          You do not hold a team in this league
        </p>
        <p className="mt-1 text-xs text-brand-muted">
          Ask the commissioner to assign you one, and this page becomes your
          front office.
        </p>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <p className="text-sm text-brand-muted">Loading your front office…</p>
    );
  }

  const { team, attention, upcoming, activity } = data;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <TeamLogo name={team.name} src={team.logo} className="h-11 w-11" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-brand-dark sm:text-3xl">
            {team.name} Front Office
          </h1>
          <p className="text-xs text-brand-muted">
            {team.abbr} · {seasonLabel(data.seasonStartYear)} ·{" "}
            {data.league.name}
          </p>
        </div>
      </div>

      {/* V7 item 10 — League Overview at the top: the record, roster and
          cap tiles moved into it. Notifications and Recent news beside it. */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <LeagueFinancesCard
          leagueId={leagueId}
          myTeamId={team.id}
          standings={table?.standings ?? []}
          onRecordClick={(teamId) => setRecordTeamId(teamId)}
        />
        <div className="space-y-5">
          <NotificationsCard leagueId={leagueId} />
          <RecentNewsCard leagueId={leagueId} />
        </div>
      </div>

      {attention.length > 0 ? <Attention items={attention} /> : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="League Calendar" />
          {upcoming.length === 0 ? (
            <p className="text-sm text-brand-muted">
              The commissioner has not put any dates on the calendar.
            </p>
          ) : (
            <ul className="divide-y divide-brand-border">
              {upcoming.map((event) => (
                <li
                  key={event.id}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 shrink-0 text-brand-muted">
                      <FiCalendar className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-brand-dark">
                        {event.title}
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${PHASE_COLOR[event.phase]}`}
                      >
                        {PHASE_LABEL[event.phase]}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-brand-muted">
                    {eventDate(event)}
                    {event.isApproximate ? " (approx.)" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Draft Assets" href="/my-team/draft-picks" />
          {data.draftAssets.total === 0 ? (
            <p className="text-sm text-brand-muted">
              No picks on the books. The commissioner generates them from Draft
              Picks.
            </p>
          ) : (
            <ul className="divide-y divide-brand-border">
              {data.draftAssets.byYear.map((year) => (
                <li
                  key={year.seasonStartYear}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <span className="font-medium text-brand-dark">
                    {year.seasonStartYear}
                  </span>
                  <span className="text-brand-muted">
                    {[
                      year.firstRound > 0 ? `${year.firstRound} × 1st` : null,
                      year.secondRound > 0 ? `${year.secondRound} × 2nd` : null,
                      year.viaTrade > 0 ? `${year.viaTrade} via trade` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent Transactions" />
          {activity.length === 0 ? (
            <p className="text-sm text-brand-muted">
              Nothing has moved yet. Trades, signings and pick movements show up
              here.
            </p>
          ) : (
            <ul className="space-y-3">
              {activity.map((item) => (
                <li key={item.id} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-dark">
                    {ACTIVITY_ICON[item.type]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-brand-dark">
                        {item.type}
                        {item.teams ? (
                          <span className="font-normal text-brand-muted">
                            {" "}
                            — {item.teams}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-xs text-brand-muted">
                        {timeAgo(item.date)}
                      </span>
                    </div>
                    {item.description ? (
                      <p className="mt-0.5 text-xs text-brand-muted">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <StandingsModal
        open={recordTeamId !== null}
        leagueId={data.league.id}
        leagueName={data.league.name}
        team={recordRow}
        rank={recordRank}
        conferenceRank={recordConferenceRank}
        onClose={() => setRecordTeamId(null)}
      />
    </div>
  );
}
