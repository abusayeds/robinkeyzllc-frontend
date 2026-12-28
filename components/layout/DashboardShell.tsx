"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { setContractsViewTeamId } from "@/lib/store/features/uiSlice";
import { useHydrated } from "@/lib/useHydrated";
import Sidebar from "./Sidebar";
import Header from "./Header";
import MobileBottomNav from "./MobileBottomNav";
import MobileBottomNavCommissioner from "./MobileBottomNavCommissioner";
import IosHomeScreenPrompt from "@/components/push/IosHomeScreenPrompt";
import { useLeagueFromLink } from "./useLeagueFromLink";

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const role = useAppSelector((state) => state.auth.role);
  const adminViewingLeague = useAppSelector(
    (state) => state.platform.adminViewingLeague
  );
  // Same reason as in Sidebar: the role comes from localStorage, so the server
  // render has to stay role-neutral.
  const hydrated = useHydrated();

  // V6 (Navigation item 3): Contracts shows another team only when it was
  // opened for that team (Teams page, search, League finances). Leaving the
  // Contracts and Draft Picks tabs forgets it, so opening Contracts from
  // anywhere else always shows the user's own team.
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (pathname !== "/my-team/contracts" && pathname !== "/my-team/draft-picks") {
      dispatch(setContractsViewTeamId(null));
    }
  }, [pathname, dispatch]);
  // V8 item 8: a tapped push carries ?league=ID; the page waits until the
  // app has moved into that league.
  const switchingLeague = useLeagueFromLink();
  const isOwner = hydrated && role === "owner";
  const isCommissioner =
    hydrated &&
    (role === "commissioner" || (role === "admin" && !!adminViewingLeague));

  return (
    <div className="flex h-screen overflow-hidden bg-brand-soft">
      <IosHomeScreenPrompt />
      <Sidebar
        open={navOpen}
        onClose={() => setNavOpen(false)}
        hideMobileDrawer={isOwner}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          onOpenMenu={() => setNavOpen(true)}
          hideMenuButton={isOwner}
        />
        <main
          className={`flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 ${
            isOwner || isCommissioner ? "pb-24 lg:pb-8" : ""
          }`}
        >
          {/* Every page in here reads the league and role saved in
              localStorage, which the server render cannot see, so the page
              is drawn once the browser has it. Rendering it on the server
              too was the "Hydration failed" error on every league page. */}
          {hydrated && !switchingLeague ? children : null}
        </main>
      </div>
      {isOwner ? <MobileBottomNav /> : null}
      {isCommissioner ? <MobileBottomNavCommissioner /> : null}
    </div>
  );
}
