"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiX } from "react-icons/fi";
import { avatarSrc } from "@/lib/avatar";
import TeamLogo from "@/components/ui/TeamLogo";
import { useAppSelector } from "@/lib/store/hooks";
import { useMyLeaguesQuery } from "@/lib/store/api/endpoints/leagueApi";
import {
  usePlayerProfileQuery,
  type PlayerContract,
  type PlayerGameLogRow,
  type PlayerProfile,
} from "@/lib/store/api/endpoints/playerApi";
import {
  AVORA_CATEGORIES,
  useAvoraPlayerQuery,
  usePlayerHonorsQuery,
  type AvoraPlayer,
  type PlayerHonor,
} from "@/lib/store/api/endpoints/rankingsApi";
import {
  useDfaContractValueQuery,
  type ContractValueZone,
} from "@/lib/store/api/endpoints/dfaApi";
import {
  useListOnTradeBlockMutation,
  useTradeBlockQuery,
} from "@/lib/store/api/endpoints/tradeApi";
import { SLOT_LABEL, STATUS_LABEL } from "@/lib/store/api/endpoints/rosterApi";
import { useModalShell } from "@/lib/useModalShell";
import PlayerBioTab from "./PlayerBioTab";
import {
  usePlayerHistoryQuery,
  type PlayerHistoryContract,
} from "@/lib/store/api/endpoints/historyApi";

const seasonLabel = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

const money = (dollars: number) =>
  `$${Math.round(dollars).toLocaleString("en-US")}`;

const millions = (dollars: number) => `$${(dollars / 1_000_000).toFixed(1)}M`;

const gameDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/**
 * What a contract year is called on screen.
 *
 * An option or a missing guarantee is the headline, because that is the thing
 * an owner is looking for; a plain guaranteed year is labelled by where it
 * sits relative to the league's own season.
 */
function seasonStatus(
  season: PlayerContract["seasons"][number],
  seasonStartYear: number,
) {
  if (season.optionType === "player") return "Player Option";
  if (season.optionType === "team") return "Team Option";
  if (season.optionType === "earlyTermination") return "Early Termination";
  if (season.guaranteeType === "none") return "Non-Guaranteed";
  if (season.guaranteeType === "partial") return "Partial Guarantee";

  if (season.seasonStartYear < seasonStartYear) return "Completed";
  if (season.seasonStartYear === seasonStartYear) return "Active";
  return "Guaranteed";
}

/** A game's shooting line as a whole percent, or a dash with no attempts. */
const pct = (makes: number, attempts: number) =>
  attempts > 0 ? ((makes / attempts) * 100).toFixed(1) : "—";

/** "W 108-104", or null for a game still being played. */
function resultLabel(row: PlayerGameLogRow) {
  if (
    row.won === null ||
    row.teamScore === null ||
    row.opponentScore === null
  ) {
    return null;
  }
  return `${row.won ? "W" : "L"} ${row.teamScore}-${row.opponentScore}`;
}

/** "Back" from a feed note like "Herro (back) has been ruled out…". */
function injuryPart(description: string | null) {
  const part = description?.match(/\(([^)]{2,30})\)/)?.[1]?.trim();
  return part ? part.charAt(0).toUpperCase() + part.slice(1) : null;
}

const opponentLabel = (row: PlayerGameLogRow) =>
  row.opponent ? `${row.isHome ? "vs" : "@"} ${row.opponent}` : "—";

/**
 * V7 item 14 — the contract value zone. Only the zone is shown, never a
 * dollar figure.
 */
const ZONES: {
  key: ContractValueZone;
  label: string;
  bar: string;
  text: string;
}[] = [
  {
    key: "bargain",
    label: "Bargain",
    bar: "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.6)]",
    text: "text-emerald-600",
  },
  {
    key: "fair",
    label: "Fair",
    bar: "bg-slate-500 shadow-[0_0_10px_rgba(100,116,139,0.5)]",
    text: "text-slate-600",
  },
  {
    key: "overpaid",
    label: "Overpaid",
    bar: "bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.6)]",
    text: "text-orange-600",
  },
];

const TABS = [
  ["overview", "Overview"],
  ["contract", "Contract"],
  ["stats", "Stats"],
  ["gameLog", "Game Log"],
  ["awards", "Awards"],
  // V8 item 14 — last, after Awards.
  ["bio", "Bio"],
] as const;
type Tab = (typeof TABS)[number][0];

const card = "rounded-xl border border-brand-border bg-white p-4";
const sectionLabel =
  "text-[10px] font-bold uppercase tracking-[0.08em] text-brand-muted";
const smallButton =
  "rounded-full border border-brand-border px-3 py-1 text-xs font-semibold text-brand-dark transition hover:bg-brand-soft";

/**
 * The shared player card (V7 items 14 and 23, PDF pages 16–22).
 *
 * A hero header with his fantasy team's logo behind it, the rank / salary /
 * years strip, and six tabs: Overview, Contract, Stats, Game Log, Awards, Bio.
 *
 * Reads `GET /leagues/:leagueId/players/:playerId/profile`, which carries the
 * bio, the league's own contract, season averages, the career table and the
 * game log in one request.
 */
export default function PlayerDetailModal({
  playerId,
  leagueId,
  onClose,
}: {
  playerId: number | null;
  leagueId: number | undefined;
  onClose: () => void;
}) {
  useModalShell(playerId !== null, onClose);

  const { data, isLoading, isError } = usePlayerProfileQuery(
    { leagueId: leagueId as number, playerId: playerId as number },
    { skip: playerId === null || !leagueId },
  );
  // Avora's own rank and category scores. Global, so it needs no league.
  const { data: avora } = useAvoraPlayerQuery(
    { playerId: playerId as number },
    { skip: playerId === null },
  );
  const { data: honors, isLoading: honorsLoading } = usePlayerHonorsQuery(
    { leagueId: leagueId as number, playerId: playerId as number },
    { skip: playerId === null || !leagueId },
  );
  const { data: value } = useDfaContractValueQuery(
    { leagueId: leagueId as number, playerId: playerId as number },
    { skip: playerId === null || !leagueId },
  );

  const [tab, setTab] = useState<Tab>("overview");
  // A different player opens on his overview.
  useEffect(() => setTab("overview"), [playerId]);

  if (playerId === null) return null;

  const player = data?.player ?? null;
  const zone = value?.zone ?? null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-dark/50 p-4"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={player?.name ?? "Player"}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-brand-soft shadow-card supports-[height:100dvh]:max-h-[92dvh]"
        onMouseDown={(e) => e.stopPropagation()}
        data-testid="player-card"
      >
        {isError || isLoading || !data ? (
          <>
            <div className="flex justify-end p-3">
              <CloseButton onClose={onClose} dark={false} />
            </div>
            <p className="px-5 pb-10 text-center text-sm text-brand-muted">
              {isError ? "This player could not be loaded." : "Loading player…"}
            </p>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto">
            <Hero data={data} leagueId={leagueId as number} onClose={onClose} />
            <Strip data={data} avora={avora} />

            <div
              role="tablist"
              aria-label="Player card"
              className="mt-3 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-brand-border px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {TABS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={(event) => {
                    setTab(key);
                    // On a phone the bar scrolls: keep the picked tab in view.
                    event.currentTarget.scrollIntoView({
                      block: "nearest",
                      inline: "nearest",
                      behavior: "smooth",
                    });
                  }}
                  className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-xs font-semibold transition ${
                    tab === key
                      ? "border-brand-cta text-brand-dark"
                      : "border-transparent text-brand-muted hover:text-brand-dark"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3 p-4">
              {tab === "overview" ? (
                <OverviewTab data={data} zone={zone} onTab={setTab} />
              ) : tab === "contract" ? (
                <>
                  <ContractTab data={data} zone={zone} />
                  {leagueId ? (
                    <ContractHistory
                      leagueId={leagueId}
                      playerId={playerId}
                      currentId={data.contract?.id ?? null}
                    />
                  ) : null}
                </>
              ) : tab === "stats" ? (
                <StatsTab data={data} avora={avora} />
              ) : tab === "gameLog" ? (
                <GameLogTab data={data} />
              ) : tab === "awards" ? (
                <AwardsTab
                  honors={honors}
                  loading={honorsLoading}
                  seasonStartYear={data.seasonStartYear}
                />
              ) : leagueId ? (
                <PlayerBioTab leagueId={leagueId} playerId={playerId} />
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CloseButton({
  onClose,
  dark,
}: {
  onClose: () => void;
  dark: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      className={`rounded-lg p-1.5 transition ${
        dark
          ? "text-white/80 hover:bg-white/10 hover:text-white"
          : "text-brand-muted hover:bg-brand-soft hover:text-brand-dark"
      }`}
    >
      <FiX className="h-5 w-5" />
    </button>
  );
}

/**
 * The header. V7 item 23: his fantasy team's uploaded logo, large and faded
 * into the gradient; with no logo, or for a free agent, the Avora green with
 * the Avora symbol. The text stays white over a dark overlay either way.
 */
function Hero({
  data,
  leagueId,
  onClose,
}: {
  data: PlayerProfile;
  leagueId: number;
  onClose: () => void;
}) {
  const { player, league, injury } = data;
  const team =
    league && league.status !== "freeAgent" && league.status !== "waived"
      ? league.team
      : null;
  const teamLogo = avatarSrc(team?.logo);
  const headshot = avatarSrc(player.headshot);

  const meta = [
    player.position,
    player.nbaTeam,
    player.age !== null ? `Age ${player.age}` : null,
    player.experience !== null
      ? `${player.experience} yr${player.experience === 1 ? "" : "s"} exp`
      : null,
  ].filter(Boolean);

  return (
    <div
      className="relative overflow-hidden bg-gradient-to-br from-[#14452f] via-brand-forest to-[#0a1f17] px-5 pb-12 pt-4 text-white"
      data-testid="player-hero"
      data-hero-logo={teamLogo ? "team" : "avora"}
    >
      {teamLogo ? (
        <>
          <Image
            src={teamLogo}
            alt=""
            fill
            sizes="576px"
            unoptimized
            className="object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/30" />
        </>
      ) : (
        <Image
          src="/image/logo-icon.png"
          alt=""
          width={260}
          height={240}
          className="pointer-events-none absolute -right-10 -top-4 opacity-[0.12]"
        />
      )}

      {headshot ? (
        <span className="absolute bottom-0 right-4 h-32 w-32 sm:h-36 sm:w-36">
          <Image
            src={headshot}
            alt={player.name}
            fill
            sizes="144px"
            unoptimized
            className="object-contain object-bottom"
          />
        </span>
      ) : (
        <span className="absolute bottom-10 right-6 flex h-20 w-20 items-center justify-center rounded-full bg-white/15 text-3xl font-bold text-white/80">
          {player.name.charAt(0)}
        </span>
      )}

      <div className="relative">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">
            Avora · Player
          </p>
          <CloseButton onClose={onClose} dark />
        </div>

        <div className="max-w-[65%] space-y-1.5">
          <h2 className="text-2xl font-bold leading-tight">{player.name}</h2>
          {meta.length ? (
            <p className="text-xs text-white/80">{meta.join(" · ")}</p>
          ) : null}
          <p className="flex items-center gap-1.5 text-xs text-white/90">
            {team ? (
              <>
                <TeamLogo
                  name={team.name}
                  src={team.logo}
                  className="h-4 w-4"
                  rounded="rounded"
                />
                {team.name} ·{" "}
                {league?.status === "rostered"
                  ? SLOT_LABEL[league.slotType]
                  : STATUS_LABEL[league!.status]}
              </>
            ) : (
              "Free agent"
            )}
          </p>
          {injury ? (
            <p className="inline-flex items-center gap-1.5 rounded-md bg-red-950/60 px-2 py-0.5 text-[11px] text-red-100">
              <span className="font-bold uppercase text-red-300">
                {injury.status}
              </span>
              {[
                injuryPart(injury.description),
                injury.returnDate
                  ? `Expected back ${gameDate(injury.returnDate)}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>

        <TradeButtons data={data} leagueId={leagueId} onClose={onClose} />
      </div>
    </div>
  );
}

/**
 * "Trade offer" and "Add to trade block". Another team's player opens the
 * trade builder with him in it; one of the user's own opens it with him
 * offered, and can be listed on the block. A free agent, or a user with no
 * team in this league, gets neither.
 */
function TradeButtons({
  data,
  leagueId,
  onClose,
}: {
  data: PlayerProfile;
  leagueId: number;
  onClose: () => void;
}) {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const { data: memberships = [] } = useMyLeaguesQuery(undefined, {
    skip: !leagueId,
  });
  const myTeamId = useMemo(
    () => memberships.find((l) => l.id === leagueId)?.team?.id ?? null,
    [memberships, leagueId],
  );
  const league = data.league;
  const rostered = league?.status === "rostered" && league.team !== null;
  const mine = rostered && league?.team?.id === myTeamId;

  const { data: block } = useTradeBlockQuery({ leagueId }, { skip: !mine });
  const [list, { isLoading: listing }] = useListOnTradeBlockMutation();
  const listed =
    block?.entries.some((e) => e.leaguePlayerId === league?.leaguePlayerId) ??
    false;

  if (!rostered || myTeamId === null || activeLeague?.id !== leagueId) {
    return null;
  }

  const href = mine
    ? `/my-team/trade-center?offer=${league!.leaguePlayerId}`
    : `/my-team/trade-center?team=${league!.team!.id}&player=${league!.leaguePlayerId}`;

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Link
        href={href}
        onClick={onClose}
        className="rounded-full bg-brand-cta px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-cta-dark"
      >
        Trade offer
      </Link>
      {mine ? (
        <button
          type="button"
          disabled={listed || listing}
          onClick={() =>
            list({ leagueId, leaguePlayerId: league!.leaguePlayerId })
          }
          className="rounded-full border border-white/40 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:opacity-60"
        >
          {listed ? "On the trade block" : "Add to trade block"}
        </button>
      ) : null}
    </div>
  );
}

/** "#72 AVORA RANK | $33,000,000 2026-27 SALARY | 1 yr YEARS LEFT". */
function Strip({
  data,
  avora,
}: {
  data: PlayerProfile;
  avora: AvoraPlayer | undefined;
}) {
  const rank = avora?.shown?.rank ?? null;
  const contract = data.contract;
  const salary =
    contract?.seasons.find((s) => s.seasonStartYear === data.seasonStartYear)
      ?.salary ?? null;
  const cells: [string, string][] = [
    [rank ? `#${rank}` : "—", "Avora rank"],
    [
      salary !== null ? money(salary) : "—",
      `${seasonLabel(data.seasonStartYear)} salary`,
    ],
    [
      contract
        ? `${contract.yearsRemaining} yr${contract.yearsRemaining === 1 ? "" : "s"}`
        : "—",
      "Years left",
    ],
  ];
  return (
    <div className="relative z-10 mx-4 -mt-8 grid grid-cols-3 divide-x divide-brand-border rounded-xl bg-white py-3 shadow-card">
      {cells.map(([big, small]) => (
        <div key={small} className="px-2 text-center">
          <p className="text-base font-bold text-brand-dark">{big}</p>
          <p className="text-[9px] font-semibold uppercase tracking-wide text-brand-muted">
            {small}
          </p>
        </div>
      ))}
    </div>
  );
}

function zoneOf(zone: ContractValueZone | null) {
  return ZONES.find((z) => z.key === zone) ?? null;
}

/** "Free agent after 2026-27", or the restricted version. */
function expiryLabel(contract: PlayerContract) {
  return `${contract.rfaOnExpiry ? "Restricted free agent" : "Free agent"} after ${seasonLabel(contract.endSeasonStartYear)}`;
}

function OverviewTab({
  data,
  zone,
  onTab,
}: {
  data: PlayerProfile;
  zone: ContractValueZone | null;
  onTab: (tab: Tab) => void;
}) {
  const [more, setMore] = useState(false);
  const averages = data.seasonAverages;
  const last = data.gameLog[0] ?? null;
  const contract = data.contract;
  const salary =
    contract?.seasons.find((s) => s.seasonStartYear === data.seasonStartYear)
      ?.salary ?? null;
  const shownZone = zoneOf(zone);

  const tiles: [string, string][] = averages
    ? [
        ["PTS", averages.pts.toFixed(1)],
        ["REB", averages.reb.toFixed(1)],
        ["AST", averages.ast.toFixed(1)],
        ["STL", averages.stl.toFixed(1)],
        ["BLK", averages.blk.toFixed(1)],
        ["FG%", averages.fgPct.toFixed(1)],
        ["3PM", averages.threes.toFixed(1)],
        ["FT%", averages.ftPct.toFixed(1)],
        ["TO", averages.to.toFixed(1)],
        ["GP", String(averages.gamesPlayed)],
      ]
    : [];

  const lastResult = last ? resultLabel(last) : null;

  return (
    <>
      {data.injury?.description ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-red-600">
            Injury update
          </p>
          <p
            className={`mt-1 text-sm text-brand-dark ${more ? "" : "line-clamp-3"}`}
          >
            {data.injury.description}
          </p>
          {data.injury.description.length > 140 ? (
            <button
              type="button"
              onClick={() => setMore((v) => !v)}
              className="mt-1 text-xs font-semibold text-red-600"
            >
              {more ? "Show less" : "Read more"}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className={card}>
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-bold text-brand-dark">Season averages</p>
          {averages ? (
            <p className="text-[11px] text-brand-muted">
              {seasonLabel(averages.season)} · {averages.gamesPlayed} GP
            </p>
          ) : null}
        </div>
        {tiles.length === 0 ? (
          <p className="mt-2 text-xs text-brand-muted">
            No games have been synced for this player yet.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-5 gap-y-3">
            {tiles.map(([key, val]) => (
              <span key={key}>
                <span className="block text-base font-bold text-brand-dark">
                  {val}
                </span>
                <span className="text-[10px] font-semibold uppercase text-brand-muted">
                  {key}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className={card}>
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-brand-dark">Last game</p>
          <button
            type="button"
            className={smallButton}
            onClick={() => onTab("gameLog")}
          >
            Game log
          </button>
        </div>
        {last ? (
          <div className="mt-2 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase text-brand-muted">
                {gameDate(last.date)} · {opponentLabel(last)}
              </p>
              <p className="text-sm font-semibold text-brand-dark">
                {last.pts} PTS · {last.reb} REB · {last.ast} AST · {last.threes}{" "}
                3PM
              </p>
            </div>
            <p
              className={`text-sm font-bold ${
                lastResult === null
                  ? "text-brand-muted"
                  : last.won
                    ? "text-brand-cta-dark"
                    : "text-red-500"
              }`}
            >
              {lastResult ?? "—"}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-brand-muted">No games synced yet.</p>
        )}
      </div>

      <div className={`${card} flex items-center justify-between gap-3`}>
        <div>
          <p className={sectionLabel}>Contract</p>
          {contract ? (
            <>
              <p className="text-sm font-bold text-brand-dark">
                {salary !== null ? millions(salary) : "—"} ·{" "}
                {contract.yearsRemaining <= 1
                  ? "final season"
                  : `${contract.yearsRemaining} years left`}
              </p>
              {shownZone ? (
                <p
                  className={`text-xs font-semibold ${shownZone.text}`}
                  data-testid="contract-zone-label"
                >
                  {shownZone.label}
                </p>
              ) : null}
              <p className="text-xs text-brand-muted">
                {expiryLabel(contract)}
              </p>
            </>
          ) : (
            <p className="text-sm text-brand-muted">
              This league holds no contract for him.
            </p>
          )}
        </div>
        {contract ? (
          <button
            type="button"
            className={smallButton}
            onClick={() => onTab("contract")}
          >
            Details
          </button>
        ) : null}
      </div>
    </>
  );
}

function ContractTab({
  data,
  zone,
}: {
  data: PlayerProfile;
  zone: ContractValueZone | null;
}) {
  const contract = data.contract;
  if (!contract) {
    return (
      <div className={card}>
        <p className="text-sm text-brand-muted">
          This league holds no contract for him.
        </p>
      </div>
    );
  }
  const aav =
    contract.seasons.length > 0
      ? contract.seasons.reduce((sum, s) => sum + s.salary, 0) /
        contract.seasons.length
      : null;

  return (
    <>
      {/* V7 item 14 — no bar for a free agent or a two-way contract, which
          is when the API answers with no zone. */}
      {zone ? (
        <div className={card} data-testid="contract-value">
          <p className="text-sm font-bold text-brand-dark">Contract value</p>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {ZONES.map((z) => (
              <div key={z.key}>
                <div
                  className={`h-2 rounded-full ${
                    z.key === zone ? z.bar : "bg-slate-200"
                  }`}
                />
                <p
                  className={`mt-1.5 text-center text-xs ${
                    z.key === zone ? `font-bold ${z.text}` : "text-brand-muted"
                  }`}
                  data-active={z.key === zone ? "true" : undefined}
                >
                  {z.label}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-brand-muted">
            Compares his salary with his Avora value, a blend of his last three
            seasons on the league&apos;s pay curve. Updates nightly during the
            season and locks at the end of the regular season.
          </p>
        </div>
      ) : null}

      <div className={card}>
        <p className="text-sm font-bold text-brand-dark">Contract</p>
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="text-[10px] uppercase text-brand-muted">
              <th className="text-left font-semibold">Season</th>
              <th className="text-right font-semibold">Salary</th>
              <th className="text-right font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {contract.seasons.map((season) => {
              const status = seasonStatus(season, data.seasonStartYear);
              return (
                <tr key={season.seasonStartYear}>
                  <td className="py-1.5 text-brand-dark">
                    {seasonLabel(season.seasonStartYear)}
                  </td>
                  <td className="py-1.5 text-right text-brand-dark">
                    {money(season.salary)}
                    {/* V6 (client notes page 40) — signed in-season: this
                        season's prorated salary beside the full one. */}
                    {season.seasonStartYear === data.seasonStartYear &&
                    contract.signedSeasonStartYear === data.seasonStartYear &&
                    contract.source === "signing" &&
                    season.capHit > 0 &&
                    season.capHit < season.salary ? (
                      <span
                        className="block text-[11px] text-brand-muted"
                        data-testid="prorated-salary"
                      >
                        {money(season.capHit)} prorated
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={`py-1.5 text-right font-medium ${
                      status === "Active"
                        ? "text-brand-cta-dark"
                        : "text-brand-muted"
                    }`}
                  >
                    {status}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className={`${card} divide-y divide-brand-border py-1`}>
        {(
          [
            ["Average per year", aav === null ? "—" : money(aav)],
            [
              "Years left",
              `${contract.yearsRemaining} yr${contract.yearsRemaining === 1 ? "" : "s"}`,
            ],
            ["Bird years", data.league ? String(data.league.birdYears) : "—"],
            [
              contract.rfaOnExpiry ? "Restricted free agent" : "Free agent",
              `After ${seasonLabel(contract.endSeasonStartYear)}`,
            ],
          ] as const
        ).map(([label, val]) => (
          <div key={label} className="flex justify-between py-2 text-sm">
            <span className="text-brand-muted">{label}</span>
            <span className="font-semibold text-brand-dark">{val}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function StatsTab({
  data,
  avora,
}: {
  data: PlayerProfile;
  avora: AvoraPlayer | undefined;
}) {
  const shown = avora?.shown ?? null;
  const averages = data.seasonAverages;

  const scored = shown
    ? AVORA_CATEGORIES.map(({ key, label }) => ({
        label,
        z: shown.categories[key],
      }))
    : [];
  const values = scored.filter(
    (c): c is { label: string; z: number } => c.z !== null,
  );
  const peak = Math.max(0.01, ...values.map((c) => Math.abs(c.z)));
  const sorted = [...values].sort((a, b) => b.z - a.z);
  const best = sorted.filter((c) => c.z > 0).slice(0, 2);
  const weakest =
    sorted.length && sorted[sorted.length - 1].z < 0
      ? sorted[sorted.length - 1]
      : null;

  const perGame: [string, string][] = averages
    ? [
        ["Points", averages.pts.toFixed(1)],
        ["Rebounds", averages.reb.toFixed(1)],
        ["Assists", averages.ast.toFixed(1)],
        ["Steals", averages.stl.toFixed(1)],
        ["Blocks", averages.blk.toFixed(1)],
        ["3-pointers made", averages.threes.toFixed(1)],
        ["Field goal %", `${averages.fgPct.toFixed(1)}%`],
        ["Free throw %", `${averages.ftPct.toFixed(1)}%`],
        ["Turnovers", averages.to.toFixed(1)],
        ["Games played", String(averages.gamesPlayed)],
      ]
    : [];

  return (
    <>
      <div className={card} data-testid="category-profile">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-bold text-brand-dark">Category profile</p>
          {shown?.score !== null && shown?.score !== undefined ? (
            <p className="text-xs font-semibold text-brand-dark">
              Total {shown.score > 0 ? "+" : ""}
              {shown.score.toFixed(2)}
            </p>
          ) : null}
        </div>
        {!shown ? (
          <p className="mt-2 text-xs text-brand-muted">
            Avora has not scored this player yet.
          </p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-9 gap-1">
              {scored.map(({ label, z }) => (
                <div key={label} className="flex flex-col items-center">
                  <div className="flex h-12 w-full items-end justify-center">
                    {z !== null && z > 0 ? (
                      <div
                        className="w-4 rounded-t bg-emerald-500"
                        style={{ height: `${(z / peak) * 100}%` }}
                      />
                    ) : null}
                  </div>
                  <div className="h-px w-full bg-brand-border" />
                  <div className="flex h-12 w-full items-start justify-center">
                    {z !== null && z < 0 ? (
                      <div
                        className="w-4 rounded-b bg-red-400"
                        style={{ height: `${(-z / peak) * 100}%` }}
                      />
                    ) : null}
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-brand-muted">
                    {label}
                  </p>
                  <p className="text-[10px] text-brand-dark">
                    {z === null ? "—" : `${z > 0 ? "+" : ""}${z.toFixed(2)}`}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-brand-muted">
              Up is a strength, down is a weakness.
              {best.length
                ? ` Best: ${best.map((c) => c.label).join(" and ")}.`
                : ""}
              {weakest ? ` Weakest: ${weakest.label}.` : ""}
            </p>
          </>
        )}
      </div>

      <div className={card}>
        <p className="text-sm font-bold text-brand-dark">
          {averages ? `${seasonLabel(averages.season)} per game` : "Per game"}
        </p>
        {perGame.length === 0 ? (
          <p className="mt-2 text-xs text-brand-muted">
            No games have been synced for this player yet.
          </p>
        ) : (
          <div className="mt-1 divide-y divide-brand-border">
            {perGame.map(([label, val]) => (
              <div key={label} className="flex justify-between py-1.5 text-sm">
                <span className="text-brand-muted">{label}</span>
                <span className="font-semibold text-brand-dark">{val}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={card}>
        <p className={sectionLabel}>Career stats</p>
        {data.career.length === 0 ? (
          <p className="mt-2 text-xs text-brand-muted">
            No seasons have been synced for this player yet.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[440px] text-xs">
              <thead>
                <tr className="text-[10px] uppercase text-brand-muted">
                  <th className="text-left font-semibold">Season</th>
                  <th className="text-left font-semibold">Team</th>
                  <th className="text-center font-semibold">GP</th>
                  <th className="text-center font-semibold">PPG</th>
                  <th className="text-center font-semibold">RPG</th>
                  <th className="text-center font-semibold">APG</th>
                  <th className="text-center font-semibold">SPG</th>
                  <th className="text-center font-semibold">FG%</th>
                  <th className="text-center font-semibold">3P%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {data.career.map((season) => (
                  <tr key={season.season}>
                    <td className="py-1.5 font-medium text-brand-dark">
                      {seasonLabel(season.season)}
                    </td>
                    <td className="py-1.5 text-brand-muted">
                      {season.team ?? "—"}
                    </td>
                    <td className="py-1.5 text-center">{season.gamesPlayed}</td>
                    <td className="py-1.5 text-center">
                      {season.pts.toFixed(1)}
                    </td>
                    <td className="py-1.5 text-center">
                      {season.reb.toFixed(1)}
                    </td>
                    <td className="py-1.5 text-center">
                      {season.ast.toFixed(1)}
                    </td>
                    <td className="py-1.5 text-center">
                      {season.stl.toFixed(1)}
                    </td>
                    <td className="py-1.5 text-center">
                      {season.fgPct.toFixed(1)}%
                    </td>
                    <td className="py-1.5 text-center">
                      {season.fg3Pct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/** Tap a game for steals, blocks, shooting and turnovers. */
function GameLogTab({ data }: { data: PlayerProfile }) {
  const [open, setOpen] = useState<string | null>(null);
  if (data.gameLog.length === 0) {
    return (
      <div className={card}>
        <p className="text-sm text-brand-muted">No games synced yet.</p>
      </div>
    );
  }
  return (
    <div className={card}>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-[10px] uppercase text-brand-muted">
            <th className="text-left font-semibold">Game</th>
            <th className="text-center font-semibold">PTS</th>
            <th className="text-center font-semibold">REB</th>
            <th className="text-center font-semibold">AST</th>
            <th className="text-center font-semibold">3PM</th>
            <th className="text-right font-semibold">Result</th>
          </tr>
        </thead>
        <tbody>
          {data.gameLog.map((row) => {
            const key = `${row.date}-${row.opponent ?? "?"}`;
            const result = resultLabel(row);
            return [
              <tr
                key={key}
                onClick={() => setOpen(open === key ? null : key)}
                className="cursor-pointer border-t border-brand-border hover:bg-brand-soft"
              >
                <td className="py-2">
                  <span className="block font-medium text-brand-dark">
                    {gameDate(row.date)}
                  </span>
                  <span className="text-brand-muted">{opponentLabel(row)}</span>
                </td>
                <td className="py-2 text-center">{row.pts}</td>
                <td className="py-2 text-center">{row.reb}</td>
                <td className="py-2 text-center">{row.ast}</td>
                <td className="py-2 text-center">{row.threes}</td>
                <td
                  className={`py-2 text-right font-semibold ${
                    result === null
                      ? "text-brand-muted"
                      : row.won
                        ? "text-brand-cta-dark"
                        : "text-red-500"
                  }`}
                >
                  {result ?? "—"}
                </td>
              </tr>,
              open === key ? (
                <tr key={`${key}-more`} className="bg-brand-soft">
                  <td colSpan={6} className="px-2 py-2 text-brand-dark">
                    {row.stl} STL · {row.blk} BLK · FG {row.fgm}/{row.fga} (
                    {pct(row.fgm, row.fga)}%) · FT {row.ftm}/{row.fta} (
                    {pct(row.ftm, row.fta)}%) · {row.to} TO
                  </td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-brand-muted">
        Tap a game for steals, blocks, shooting and turnovers.
      </p>
    </div>
  );
}

const isAllFantasy = (h: PlayerHonor) =>
  h.honor === "mvfp" ||
  h.honor === "allFantasy1" ||
  h.honor === "allFantasy2" ||
  h.honor === "allFantasy3";

/**
 * Supermax eligibility, honors, and how honors are earned. The three rules
 * mirror the server's own check: All-Fantasy last season, or in two of the
 * last three, or MVFP in any of the last three.
 */
function AwardsTab({
  honors,
  loading,
  seasonStartYear,
}: {
  honors: PlayerHonor[] | undefined;
  loading: boolean;
  seasonStartYear: number;
}) {
  const list = honors ?? [];
  const recent = [1, 2, 3].map((n) => seasonStartYear - n);
  const allFantasyIn = (season: number) =>
    list.some((h) => h.season === season && isAllFantasy(h));
  const rules: [string, boolean][] = [
    ["All-Fantasy team last season", allFantasyIn(seasonStartYear - 1)],
    [
      "All-Fantasy team in 2 of the last 3 seasons",
      recent.filter(allFantasyIn).length >= 2,
    ],
    [
      "MVFP in any of the last 3 seasons",
      list.some((h) => h.honor === "mvfp" && recent.includes(h.season)),
    ],
  ];
  const eligible = rules.some(([, met]) => met);
  const sorted = [...list].sort((a, b) => b.season - a.season);

  return (
    <>
      <div className={card} data-testid="supermax-card">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-brand-dark">
            Supermax eligibility
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              eligible
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {eligible ? "Eligible" : "Not eligible"}
          </span>
        </div>
        <ul className="mt-2 space-y-1.5">
          {rules.map(([label, met]) => (
            <li key={label} className="flex items-center gap-2 text-sm">
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                  met
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-200 text-slate-500"
                }`}
              >
                {met ? "✓" : "–"}
              </span>
              <span className={met ? "text-brand-dark" : "text-brand-muted"}>
                {label}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-brand-muted">
          Meeting any one rule qualifies. The same rules apply to the 30%
          rookie-extension max.
        </p>
      </div>

      <div className={card}>
        <p className={sectionLabel}>Honors</p>
        {loading ? (
          <p className="py-4 text-center text-xs text-brand-muted">
            Loading honors…
          </p>
        ) : sorted.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-sm font-semibold text-brand-dark">
              No honors yet
            </p>
            <p className="text-xs text-brand-muted">
              Honors he earns appear here by season, newest first
            </p>
          </div>
        ) : (
          <ul className="mt-1 divide-y divide-brand-border">
            {sorted.map((h) => (
              <li
                key={`${h.season}-${h.honor}-${h.category}`}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-brand-dark">
                    {h.label}
                  </span>
                  <span className="text-xs text-brand-muted">
                    {h.source === "league"
                      ? "Entered by the commissioner"
                      : h.rank
                        ? `Locked rank #${h.rank}`
                        : h.value !== null
                          ? h.category === "fgPct" || h.category === "ftPct"
                            ? `Impact ${h.value > 0 ? "+" : ""}${h.value.toFixed(2)}`
                            : `${h.value.toFixed(1)} per game`
                          : ""}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-brand-muted">
                  {h.seasonLabel}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={card}>
        <p className={sectionLabel}>How honors are earned</p>
        <div className="mt-1 divide-y divide-brand-border">
          {(
            [
              ["MVFP", "Locked rank #1"],
              ["All-Fantasy 1st Team", "Ranks #1–5"],
              ["All-Fantasy 2nd Team", "Ranks #6–10"],
              ["All-Fantasy 3rd Team", "Ranks #11–15"],
              ["All-Category Team", "Leader in each of 8 categories"],
            ] as const
          ).map(([honor, rule]) => (
            <div key={honor} className="flex justify-between py-1.5 text-sm">
              <span className="font-semibold text-brand-dark">{honor}</span>
              <span className="text-brand-muted">{rule}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-brand-muted">
          Set at the end of the regular season. Players need 15+ games that
          season. All-Category is display only and doesn&apos;t affect
          contracts.
        </p>
      </div>
    </>
  );
}

/** V8 item 4: how a contract in his league history was signed. */
function signedLabel(contract: PlayerHistoryContract) {
  if (contract.contractType === "tenDay") return "10-day";
  if (contract.contractType === "rookieScale") return "Rookie scale";
  if (contract.contractType === "veteranMinimum") return "Minimum";
  switch (contract.source) {
    case "import":
      return "Imported";
    case "startupSeed":
      return "Startup draft";
    case "waiverClaim":
      return "Waiver claim";
    case "commissionerEdit":
      return "Entered by the commissioner";
    default:
      return "Free agency";
  }
}

/**
 * V8 item 4: every contract he has had in this league, from its history:
 * the team, the seasons and salary, how it was signed and how it ended.
 */
function ContractHistory({
  leagueId,
  playerId,
  currentId,
}: {
  leagueId: number;
  playerId: number;
  currentId: number | null;
}) {
  const { data } = usePlayerHistoryQuery({ leagueId, playerId });
  const past = (data?.contracts ?? []).filter((c) => c.id !== currentId);
  if (!data || past.length === 0) return null;

  const ended = (contract: PlayerHistoryContract) => {
    const traded = data.trades.find(
      (t) =>
        t.fromTeamId === contract.teamId &&
        t.at &&
        new Date(t.at) >= new Date(contract.createdAt),
    );
    if (contract.endedHow === "waived") return "Waived";
    if (contract.endedHow === "optionDeclined") {
      return contract.declinedOption
        ? `Option declined for ${seasonLabel(contract.declinedOption.seasonStartYear)}`
        : "Option declined";
    }
    if (contract.endedHow === "expired") return "Expired";
    if (traded) return `Traded to the ${traded.toTeam ?? "another team"}`;
    return contract.isActive ? "Active" : "Ended";
  };

  return (
    <div className={card} data-testid="contract-history">
      <p className="text-sm font-bold text-brand-dark">Contract history</p>
      <ul className="mt-1 divide-y divide-brand-border">
        {[...past].reverse().map((contract) => {
          const total = contract.years.reduce((sum, y) => sum + y.salary, 0);
          return (
            <li key={contract.id} className="py-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-brand-dark">
                  {contract.teamName}
                </span>
                <span className="text-xs text-brand-muted">
                  {seasonLabel(contract.startSeasonStartYear)}
                  {contract.endSeasonStartYear !== contract.startSeasonStartYear
                    ? ` – ${seasonLabel(contract.endSeasonStartYear)}`
                    : ""}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-brand-muted">
                <span>
                  {money(total)} · {signedLabel(contract)}
                </span>
                <span>{ended(contract)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
