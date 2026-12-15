"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IoIosNotificationsOutline } from "react-icons/io";
import { useAppSelector } from "@/lib/store/hooks";
import { useUnreadNotificationCountQuery } from "@/lib/store/api";

/**
 * V6 (App fixes, Notifications item 7): the bell shows a dot when anything
 * is unread in any league, and opens the notifications screen.
 */
export default function NotificationsMenu() {
  const pathname = usePathname();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const user = useAppSelector((s) => s.auth.user);
  // The demo sign-in stores a token with no user, so nothing is asked for
  // until a real account is present.
  const enabled = isAuthenticated && Boolean(user);

  const { data: unread } = useUnreadNotificationCountQuery(undefined, {
    skip: !enabled,
    pollingInterval: 60_000,
  });
  const unreadCount = unread?.unreadCount ?? 0;
  const here = pathname === "/notifications";

  return (
    <Link
      href="/notifications"
      aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
      aria-current={here ? "page" : undefined}
      className={`relative rounded-full border border-white/15 p-2 text-white/80 transition hover:bg-white/10 hover:text-white ${
        here ? "bg-white/10 text-white" : ""
      }`}
    >
      <IoIosNotificationsOutline className="h-5 w-5" />
      {unreadCount > 0 ? (
        <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-brand-forest bg-brand-accent" />
      ) : null}
    </Link>
  );
}
