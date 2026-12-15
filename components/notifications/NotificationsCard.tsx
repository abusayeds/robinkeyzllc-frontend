"use client";

import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import { Card } from "@/components/ui/Card";
import { useNotificationsQuery, useUnreadNotificationCountQuery } from "@/lib/store/api";
import { NotificationRow, useOpenNotification } from "./notificationUi";

/**
 * V6 (Notifications item 5, Dashboard item 3): this league's newest unread
 * notifications, up to two, with an "N new" count and "See all".
 */
export default function NotificationsCard({ leagueId }: { leagueId: number }) {
  const { data } = useNotificationsQuery({ leagueId, unreadOnly: true, limit: 2 });
  const { data: count } = useUnreadNotificationCountQuery({ leagueId });
  const open = useOpenNotification();
  const items = data?.items ?? [];
  const unread = count?.unreadCount ?? 0;

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-brand-dark">
          Your notifications
          {unread > 0 ? (
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-dark">{unread} new</span>
          ) : null}
        </h2>
        <Link
          href="/notifications"
          className="flex items-center gap-1 text-xs font-medium text-brand-cta hover:text-brand-cta-dark"
        >
          See all <FiArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-brand-muted">You’re all caught up.</p>
      ) : (
        <ul className="divide-y divide-brand-border border-t border-brand-border">
          {items.map((n) => (
            <li key={n.id}>
              <NotificationRow n={n} onOpen={open} dashboard />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
