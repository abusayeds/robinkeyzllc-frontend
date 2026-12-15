"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiChevronDown, FiChevronLeft, FiChevronUp } from "react-icons/fi";
import TeamLogo from "@/components/ui/TeamLogo";
import { useAppSelector } from "@/lib/store/hooks";
import { useHydrated } from "@/lib/useHydrated";
import {
  getApiErrorMessage,
  useMarkAllNotificationsReadMutation,
  useMyLeaguesQuery,
  useNotificationsQuery,
  useUnreadByLeagueQuery,
  type ApiLeague,
  type AppNotification,
} from "@/lib/store/api";
import { NotificationRow, useOpenNotification } from "./notificationUi";

/** The API's largest page; the PDF shows no paging on this screen. */
const MAX = 50;

/**
 * V6 notifications screen (App fixes, Notifications, PDF pages 28–30):
 * This league and All leagues tabs with unread counts; All leagues has one
 * collapsible section per league and league chips that filter to one.
 */
export default function NotificationsPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const active = useAppSelector((s) => s.activeLeague.current);
  const [tab, setTab] = useState<"league" | "all">("league");
  const [chip, setChip] = useState<number | "all">("all");

  // Without a league picked, This league has nothing to show.
  useEffect(() => {
    if (hydrated && !active) setTab("all");
  }, [hydrated, active]);

  const { data: leagues = [] } = useMyLeaguesQuery();
  const { data: counts = [] } = useUnreadByLeagueQuery();
  const [markAll, { isLoading: marking }] = useMarkAllNotificationsReadMutation();
  const open = useOpenNotification();

  const unreadFor = (id: number | null) => counts.find((c) => c.leagueId === id)?.unread ?? 0;
  const allUnread = counts.reduce((t, c) => t + c.unread, 0);
  const leagueUnread = active ? unreadFor(active.id) : 0;
  // "Mark all read" clears the tab being viewed (and the chip picked on it).
  const scope = tab === "league" ? active?.id : chip === "all" ? undefined : chip;
  const scopeUnread = tab === "league" ? leagueUnread : chip === "all" ? allUnread : unreadFor(chip);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* PDF page 29: back, the title, and "Mark all read" on one row. */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Back"
            onClick={() => router.back()}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-border bg-white text-brand-dark hover:bg-brand-soft"
          >
            <FiChevronLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-bold text-brand-dark">Notifications</h1>
        </div>
        <button
          type="button"
          disabled={marking || scopeUnread === 0}
          onClick={() => markAll(scope ? { leagueId: scope } : undefined)}
          className="text-sm font-semibold text-brand-cta-dark hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40"
        >
          {marking ? "Marking…" : "Mark all read"}
        </button>
      </div>

      <div className="grid grid-cols-2 rounded-xl border border-brand-border bg-white p-1" role="tablist">
        {(
          [
            ["league", "This league", leagueUnread],
            ["all", "All leagues", allUnread],
          ] as const
        ).map(([k, label, n]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            disabled={k === "league" && !active}
            onClick={() => setTab(k)}
            className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-40 ${
              tab === k ? "bg-brand-forest text-white" : "text-brand-dark hover:bg-brand-soft"
            }`}
          >
            {label}
            {n > 0 ? (
              <span
                className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${
                  tab === k ? "bg-brand-accent text-brand-dark" : "bg-brand-soft text-brand-dark"
                }`}
              >
                {n}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "all" && leagues.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Chip on={chip === "all"} onClick={() => setChip("all")}>
            All
          </Chip>
          {leagues.map((l) => (
            <Chip key={l.id} on={chip === l.id} onClick={() => setChip(l.id)}>
              <TeamLogo name={l.name} src={l.logo} className="h-5 w-5" rounded="rounded-full" />
              <span className="max-w-[10rem] truncate">{l.name}</span>
              {unreadFor(l.id) > 0 ? (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-dark px-1 text-[10px] font-bold text-white">
                  {unreadFor(l.id)}
                </span>
              ) : null}
            </Chip>
          ))}
        </div>
      ) : null}

      {!hydrated ? null : tab === "league" ? (
        active ? <PlainList leagueId={active.id} onOpen={open} /> : null
      ) : chip === "all" ? (
        <AllLeagues leagues={leagues} unreadFor={unreadFor} onOpen={open} />
      ) : (
        <LeagueSection
          league={leagues.find((l) => l.id === chip)}
          leagueId={chip}
          unread={unreadFor(chip)}
          onOpen={open}
          full
        />
      )}
    </div>
  );
}

/** This league: one list, newest first. */
function PlainList({ leagueId, onOpen }: { leagueId: number; onOpen: (n: AppNotification) => void }) {
  const { data, isFetching, isError, error } = useNotificationsQuery({ leagueId, limit: MAX, page: 1 });
  const items = data?.items ?? [];
  if (isError) return <ErrorBox error={error} />;
  if (items.length === 0) return <Empty loading={isFetching} />;
  return (
    <ul className="divide-y divide-brand-border overflow-hidden rounded-xl border border-brand-border bg-white">
      {items.map((n) => (
        <li key={n.id}>
          <NotificationRow n={n} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

function AllLeagues({
  leagues,
  unreadFor,
  onOpen,
}: {
  leagues: ApiLeague[];
  unreadFor: (id: number | null) => number;
  onOpen: (n: AppNotification) => void;
}) {
  if (leagues.length === 0) return <Empty loading={false} />;
  return (
    <>
      {leagues.map((l) => (
        <LeagueSection
          key={l.id}
          league={l}
          leagueId={l.id}
          unread={unreadFor(l.id)}
          onOpen={onOpen}
        />
      ))}
    </>
  );
}

/**
 * One league's section: logo, name, the user's team and "N new"; a tap on
 * the header collapses it.
 */
function LeagueSection({
  league,
  leagueId,
  unread,
  onOpen,
  full = false,
}: {
  league: ApiLeague | undefined;
  leagueId: number;
  unread: number;
  onOpen: (n: AppNotification) => void;
  full?: boolean;
}) {
  const [shut, setShut] = useState(false);
  const { data, isFetching, isError, error } = useNotificationsQuery({ leagueId, limit: MAX, page: 1 });
  const items = data?.items ?? [];
  // A league with nothing in it doesn't need a section on All leagues.
  if (!full && !isFetching && !isError && items.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-brand-border bg-white">
      <button
        type="button"
        onClick={() => setShut((s) => !s)}
        aria-expanded={!shut}
        className="flex w-full items-center gap-3 bg-brand-soft/60 px-4 py-3 text-left"
      >
        <TeamLogo name={league?.name ?? "League"} src={league?.logo} className="h-9 w-9" rounded="rounded-full" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-brand-dark">{league?.name ?? "League"}</span>
          <span className="block truncate text-xs text-brand-muted">{league?.team?.name ?? "Commissioner"}</span>
        </span>
        {unread > 0 ? (
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-dark">
            {unread} new
          </span>
        ) : null}
        {shut ? (
          <FiChevronDown className="shrink-0 text-brand-muted" />
        ) : (
          <FiChevronUp className="shrink-0 text-brand-muted" />
        )}
      </button>
      {shut ? null : isError ? (
        <div className="p-3">
          <ErrorBox error={error} />
        </div>
      ) : items.length === 0 ? (
        <p className="border-t border-brand-border px-4 py-6 text-center text-sm text-brand-muted">
          {isFetching ? "Loading…" : "No notifications in this league."}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-brand-border border-t border-brand-border">
            {items.map((n) => (
              <li key={n.id}>
                <NotificationRow n={n} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        on
          ? "border-brand-cta bg-brand-cta/10 text-brand-dark"
          : "border-brand-border bg-white text-brand-dark hover:bg-brand-soft"
      }`}
    >
      {children}
    </button>
  );
}

function Empty({ loading }: { loading: boolean }) {
  return (
    <div className="rounded-xl border border-brand-border bg-white px-4 py-12 text-center text-sm text-brand-muted">
      {loading ? "Loading…" : "No notifications yet."}
    </div>
  );
}

function ErrorBox({ error }: { error: unknown }) {
  return (
    <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      {getApiErrorMessage(error, "Could not load notifications.")}
    </p>
  );
}
