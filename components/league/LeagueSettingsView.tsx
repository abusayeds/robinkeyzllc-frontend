"use client";

import type { ReactNode } from "react";
import { useAppSelector } from "@/lib/store/hooks";
import { useLeagueCapQuery } from "@/lib/store/api/endpoints/salaryApi";
import {
  HARD_CAP_LABEL,
  getApiErrorMessage,
  useLeagueSettingsQuery,
  type CapThresholds,
} from "@/lib/store/api";
import { AverageSalaryCard } from "@/components/commissioner/SalaryCapSettingsPage";
import MinimumScaleCard from "@/components/commissioner/MinimumScaleCard";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

const THRESHOLD_ROWS: { key: keyof CapThresholds; label: string }[] = [
  { key: "salaryFloor", label: "Salary Floor (90%)" },
  { key: "luxuryTax", label: "Luxury Tax Threshold (121.5%)" },
  { key: "firstApron", label: "First Apron (126.71%)" },
  { key: "secondApron", label: "Second Apron (134.39%)" },
  { key: "maxPlayerSalary", label: "Maximum Player Salary (35%)" },
];

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-brand-border bg-white shadow-card">
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">{title}</h2>
      </div>
      <div className="divide-y divide-brand-border">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
      <span className="text-brand-muted">{label}</span>
      <span className="font-semibold text-brand-dark">{value}</span>
    </div>
  );
}

/**
 * V7 item 8 — the league's settings for every member, read-only. It reads
 * the same settings the commissioner saves on Roster Rules and Salary Cap
 * Settings, so a change shows here as soon as it is saved.
 */
export default function LeagueSettingsView() {
  const leagueId = useAppSelector((s) => s.activeLeague.current?.id);
  const {
    data: settings,
    isLoading,
    isError,
    error,
  } = useLeagueSettingsQuery(leagueId as number, { skip: !leagueId });
  const { data: leagueCap } = useLeagueCapQuery(
    { leagueId: leagueId as number },
    { skip: !leagueId },
  );

  if (!leagueId) {
    return (
      <p className="py-20 text-center text-sm text-brand-muted">
        Open a league from Avora Home to see its settings.
      </p>
    );
  }
  if (isError) {
    return (
      <p className="py-20 text-center text-sm font-medium text-red-600">
        {getApiErrorMessage(error, "Could not load the league settings.")}
      </p>
    );
  }
  if (isLoading || !settings) {
    return (
      <p className="py-20 text-center text-sm text-brand-muted">
        Loading league settings…
      </p>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <Card title="Roster Rules">
        <Row label="Min Roster Size" value={settings.roster.minRosterSize} />
        <Row label="Max Roster Size" value={settings.roster.maxRosterSize} />
        <Row label="Max Two-Way Contracts" value={settings.roster.maxTwoWay} />
      </Card>

      <Card title="Salary Cap Settings">
        <Row label="Salary Cap" value={usd(settings.salaryCap)} />
        {THRESHOLD_ROWS.map((row) => (
          <Row
            key={row.key}
            label={row.label}
            value={usd(settings.thresholds[row.key])}
          />
        ))}
      </Card>

      {leagueCap?.averageSalary ? (
        <AverageSalaryCard data={leagueCap.averageSalary} />
      ) : null}

      <Card title="Hard Cap">
        <Row label="Hard Cap" value={settings.hardCapEnabled ? "On" : "Off"} />
        {settings.hardCapEnabled ? (
          <Row
            label="Hard Cap Threshold"
            value={HARD_CAP_LABEL[settings.hardCapThreshold]}
          />
        ) : null}
      </Card>

      <MinimumScaleCard leagueId={leagueId} />
    </div>
  );
}
