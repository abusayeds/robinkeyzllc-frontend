"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { useMyLeaguesQuery } from "@/lib/store/api";
import { enterLeague } from "@/components/notifications/notificationUi";

/**
 * V8 item 8: a push opens its page with `?league=ID`. When that league is not
 * the one the app is in, the app moves into it first (league and role, as
 * opening a notification does), then the parameter is dropped from the URL.
 *
 * Returns true while that is still being worked out, so the page is not
 * drawn for the wrong league first.
 */
export function useLeagueFromLink() {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const activeId = useAppSelector((s) => s.activeLeague.current?.id);
  const [target, setTarget] = useState<number | null>(null);

  const { data: leagues, isError } = useMyLeaguesQuery(undefined, {
    skip: target === null,
  });

  // Read from the address bar rather than useSearchParams, which would need
  // a Suspense boundary around the whole shell.
  useEffect(() => {
    const id = Number(
      new URLSearchParams(window.location.search).get("league"),
    );
    setTarget(Number.isInteger(id) && id > 0 ? id : null);
  }, [pathname]);

  useEffect(() => {
    if (target === null || (!leagues && !isError)) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("league");
    const link = `${url.pathname}${url.search}${url.hash}`;
    const league = leagues?.find((l) => l.id === target);
    if (league && league.id !== activeId) enterLeague(dispatch, league, link);
    setTarget(null);
    router.replace(link);
  }, [target, leagues, isError, activeId, dispatch, router]);

  return target !== null;
}
