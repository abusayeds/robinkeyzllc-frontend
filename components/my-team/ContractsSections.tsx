"use client";

import { useState, type ReactNode } from "react";
import { FiChevronDown } from "react-icons/fi";
import type {
  OutlookSeason,
  PayrollOutlook,
} from "@/lib/store/api/endpoints/salaryApi";
import { TaxPillRow } from "@/components/ui/TaxHistoryPills";
import { money, shortMoney } from "@/lib/money";
import { seasonLabel, type DeadCell } from "./contractsShared";

type Key = "exceptions" | "roster" | "tax";
type Section = {
  key: Key;
  label: string;
  title: string;
  sub: string;
  /** The phone's shorter summary line. */
  mobileSub: string;
  body: ReactNode;
  mobileBody: ReactNode;
};

type Exception = OutlookSeason["exceptions"][number];

const amountOf = (one: Exception) =>
  one.amount === null
    ? "Always"
    : one.available || one.blockedBy
      ? money(one.amount)
      : `— of ${money(one.amount)}`;

const subOf = (one: Exception) =>
  one.why ??
  (one.expiresAt
    ? `One-year signing · use by ${new Date(one.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`
    : one.amount === null
      ? "Minimum contracts"
      : "Full amount available");

const EXCEPTIONS_NOTE =
  "Greyed out means not available at this payroll. Trade exceptions are listed under the player table.";

function TaxNote({ history }: { history: PayrollOutlook["taxHistory"] }) {
  const { isRepeater, oneSeasonAway, restrictions, pills } = history;
  if (isRepeater && restrictions.active) {
    return (
      <p className="text-sm text-red-600">
        Restrictions active · {money(restrictions.overBy)} over the tax line:{" "}
        {restrictions.items.join(" · ")}. Get under the tax line to lift these
        for the rest of the season.
      </p>
    );
  }
  if (isRepeater) {
    return (
      <p className="text-sm text-emerald-800">
        Restrictions lifted: you are under the tax line, so the Repeat Taxpayer
        restrictions are lifted while you stay under.
      </p>
    );
  }
  if (oneSeasonAway) {
    const thisSeasonOpen = (pills[pills.length - 1]?.status ?? null) === null;
    return (
      <p className="text-sm text-amber-700">
        One tax season away from Repeat Taxpayer: finishing over the tax line at{" "}
        {thisSeasonOpen ? "this" : "next"} season&apos;s trade deadline would
        make you one.
      </p>
    );
  }
  return (
    <p className="text-sm text-brand-dark/80">
      Measured at each trade deadline. A team becomes a Repeat Taxpayer when it
      is over the tax line at 3 of the last 4 trade deadlines.
    </p>
  );
}

/**
 * V8 item 12 — Exceptions, Roster & dead money and Tax history: closed by
 * default, one open at a time, details under the row (in place on a phone).
 */
export default function ContractsSections({
  season,
  taxHistory,
  standard,
  twoWay,
  maxRosterSize,
  maxTwoWay,
  dead,
}: {
  season: OutlookSeason;
  taxHistory: PayrollOutlook["taxHistory"] | null | undefined;
  standard: number;
  twoWay: number;
  maxRosterSize: number;
  maxTwoWay: number;
  /** Dead money charged in the selected season. */
  dead: DeadCell[];
}) {
  const [open, setOpen] = useState<Key | null>(null);
  const year = seasonLabel(season.seasonStartYear);
  const sections: Section[] = [];

  if (season.exceptions.length > 0) {
    const available = season.exceptions.filter((one) => one.available);
    const largest = available
      .filter((one) => one.amount !== null)
      .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))[0];
    sections.push({
      key: "exceptions",
      label: `Exceptions · ${year}`,
      title: `${available.length} of ${season.exceptions.length} available`,
      sub: largest
        ? `Largest: ${largest.label} ${money(largest.amount)}`
        : "None available at this payroll",
      mobileSub: `${available.length} of ${season.exceptions.length} available`,
      body: (
        <>
          <div className="grid grid-cols-5 divide-x divide-brand-border">
            {season.exceptions.map((one) => {
              const grey = !one.available;
              return (
                <div key={one.key} className="min-w-0 px-5 first:pl-0">
                  <p
                    className={`text-xs font-semibold ${grey ? "text-brand-muted/60" : "text-brand-dark"}`}
                  >
                    {one.label}
                  </p>
                  <p
                    className={`mt-0.5 text-base font-bold ${grey && !one.blockedBy ? "text-brand-muted/50" : grey ? "text-brand-muted" : "text-brand-dark"}`}
                  >
                    {amountOf(one)}
                  </p>
                  <p
                    className={`text-[11px] ${one.blockedBy ? "text-red-500" : grey ? "text-brand-muted/60" : "text-brand-muted"}`}
                  >
                    {subOf(one)}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-brand-muted">{EXCEPTIONS_NOTE}</p>
        </>
      ),
      mobileBody: (
        <>
          <ul className="divide-y divide-brand-border">
            {season.exceptions.map((one) => {
              const grey = !one.available;
              return (
                <li
                  key={one.key}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-semibold ${grey ? "text-brand-muted/60" : "text-brand-dark"}`}
                    >
                      {one.label}
                    </span>
                    <span
                      className={`block text-[11px] ${one.blockedBy ? "text-red-500" : "text-brand-muted"}`}
                    >
                      {one.available && one.amount !== null
                        ? "Full amount"
                        : subOf(one)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-sm font-bold ${grey ? "text-brand-muted/60" : "text-brand-dark"}`}
                  >
                    {amountOf(one)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="pt-1 text-[11px] text-brand-muted">
            Greyed out means not available at this payroll.
          </p>
        </>
      ),
    });
  }

  const openSpots = Math.max(0, maxRosterSize - standard);
  const deadTotal = dead.reduce((sum, row) => sum + row.amount, 0);
  const spotsBar = (
    <div className="flex gap-1">
      {Array.from({ length: maxRosterSize }, (_, index) => (
        <span
          key={index}
          className={`h-3.5 flex-1 rounded-sm ${index < standard ? "bg-[#2f8a4c]" : "bg-brand-soft"}`}
        />
      ))}
    </div>
  );
  const deadList = (
    <ul className="space-y-1">
      {dead.map((row) => (
        <li
          key={row.id}
          className="flex items-baseline justify-between gap-3 text-sm"
        >
          <span className="min-w-0 text-brand-dark">
            <span className="font-semibold">{row.name}</span>
            <span className="text-brand-muted"> · {year}</span>
          </span>
          <span className="shrink-0 font-bold text-red-600">
            {money(row.amount)}
          </span>
        </li>
      ))}
    </ul>
  );
  sections.push({
    key: "roster",
    label: "Roster & dead money",
    title: `${standard} / ${maxRosterSize} · ${openSpots} open spot${openSpots === 1 ? "" : "s"}`,
    sub: `${twoWay} of ${maxTwoWay} two-way · ${deadTotal > 0 ? `Dead money ${money(deadTotal)}` : "No dead money"}`,
    mobileSub: `${standard} / ${maxRosterSize} · ${openSpots} open${deadTotal > 0 ? ` · Dead ${shortMoney(deadTotal)}` : ""}`,
    body: (
      <div className="grid grid-cols-2 gap-8">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-muted">
            Roster spots
          </p>
          {spotsBar}
          <p className="mt-2 text-sm text-brand-dark/80">
            {standard} of {maxRosterSize} standard spots filled · {openSpots}{" "}
            open · {twoWay} of {maxTwoWay} two-way spots filled
          </p>
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-red-600">
            Dead money
          </p>
          {dead.length > 0 ? (
            deadList
          ) : (
            <p className="text-sm text-brand-muted">No dead money in {year}.</p>
          )}
        </div>
      </div>
    ),
    mobileBody: (
      <div className="space-y-3 pb-1">
        {spotsBar}
        <p className="text-xs text-brand-dark/80">
          {standard} of {maxRosterSize} filled · {openSpots} open · {twoWay} of{" "}
          {maxTwoWay} two-way
        </p>
        {dead.length > 0 ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-red-600">
              Dead money
            </p>
            <ul className="mt-1 space-y-1">
              {dead.map((row) => (
                <li
                  key={row.id}
                  className="flex items-baseline justify-between gap-3 text-sm"
                >
                  <span className="font-semibold text-brand-dark">
                    {row.name}
                  </span>
                  <span className="font-bold text-red-600">
                    {money(row.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    ),
  });

  if (taxHistory) {
    const status = taxHistory.isRepeater
      ? "Repeat Taxpayer"
      : "Not a Repeat Taxpayer";
    const pills = (
      <div className="w-full max-w-sm shrink-0">
        <TaxPillRow pills={taxHistory.pills} size="sm" />
      </div>
    );
    sections.push({
      key: "tax",
      label: "Tax history",
      title: status,
      sub: `${taxHistory.overCount} of last ${taxHistory.pills.length} seasons over the tax`,
      mobileSub: status,
      body: (
        <div className="flex items-center gap-6">
          {pills}
          <TaxNote history={taxHistory} />
        </div>
      ),
      mobileBody: (
        <div className="space-y-2 pb-1">
          {pills}
          <p className="text-xs text-brand-muted">
            {taxHistory.overCount} of last {taxHistory.pills.length} seasons
            over the tax
          </p>
          <TaxNote history={taxHistory} />
        </div>
      ),
    });
  }

  const current = sections.find((section) => section.key === open) ?? null;
  const toggle = (key: Key) => setOpen((now) => (now === key ? null : key));

  return (
    <>
      {/* Computer: three cards in a row, the open one's details under them. */}
      <div className="hidden space-y-3 lg:block">
        <div className="grid grid-cols-3 gap-3">
          {sections.map((section) => {
            const isOpen = section.key === open;
            return (
              <button
                key={section.key}
                type="button"
                onClick={() => toggle(section.key)}
                aria-expanded={isOpen}
                data-testid={`section-${section.key}`}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-left shadow-card transition ${
                  isOpen
                    ? "border-brand-cta-dark"
                    : "border-transparent ring-1 ring-brand-border hover:ring-brand-cta/50"
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-muted">
                    {section.label}
                  </span>
                  <span className="mt-0.5 block text-base font-bold text-brand-dark">
                    {section.title}
                  </span>
                  <span className="block truncate text-xs text-brand-muted">
                    {section.sub}
                  </span>
                </span>
                <FiChevronDown
                  className={`h-4 w-4 shrink-0 text-brand-muted transition ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
            );
          })}
        </div>
        {current ? (
          <div className="rounded-2xl border border-brand-border bg-white px-6 py-4 shadow-card">
            {current.body}
          </div>
        ) : null}
      </div>

      {/* Phone: one list that opens in place. */}
      <div className="divide-y divide-brand-border rounded-2xl border border-brand-border bg-white px-4 shadow-card lg:hidden">
        {sections.map((section) => {
          const isOpen = section.key === open;
          return (
            <div key={section.key}>
              <button
                type="button"
                onClick={() => toggle(section.key)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-brand-dark">
                    {section.label}
                  </span>
                  <span className="block text-xs text-brand-muted">
                    {section.mobileSub}
                  </span>
                </span>
                <FiChevronDown
                  className={`h-4 w-4 shrink-0 text-brand-muted transition ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
              {isOpen ? <div className="pb-3">{section.mobileBody}</div> : null}
            </div>
          );
        })}
      </div>
    </>
  );
}
