"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import TeamLogo from "@/components/ui/TeamLogo";
import { setContractsViewTeamId } from "@/lib/store/features/uiSlice";
import { useAppDispatch } from "@/lib/store/hooks";
import {
  useLeagueFinancesQuery,
  type LeagueFinances,
  type LeagueFinancesTeam,
  type Tier,
} from "@/lib/store/api/endpoints/salaryApi";
import type { StandingRow } from "@/lib/store/api/endpoints/standingsApi";

/**
 * V6 (pages 32–37): the League finances card on the team owner dashboard.
 *
 * Top panel: one team (the owner's by default), how far it is from the next
 * line, its payroll and payroll rank, a five-zone tier bar, "Open cap sheet"
 * and three league facts. Below it, the league wall: every team as a tile by
 * payroll, high to low, coloured by tier, with tier chips that dim the rest.
 * Thresholds come from the league's cap settings.
 *
 * V8 item 10: the two are separate cards, so the dashboard can put other
 * cards between them on a phone (`between`).
 */

type WallTier = Exclude<Tier, "capNotSet">;

/** Highest first, as the chips read in the mockup. */
const TIERS: WallTier[] = [
  "secondApron",
  "firstApron",
  "luxuryTax",
  "overCap",
  "belowCap",
];

const TIER_SHORT: Record<WallTier, string> = {
  secondApron: "2nd apron",
  firstApron: "1st apron",
  luxuryTax: "Tax",
  overCap: "Over cap",
  belowCap: "Under cap",
};

const TIER_TILE: Record<WallTier, string> = {
  secondApron: "bg-red-800 text-white",
  firstApron: "bg-red-500 text-white",
  luxuryTax: "bg-orange-500 text-white",
  overCap: "bg-amber-300 text-brand-dark",
  belowCap: "bg-brand-cta text-white",
};

const TIER_DOT: Record<WallTier, string> = {
  secondApron: "bg-red-800",
  firstApron: "bg-red-500",
  luxuryTax: "bg-orange-500",
  overCap: "bg-amber-300",
  belowCap: "bg-brand-cta",
};

/** Zones on the bar, left to right. */
const ZONES: WallTier[] = [
  "belowCap",
  "overCap",
  "luxuryTax",
  "firstApron",
  "secondApron",
];

const millions = (value: number, digits = 1) => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${(abs / 1_000_000).toFixed(digits)}M`;
  if (abs >= 1_000) return `$${Math.round(abs / 1_000)}K`;
  return `$${Math.round(abs)}`;
};

const ordinal = (n: number) => {
  const suffix = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${suffix[(v - 20) % 10] ?? suffix[v] ?? suffix[0]}`;
};

const seasonLabel = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** "$1.9M under the tax", "$14.5M over the 2nd apron", or its cap room. */
function distance(team: LeagueFinancesTeam, lines: LeagueFinances["lines"]) {
  switch (team.tier) {
    case "belowCap":
      return `${millions(team.capSpace ?? 0)} cap room`;
    case "overCap":
      return `${millions(lines.luxuryTax - team.payroll)} under the tax`;
    case "luxuryTax":
      return `${millions(lines.firstApron - team.payroll)} under the 1st apron`;
    case "firstApron":
      return `${millions(lines.secondApron - team.payroll)} under the 2nd apron`;
    case "secondApron":
      return `${millions(team.payroll - lines.secondApron)} over the 2nd apron`;
    default:
      return "No salary cap set";
  }
}

/** Where the marker sits: its zone, and how far into it. */
function markerPct(team: LeagueFinancesTeam, lines: LeagueFinances["lines"]) {
  const { salaryCap, luxuryTax, firstApron, secondApron } = lines;
  const zone = ZONES.indexOf(team.tier as WallTier);
  let into = 0;
  if (team.tier === "belowCap") into = clamp(team.capSalary / salaryCap);
  else if (team.tier === "overCap")
    into = clamp((team.payroll - salaryCap) / (luxuryTax - salaryCap));
  else if (team.tier === "luxuryTax")
    into = clamp((team.payroll - luxuryTax) / (firstApron - luxuryTax));
  else if (team.tier === "firstApron")
    into = clamp((team.payroll - firstApron) / (secondApron - firstApron));
  else if (team.tier === "secondApron")
    into = Math.min(
      0.95,
      clamp((team.payroll - secondApron) / (secondApron - firstApron)),
    );
  return (zone + into) * 20;
}

/** The tier a league-average payroll would sit in. */
function averageTier(avg: number, lines: LeagueFinances["lines"]) {
  if (avg > lines.secondApron) return "Over the 2nd apron";
  if (avg > lines.firstApron) return "Over the 1st apron";
  if (avg > lines.luxuryTax) return "Over the tax";
  if (avg > lines.salaryCap) return "Over the cap";
  return "Under the cap";
}

export default function LeagueFinancesCard({
  leagueId,
  myTeamId,
  standings,
  onRecordClick,
  between,
}: {
  leagueId: number;
  myTeamId: number;
  /** The league table in rank order, for the record tile. */
  standings: StandingRow[];
  /** Tapping the record opens it, as the old Record card did. */
  onRecordClick: (teamId: number) => void;
  /** Cards shown between League Overview and the league wall. */
  between?: React.ReactNode;
}) {
  const { data } = useLeagueFinancesQuery({ leagueId });
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [shownId, setShownId] = useState<number | null>(null);
  const [tierFilter, setTierFilter] = useState<WallTier | "all">("all");

  const ranked = useMemo(
    () => [...(data?.teams ?? [])].sort((a, b) => b.payroll - a.payroll),
    [data],
  );

  if (!data || ranked.length === 0) return null;

  const capSet = data.lines.salaryCap > 0;
  const shown = ranked.find((t) => t.id === (shownId ?? myTeamId)) ?? ranked[0];
  const mine = shown.id === myTeamId;
  const rank = ranked.findIndex((t) => t.id === shown.id) + 1;
  const tier = shown.tier === "capNotSet" ? null : shown.tier;
  const recordIndex = standings.findIndex((row) => row.id === shown.id);
  const record = recordIndex < 0 ? null : standings[recordIndex];

  const roomy = ranked
    .filter((t) => (t.capSpace ?? 0) > 0)
    .sort((a, b) => (b.capSpace ?? 0) - (a.capSpace ?? 0))[0];
  const spender = ranked[0];
  const average = ranked.reduce((sum, t) => sum + t.payroll, 0) / ranked.length;

  const counts = TIERS.map((t) => ({
    tier: t,
    count: ranked.filter((r) => r.tier === t).length,
  }));

  const openCapSheet = () => {
    dispatch(setContractsViewTeamId(mine ? null : shown.id));
    router.push("/my-team/contracts");
  };

  return (
    <div className="space-y-5">
      {/* Top panel */}
      <div className="overflow-hidden rounded-xl bg-brand-dark p-5 text-white shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">League Overview</h2>
          <span className="text-xs text-white/60">
            {seasonLabel(data.seasonStartYear)} · {ranked.length} teams
          </span>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <TeamLogo name={shown.name} src={shown.logo} className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {shown.name}
              {mine ? " (you)" : ""}
            </p>
            {tier ? (
              <span className="mt-1 inline-flex rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-dark">
                {TIER_SHORT[tier]}
              </span>
            ) : null}
          </div>
          {!mine ? (
            <button
              type="button"
              onClick={() => setShownId(null)}
              className="shrink-0 rounded-full border border-white/30 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/10"
            >
              My team
            </button>
          ) : null}
        </div>

        {/* V7 item 10 — the record, roster and payroll of the team shown. */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onRecordClick(shown.id)}
            className="min-w-0 rounded-lg border border-white/15 px-2.5 py-2 text-left transition hover:bg-white/10"
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-white/60">
              Record
            </p>
            <p className="mt-0.5 text-lg font-bold">
              {record
                ? `${record.w}-${record.l}${record.t > 0 ? `-${record.t}` : ""}`
                : "0-0"}
            </p>
            <p className="text-[11px] text-white/80">
              {record ? `${ordinal(recordIndex + 1)} place` : ""}
            </p>
          </button>
          <OverviewTile
            label="Roster"
            value={`${shown.roster}${data.maxRosterSize > 0 ? `/${data.maxRosterSize}` : ""}`}
            sub={`${shown.twoWay} two-way`}
          />
          <OverviewTile
            label="Payroll"
            value={millions(shown.payroll)}
            sub={rank === 1 ? "Highest" : `${ordinal(rank)} highest`}
          />
        </div>

        <p className="mt-4 text-[10px] font-semibold uppercase tracking-wide text-white/60">
          Cap status
        </p>
        <p className="mt-0.5 text-2xl font-bold sm:text-3xl">
          {distance(shown, data.lines)}
        </p>

        {capSet && tier ? (
          <div className="mt-4">
            <div className="relative flex h-2.5 gap-0.5">
              {ZONES.map((z) => (
                <span
                  key={z}
                  className={`flex-1 first:rounded-l-full last:rounded-r-full ${TIER_DOT[z]} opacity-80`}
                />
              ))}
              <span
                aria-label="Your payroll"
                className="absolute -top-1 h-[18px] w-1.5 -translate-x-1/2 rounded-full border border-brand-dark bg-white"
                style={{ left: `${markerPct(shown, data.lines)}%` }}
              />
            </div>
            {/* The league's own thresholds under each line. */}
            <div className="relative mt-1.5 h-7 text-[10px] text-white/60">
              {[
                { label: "Cap", amount: data.lines.salaryCap },
                { label: "Tax", amount: data.lines.luxuryTax },
                { label: "1st", amount: data.lines.firstApron },
                { label: "2nd apron", amount: data.lines.secondApron },
              ].map((line, i) => (
                <span
                  key={line.label}
                  className="absolute -translate-x-1/2 whitespace-nowrap text-center leading-tight"
                  style={{ left: `${(i + 1) * 20}%` }}
                >
                  <span className="block font-semibold text-white/80">
                    {line.label}
                  </span>
                  {millions(line.amount)}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <button
          type="button"
          onClick={openCapSheet}
          className="mt-4 w-full rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-brand-dark transition hover:bg-white/90"
        >
          Open cap sheet
        </button>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Fact
            label="Most cap room"
            value={roomy ? millions(roomy.capSpace ?? 0) : "$0"}
            sub={roomy ? roomy.name : "No team under the cap"}
          />
          <Fact
            label="Biggest spender"
            value={millions(spender.payroll)}
            sub={spender.name}
          />
          <Fact
            label="League average"
            value={millions(average)}
            sub={capSet ? averageTier(average, data.lines) : ""}
          />
        </div>
      </div>

      {between}

      {/* League wall */}
      <div className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <h3 className="text-base font-semibold text-brand-dark">
          The league wall
        </h3>
        <p className="mt-1 text-xs text-brand-muted">
          Every team, highest payroll first. Tap a tier to light it up, or a
          team to show it in the card above.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <WallChip
            on={tierFilter === "all"}
            onClick={() => setTierFilter("all")}
          >
            All {ranked.length}
          </WallChip>
          {counts
            .filter((c) => c.count > 0)
            .map((c) => (
              <WallChip
                key={c.tier}
                on={tierFilter === c.tier}
                onClick={() => setTierFilter(c.tier)}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-sm ${TIER_DOT[c.tier]}`}
                />
                {TIER_SHORT[c.tier]} {c.count}
              </WallChip>
            ))}
        </div>

        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2">
          {ranked.map((t) => {
            const wallTier = t.tier === "capNotSet" ? null : t.tier;
            const isMe = t.id === myTeamId;
            const isShown = t.id === shown.id && !isMe;
            const dim = tierFilter !== "all" && t.tier !== tierFilter;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setShownId(t.id === myTeamId ? null : t.id)}
                aria-pressed={t.id === shown.id}
                title={`${t.name} · ${millions(t.payroll)}`}
                className={`flex aspect-square flex-col items-center justify-center rounded-xl px-1 text-center transition ${
                  wallTier
                    ? TIER_TILE[wallTier]
                    : "bg-brand-soft text-brand-dark"
                } ${isMe ? "ring-[3px] ring-brand-cta ring-offset-2" : ""} ${
                  isShown ? "ring-[3px] ring-brand-dark ring-offset-2" : ""
                } ${dim ? "opacity-25" : ""}`}
              >
                <span className="text-xs font-bold leading-tight">
                  {t.abbr}
                </span>
                <span className="text-[10px] leading-tight opacity-90">
                  {isMe ? "YOU" : millions(t.payroll, 0)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function OverviewTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-white/15 px-2.5 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-white/60">
        {label}
      </p>
      <p className="mt-0.5 text-lg font-bold">{value}</p>
      <p className="text-[11px] text-white/80">{sub}</p>
    </div>
  );
}

function Fact({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-white/10 px-2.5 py-2">
      <p className="text-[10px] text-white/60">{label}</p>
      <p className="mt-0.5 text-sm font-bold">{value}</p>
      <p className="mt-0.5 text-[11px] leading-tight text-white/80">{sub}</p>
    </div>
  );
}

function WallChip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        on
          ? "border-brand-dark bg-white text-brand-dark ring-1 ring-brand-dark"
          : "border-brand-border bg-white text-brand-dark hover:bg-brand-soft"
      }`}
    >
      {children}
    </button>
  );
}
