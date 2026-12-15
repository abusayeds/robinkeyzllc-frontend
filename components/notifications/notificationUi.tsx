"use client";

import { useRouter } from "next/navigation";
import { FiBell, FiInbox, FiMail, FiRepeat, FiShield, FiUserPlus, FiClipboard } from "react-icons/fi";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { setRole } from "@/lib/store/features/authSlice";
import { setActiveLeague } from "@/lib/store/features/activeLeagueSlice";
import {
  useMarkNotificationReadMutation,
  useMyLeaguesQuery,
  type AppNotification,
  type NotificationType,
} from "@/lib/store/api";

/** V6 (App fixes, Notifications item 7): one icon and label per kind. */
export const TYPE_STYLE: Record<NotificationType, { icon: typeof FiBell; tone: string; label: string }> = {
  freeAgency: { icon: FiUserPlus, tone: "bg-brand-cta/15 text-brand-cta-dark", label: "Free agency" },
  tradeProposal: { icon: FiRepeat, tone: "bg-blue-50 text-blue-600", label: "Trades" },
  waiverResult: { icon: FiInbox, tone: "bg-orange-50 text-orange-600", label: "Waivers" },
  announcement: { icon: FiShield, tone: "bg-amber-50 text-amber-700", label: "Commissioner" },
  system: { icon: FiShield, tone: "bg-amber-50 text-amber-700", label: "Commissioner" },
  leagueInvite: { icon: FiMail, tone: "bg-violet-50 text-violet-600", label: "Invite" },
  lineupReminder: { icon: FiClipboard, tone: "bg-brand-soft text-brand-dark", label: "Lineup" },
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
      if (league) {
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
    }
    if (link) {
      onOpened?.();
      router.push(link);
    }
  };
}

/** One notification: type icon, message, type and time, unread dot and tint. */
export function NotificationRow({
  n,
  onOpen,
  compact = false,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
  compact?: boolean;
}) {
  const style = TYPE_STYLE[n.type] ?? TYPE_STYLE.system;
  const Icon = style.icon;
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-brand-soft/70 ${
        n.unread ? "bg-brand-cta/[0.07]" : ""
      }`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.tone}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-brand-dark">{n.title}</span>
        <span className={`mt-0.5 block text-xs text-brand-dark/80 ${compact ? "truncate" : ""}`}>{n.detail}</span>
        <span className="mt-1 block text-[11px] text-brand-muted">
          {style.label} · {timeAgo(n.createdAt)}
        </span>
      </span>
      {n.unread ? <span aria-label="Unread" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-cta" /> : null}
    </button>
  );
}
