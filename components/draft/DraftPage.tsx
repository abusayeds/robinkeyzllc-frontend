"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSetupMode } from "@/lib/useSetupMode";
import RookieDraft from "./RookieDraft";
import StartupDraft from "./StartupDraft";

const TABS = ["Rookie Draft", "Startup Draft"] as const;
type Tab = (typeof TABS)[number];

const TAB_ROUTE: Record<Tab, string> = {
  "Rookie Draft": "/league/draft/rookie",
  "Startup Draft": "/league/draft/startup",
};

export default function DraftPage({
  initialTab = "Rookie Draft",
  syncRoute = false,
}: {
  initialTab?: Tab;
  syncRoute?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  // V8 item 9: an import league has no startup draft, so the tab is gone and
  // its address opens the Rookie Draft instead.
  const setupMode = useSetupMode();
  const isImport = setupMode === "import";
  const tabs = isImport ? TABS.filter((t) => t !== "Startup Draft") : TABS;
  const shown: Tab = isImport ? "Rookie Draft" : tab;

  useEffect(() => {
    if (isImport && syncRoute && initialTab === "Startup Draft") {
      router.replace(TAB_ROUTE["Rookie Draft"]);
    }
  }, [isImport, syncRoute, initialTab, router]);

  function selectTab(next: Tab) {
    setTab(next);
    if (syncRoute) router.push(TAB_ROUTE[next]);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">Draft</h1>
        <p className="text-sm text-brand-muted">
          {isImport
            ? "Rookie draft board, clock, and pick queue."
            : "Rookie and startup draft boards, clock, and pick queue."}
        </p>
      </div>

      <div className="flex gap-1 rounded-lg border border-brand-border p-0.5">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => selectTab(item)}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${
              shown === item
                ? "bg-brand-cta text-white"
                : "text-brand-muted hover:text-brand-dark"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {shown === "Rookie Draft" ? (
        <RookieDraft />
      ) : setupMode === null ? null : (
        <StartupDraft />
      )}
    </div>
  );
}
