"use client";

import { useEffect } from "react";
import type { OutlookSeason } from "@/lib/store/api/endpoints/salaryApi";
import { money } from "@/lib/money";
import { seasonLabel, short } from "./contractsShared";

/** V6 — cap holds count toward cap room only; tax and aprons read without them. */
const taxSalaryOf = (season: OutlookSeason) =>
  season.taxSalary ?? season.committed - season.capHolds;

/** A season tab's status line. "Below floor" is contracts + dead cap vs the floor. */
function standing(season: OutlookSeason): { label: string; tone: string } {
  if (season.salaryCap <= 0)
    return { label: "No cap set", tone: "text-brand-muted" };
  if (season.committed === 0)
    return { label: "Open books", tone: "text-brand-muted" };
  const taxSalary = taxSalaryOf(season);
  if (taxSalary > season.secondApron)
    return { label: "Over 2nd apron", tone: "text-red-600" };
  if (taxSalary > season.firstApron)
    return { label: "Over 1st apron", tone: "text-red-500" };
  if (taxSalary > season.luxuryTax)
    return { label: "Taxpayer", tone: "text-red-500" };
  if (taxSalary < season.salaryFloor)
    return { label: "Below floor", tone: "text-amber-600" };
  return { label: "Cap room", tone: "text-brand-cta-dark" };
}

const signed = (value: number | null) =>
  value === null ? "—" : `${value < 0 ? "−" : ""}${money(Math.abs(value))}`;
const tone = (value: number | null) =>
  value === null
    ? "text-brand-muted"
    : value < 0
      ? "text-red-600"
      : "text-brand-cta-dark";

const STRIPES = {
  backgroundImage:
    "repeating-linear-gradient(135deg, #f2c94c 0 5px, #f8e3a3 5px 10px)",
};

/**
 * The salary bar. On a computer it starts at $0 with every line named above;
 * on a phone it starts at $100M, with Floor, Cap and 1st apron above and Tax
 * and 2nd apron below so the names don't collide.
 */
function SalaryBar({
  season,
  from,
  mobile,
}: {
  season: OutlookSeason;
  from: number;
  mobile: boolean;
}) {
  const end = Math.max(
    season.secondApron * 1.08,
    season.committed * 1.03,
    from + 1,
  );
  const pct = (value: number) =>
    Math.max(0, Math.min(100, ((value - from) / (end - from)) * 100));
  const contracts = season.committed - season.deadMoney - season.capHolds;
  const parts = [
    { key: "contracts", value: contracts, style: { background: "#2f6b47" } },
    { key: "dead", value: season.deadMoney, style: { background: "#d64541" } },
    { key: "holds", value: season.capHolds, style: STRIPES },
  ];
  // Segments add up from $0; on a phone everything under $100M is off the bar.
  let start = 0;
  const drawn = parts
    .filter((part) => part.value > 0)
    .map((part) => {
      const left = pct(start);
      start += part.value;
      return { ...part, left, width: pct(start) - left };
    });

  const lines = [
    { label: "Floor", value: season.salaryFloor, below: false },
    { label: "Cap", value: season.salaryCap, below: false },
    { label: "Tax", value: season.luxuryTax, below: mobile },
    { label: "1st apron", value: season.firstApron, below: false },
    { label: "2nd apron", value: season.secondApron, below: mobile },
  ].filter((line) => line.value > 0 && line.value >= from);

  return (
    <div className="relative pb-4 pt-5">
      <div className="relative h-2.5 w-full rounded-full bg-brand-soft">
        <div className="absolute inset-0 overflow-hidden rounded-full">
          {drawn.map((part) => (
            <span
              key={part.key}
              className="absolute inset-y-0"
              style={{
                ...part.style,
                left: `${part.left}%`,
                width: `${part.width}%`,
              }}
            />
          ))}
        </div>
        {lines.map((line) => (
          <span
            key={line.label}
            className="absolute -top-1 h-[18px] w-0.5 -translate-x-1/2 bg-brand-dark/70"
            style={{ left: `${pct(line.value)}%` }}
          >
            <span
              className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-brand-muted ${
                line.below ? "top-[20px]" : "-top-4"
              }`}
            >
              {line.label}
            </span>
          </span>
        ))}
      </div>
      {mobile ? (
        <span className="absolute bottom-0 left-0 text-[10px] text-brand-muted">
          {short(from)}
        </span>
      ) : null}
    </div>
  );
}

function Figure({
  label,
  value,
  valueTone = "text-brand-dark",
  sub,
}: {
  label: string;
  value: string;
  valueTone?: string;
  sub?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
        {label}
      </p>
      <p className={`mt-0.5 text-lg font-bold ${valueTone}`}>{value}</p>
      {sub ? (
        <p className="truncate text-[11px] text-brand-muted">{sub}</p>
      ) : null}
    </div>
  );
}

function SeasonTab({
  season,
  isNow,
  active,
  onSelect,
  card,
}: {
  season: OutlookSeason;
  isNow: boolean;
  active: boolean;
  onSelect: () => void;
  card: boolean;
}) {
  const state = standing(season);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`shrink-0 rounded-lg px-3 py-1.5 text-left transition ${
        card
          ? `min-w-[6.5rem] border-2 bg-white ${active ? "border-brand-cta-dark" : "border-brand-border"}`
          : active
            ? "bg-white shadow-sm"
            : "hover:bg-white/60"
      }`}
    >
      <span className="block text-[11px] text-brand-muted">
        {seasonLabel(season.seasonStartYear)}
      </span>
      <span className="block text-sm font-bold text-brand-dark">
        {short(season.committed)}
      </span>
      <span
        className={`block text-[10px] font-semibold ${isNow ? "text-brand-cta-dark" : state.tone}`}
      >
        {isNow ? "Now" : state.label}
      </span>
    </button>
  );
}

/**
 * V8 item 12 — one summary card for the Contracts page. The season picked
 * here drives the whole page.
 */
export default function ContractsSummaryCard({
  seasons,
  selected,
  onSelect,
  capGrowthPct,
}: {
  seasons: OutlookSeason[];
  selected: number;
  onSelect: (seasonStartYear: number) => void;
  capGrowthPct: number | null;
}) {
  // A different team's seasons: fall back to the first if this one is gone.
  useEffect(() => {
    if (seasons.length === 0) return;
    if (!seasons.some((season) => season.seasonStartYear === selected)) {
      onSelect(seasons[0].seasonStartYear);
    }
  }, [seasons, selected, onSelect]);

  const open =
    seasons.find((season) => season.seasonStartYear === selected) ?? seasons[0];
  if (!open) return null;

  const first = seasons[0].seasonStartYear;
  const contracts = open.committed - open.deadMoney - open.capHolds;
  const anyProjected = seasons.some((season) => season.capIsProjected);
  const growth =
    capGrowthPct === null ? "" : ` at ${capGrowthPct}% cap growth a year`;

  const tags =
    open.salaryCap > 0
      ? [
          open.capSpace !== null
            ? {
                text: `${money(Math.abs(open.capSpace))} ${open.capSpace < 0 ? "over" : "under"} the cap`,
                bad: open.capSpace < 0,
              }
            : null,
          open.luxuryTaxRoom !== null && open.luxuryTax > 0
            ? {
                text: `${money(Math.abs(open.luxuryTaxRoom))} ${open.luxuryTaxRoom < 0 ? "over" : "under"} the tax`,
                bad: open.luxuryTaxRoom < 0,
              }
            : null,
        ].filter((tag): tag is { text: string; bad: boolean } => tag !== null)
      : [];

  const legend = [
    { label: "Contracts", value: contracts, dot: { background: "#2f6b47" } },
    {
      label: "Dead cap",
      value: open.deadMoney,
      dot: { background: "#d64541" },
    },
    {
      label: "Cap holds, cap room only",
      value: open.capHolds,
      dot: { background: "#f2c94c" },
    },
  ].filter((item) => item.label === "Contracts" || item.value > 0);

  const tabs = (card: boolean) =>
    seasons.map((season) => (
      <SeasonTab
        key={season.seasonStartYear}
        season={season}
        isNow={season.seasonStartYear === first}
        active={season.seasonStartYear === open.seasonStartYear}
        onSelect={() => onSelect(season.seasonStartYear)}
        card={card}
      />
    ));

  return (
    <div className="space-y-3">
      {/* Phone: the season cards swipe sideways above the summary. */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
        {tabs(true)}
      </div>

      <section
        className="rounded-2xl border border-brand-border bg-white p-4 shadow-card sm:p-6"
        data-testid="contracts-summary"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-muted">
              {seasonLabel(open.seasonStartYear)} Team salary
              {open.capIsProjected ? (
                <span className="rounded bg-brand-soft px-1.5 py-px text-[9px] tracking-wide">
                  Projected lines
                </span>
              ) : null}
            </p>
            <div className="mt-1 flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
              <span className="text-3xl font-bold text-brand-dark lg:text-[32px]">
                {money(open.committed)}
              </span>
              <span className="flex flex-col items-start gap-1.5 lg:flex-row lg:gap-2">
                {tags.map((tag) => (
                  <span
                    key={tag.text}
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${
                      tag.bad
                        ? "bg-red-50 text-red-600"
                        : "bg-emerald-50 text-brand-cta-dark"
                    }`}
                  >
                    {tag.text}
                  </span>
                ))}
              </span>
            </div>
          </div>
          <div className="hidden shrink-0 gap-0.5 rounded-xl bg-brand-soft/70 p-1 lg:flex">
            {tabs(false)}
          </div>
        </div>

        <div className="mt-4 hidden lg:block">
          <SalaryBar season={open} from={0} mobile={false} />
        </div>
        <div className="mt-3 lg:hidden">
          <SalaryBar season={open} from={100_000_000} mobile />
        </div>

        <div className="mt-1 hidden flex-wrap gap-x-5 gap-y-1 text-xs lg:flex">
          {legend.map((item) => (
            <span key={item.label} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={item.dot} />
              <span className="text-brand-dark">{item.label}</span>
              <span className="font-semibold text-brand-dark">
                {money(item.value)}
              </span>
            </span>
          ))}
        </div>
        <ul className="mt-2 space-y-1 text-sm lg:hidden">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-brand-dark">
                <span className="h-2.5 w-2.5 rounded-sm" style={item.dot} />
                {item.label === "Cap holds, cap room only"
                  ? "Cap holds (cap room only)"
                  : item.label}
              </span>
              <span className="font-semibold text-brand-dark">
                {money(item.value)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-brand-border pt-5 lg:grid-cols-6 lg:gap-0 lg:divide-x lg:divide-brand-border [&>*]:lg:px-5 [&>*:first-child]:lg:pl-0">
          <Figure
            label="Cap space"
            value={signed(open.capSpace)}
            valueTone={tone(open.capSpace)}
            sub={
              open.salaryCap > 0 ? `Cap ${money(open.salaryCap)}` : undefined
            }
          />
          <Figure
            label="Tax line room"
            value={signed(open.luxuryTaxRoom)}
            valueTone={tone(open.luxuryTaxRoom)}
            sub={
              open.luxuryTax > 0 ? `Line ${money(open.luxuryTax)}` : undefined
            }
          />
          <Figure
            label="1st apron room"
            value={signed(open.firstApronRoom)}
            valueTone={tone(open.firstApronRoom)}
            sub={
              open.firstApron > 0 ? `Line ${money(open.firstApron)}` : undefined
            }
          />
          <Figure
            label="2nd apron room"
            value={signed(open.secondApronRoom)}
            valueTone={tone(open.secondApronRoom)}
            sub={
              open.secondApron > 0
                ? `Line ${money(open.secondApron)}`
                : undefined
            }
          />
          <Figure
            label="Options & non-guaranteed"
            value={money(
              open.playerOptions + open.teamOptions + open.notGuaranteed,
            )}
            sub="Not locked in yet"
          />
          <Figure
            label="Top 3 share of payroll"
            value={
              open.topThreeSharePct === null ? "—" : `${open.topThreeSharePct}%`
            }
            sub={
              open.topThreeNames.length > 0
                ? open.topThreeNames.join(", ")
                : undefined
            }
          />
        </div>

        {open.capIsProjected ? (
          <p className="mt-4 text-[11px] text-brand-muted">
            {seasonLabel(open.seasonStartYear)} has no figures entered yet, so
            its lines are projected{growth}.
          </p>
        ) : anyProjected ? (
          <p className="mt-4 text-[11px] text-brand-muted">
            Later seasons without entered figures are projected{growth}.
          </p>
        ) : null}
      </section>
    </div>
  );
}
