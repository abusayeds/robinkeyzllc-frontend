"use client";

import { useRouter } from "next/navigation";
import { FiBell, FiClipboard, FiEdit2, FiInbox, FiMail, FiShield } from "react-icons/fi";
import { HiOutlineArrowsRightLeft } from "react-icons/hi2";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { setRole } from "@/lib/store/features/authSlice";
import { setActiveLeague } from "@/lib/store/features/activeLeagueSlice";
import {
  useMarkNotificationReadMutation,
  useMyLeaguesQuery,
  type ApiLeague,
  type AppNotification,
  type NotificationType,
} from "@/lib/store/api";
import type { AppDispatch } from "@/lib/store/store";

/** V6 (App fixes, Notifications item 7): one icon and label per kind. */
// PDF page 29: the icon sits in a plain grey circle.
export const TYPE_STYLE: Record<NotificationType, { icon: typeof FiBell; label: string }> = {
  freeAgency: { icon: FiEdit2, label: "Free agency" },
  tradeProposal: { icon: HiOutlineArrowsRightLeft, label: "Trades" },
  waiverResult: { icon: FiInbox, label: "Waivers" },
  announcement: { icon: FiShield, label: "Commissioner" },
  system: { icon: FiShield, label: "Commissioner" },
  leagueInvite: { icon: FiMail, label: "Invite" },
  lineupReminder: { icon: FiClipboard, label: "Lineup" },
};

export function timeAgo(iso: string) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.floor(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  const days = hours / 24;
  if (days < 7) return `${Math.floor(days)}d ago`;
  return new Date(iso).toLocaleDateString();
}

/** Older free agency notifications pointed at routes that don't exist. */
export function notificationLink(link: string | null): string | null {
  if (!link) return null;
  if (link === "/free-agency") return "/league/free-agency?tab=my-offers";
  if (link === "/free-agency/accepted") return "/league/free-agency?tab=accepted";
  if (link === "/free-agency/groups") return "/league/free-agency?tab=groups";
  if (link === "/free-agency/offer-sheets") return "/league/free-agency?tab=my-offers";
  return link;
}

/**
 * Moves the app into a notification's league: the league, and the role its
 * screen needs (a League Office page, or a league with no team of the user's,
 * is the commissioner's view). Also used when a push is tapped (V8 item 8).
 */
export function enterLeague(dispatch: AppDispatch, league: ApiLeague, link: string | null) {
  dispatch(
    setActiveLeague({
      id: league.id,
      name: league.name,
      logo: league.logo,
      role: league.leagueRole,
      visibility: league.visibility,
      hasTeam: Boolean(league.team),
    }),
  );
  const commissionerPage = link?.startsWith("/league-office") || !league.team;
  dispatch(setRole(commissionerPage ? "commissioner" : "owner"));
}

/**
 * V6 (item 2 and 6): opening a notification marks it read, switches the app
 * to its league when it belongs to another one, and opens its screen.
 */
export function useOpenNotification(onOpened?: () => void) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const active = useAppSelector((s) => s.activeLeague.current);
  const { data: leagues = [] } = useMyLeaguesQuery();
  const [markRead] = useMarkNotificationReadMutation();

  return (n: AppNotification) => {
    if (n.unread) markRead(n.id);
    const link = notificationLink(n.link);
    if (n.leagueId && n.leagueId !== active?.id) {
      const league = leagues.find((l) => l.id === n.leagueId);
      if (league) enterLeague(dispatch, league, link);
    }
    if (link) {
      onOpened?.();
      router.push(link);
    }
  };
}

/**
 * One notification.
 * - Screen (PDF page 29): type icon in a grey circle, title with the unread
 *   dot after it, the message, then type and time.
 * - Dashboard card (page 33, `dashboard`): no icon; the dot sits before the
 *   title.
 * Unread items have a light green background.
 */
export function NotificationRow({
  n,
  onOpen,
  dashboard = false,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
  dashboard?: boolean;
}) {
  const style = TYPE_STYLE[n.type] ?? TYPE_STYLE.system;
  const Icon = style.icon;
  const dot = <span aria-label="Unread" className="block h-2 w-2 shrink-0 rounded-full bg-brand-cta" />;
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-brand-soft/70 ${
        n.unread ? "bg-brand-cta/[0.07]" : ""
      }`}
    >
      {dashboard ? null : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
          <Icon className="h-4 w-4" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          {dashboard && n.unread ? dot : null}
          <span className="min-w-0 text-sm font-semibold text-brand-dark">{n.title}</span>
          {!dashboard && n.unread ? <span className="ml-auto">{dot}</span> : null}
        </span>
        <span className="mt-0.5 block text-xs text-brand-dark/80">{n.detail}</span>
        <span className="mt-1 block text-[11px] text-brand-muted">
          {style.label} · {timeAgo(n.createdAt)}
        </span>
      </span>
    </button>
  );
}
