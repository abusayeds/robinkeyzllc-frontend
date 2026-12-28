"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useLeagueTeamsQuery } from "@/lib/store/api/endpoints/teamApi";
import {
  useTeamRosterQuery,
  type RosterPlayer,
} from "@/lib/store/api/endpoints/rosterApi";
import { useMyLeaguesQuery } from "@/lib/store/api/endpoints/leagueApi";
import { useAppSelector } from "@/lib/store/hooks";
import { usePayrollOutlookQuery } from "@/lib/store/api/endpoints/salaryApi";
import { useLeagueSettingsQuery } from "@/lib/store/api/endpoints/leagueSettingsApi";
import { useTradeExceptionsQuery } from "@/lib/store/api/endpoints/tradeApi";
import ContractsTable from "./ContractsTable";
import ContractsSummaryCard from "./ContractsSummaryCard";
import ContractsSections from "./ContractsSections";
import ContractsPlayerList from "./ContractsPlayerList";
import ContractActionSheet from "./ContractActionSheet";
import { TradeExceptionsCard } from "./ContractsExtras";
import {
  CapHoldsNote,
  ColorKey,
  holdIndex,
  orderedActions,
  sortPlayers,
  type DeadCell,
  type SortState,
} from "./contractsShared";
import { useContractActionsQuery } from "@/lib/store/api/endpoints/contractActionsApi";
import ContractActionMenu, {
  type ActionChoice,
} from "./contract-actions/ContractActionMenu";
import ContractActionHost from "./contract-actions/ContractActionHost";
import PlayerDetailModal from "./PlayerDetailModal";
import { CONTRACTS_SUBNAV } from "./subnav";
import TeamSelector from "./TeamSelector";
import { useViewedTeam } from "./viewedTeam";
import OfferSentModal from "@/components/ui/OfferSentModal";

/**
 * V6 (client notes page 39) — the Contracts page always shows 7 seasons,
 * whatever the league's draft pick trading years are set to.
 */
const CONTRACT_SEASONS = 7;

/**
 * V8 item 12 — the Contracts page as the client drew it: one summary card
 * whose season drives the whole page, three closed sections, and the table
 * (a list on a phone, with a Full table switch).
 */
export default function ContractsPage() {
  const pathname = usePathname();
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;

  const { data: memberships = [] } = useMyLeaguesQuery(undefined, {
    skip: !leagueId,
  });
  const myTeamId = useMemo(
    () =>
      memberships.find((league) => league.id === leagueId)?.team?.id ?? null,
    [memberships, leagueId],
  );

  const { data: teamList } = useLeagueTeamsQuery(leagueId as number, {
    skip: !leagueId,
  });
  const teams = useMemo(() => teamList?.teams ?? [], [teamList]);

  const [activeTeamId, setViewTeamId] = useViewedTeam(myTeamId, teams);

  const { data, isLoading } = useTeamRosterQuery(
    { leagueId: leagueId as number, teamId: activeTeamId as number },
    { skip: !leagueId || !activeTeamId },
  );

  const [detail, setDetail] = useState<number | null>(null);
  // The season picked in the summary card; everything on the page reads it.
  const [openSeason, setOpenSeason] = useState<number | null>(null);
  const [sort, setSort] = useState<SortState>({ by: "name", dir: "asc" });
  const [sheetFor, setSheetFor] = useState<RosterPlayer | null>(null);
  const [acting, setActing] = useState<{
    player: RosterPlayer;
    choice: ActionChoice;
  } | null>(null);
  const closeAction = useCallback(() => setActing(null), []);
  // V8 item 11: an extension offer's answer is a popup, not the notice bar.
  const [offerSent, setOfferSent] = useState<{
    message: string;
    ok: boolean;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isMyTeam = activeTeamId !== null && activeTeamId === myTeamId;

  // V6 Part 3 — each player's actions. Only the team's owner and co-owner
  // get any (canAct); everyone else sees View player card only.
  const { data: menus } = useContractActionsQuery(
    { leagueId: leagueId as number, teamId: activeTeamId as number },
    { skip: !leagueId || !activeTeamId },
  );
  const actionsBy = useMemo(
    () =>
      new Map(
        (menus?.canAct ? menus.players : []).map((row) => [
          row.leaguePlayerId,
          orderedActions(row.actions),
        ]),
      ),
    [menus],
  );

  const { data: outlook } = usePayrollOutlookQuery(
    {
      leagueId: leagueId as number,
      teamId: activeTeamId as number,
      seasons: CONTRACT_SEASONS,
    },
    { skip: !leagueId || !activeTeamId },
  );

  const { data: settings } = useLeagueSettingsQuery(leagueId as number, {
    skip: !leagueId,
  });

  const { data: tradeExceptions = [] } = useTradeExceptionsQuery(
    { leagueId: leagueId as number, teamId: activeTeamId as number },
    { skip: !leagueId || !activeTeamId },
  );

  const seasons = useMemo(() => {
    if (outlook && outlook.seasons.length > 0) {
      return outlook.seasons.map((season) => season.seasonStartYear);
    }
    if (!data) return [];
    return Array.from(
      { length: CONTRACT_SEASONS },
      (_, index) => data.seasonStartYear + index,
    );
  }, [outlook, data]);
  const selected = openSeason ?? seasons[0] ?? 0;

  const holdCells = useMemo(() => data?.capHoldCells ?? [], [data]);
  const holds = useMemo(() => holdIndex(holdCells), [holdCells]);
  const dead = useMemo<DeadCell[]>(
    () =>
      data
        ? (data.deadMoneyCells ??
          data.deadMoneyRows.map((row) => ({
            ...row,
            seasonStartYear: data.seasonStartYear,
          })))
        : [],
    [data],
  );
  const players = useMemo(() => data?.players ?? [], [data]);
  const sorted = useMemo(
    () => sortPlayers(players, sort, holds),
    [players, sort, holds],
  );
  const nameOf = useCallback(
    (leaguePlayerId: number) =>
      players.find((player) => player.id === leaguePlayerId)?.name ??
      data?.capHoldRows.find((row) => row.leaguePlayerId === leaguePlayerId)
        ?.name ??
      "Cap hold",
    [players, data],
  );

  // A season heading selects that season and sorts by it; again reverses.
  const onSeasonHeader = (year: number) => {
    setOpenSeason(year);
    setSort((now) =>
      now.by === "season" && now.year === year
        ? { ...now, dir: now.dir === "asc" ? "desc" : "asc" }
        : { by: "season", year, dir: "desc" },
    );
  };
  const onPlayerHeader = () =>
    setSort((now) =>
      now.by === "name"
        ? { by: "name", dir: now.dir === "asc" ? "desc" : "asc" }
        : { by: "name", dir: "asc" },
    );

  if (!leagueId) {
    return (
      <p className="text-sm text-brand-muted">
        Choose a league to see its contracts.
      </p>
    );
  }

  if (teams.length === 0) {
    return (
      <div className="rounded-xl border border-brand-border bg-white p-8 text-center shadow-card">
        <p className="text-sm font-semibold text-brand-dark">
          This league has no teams yet.
        </p>
        <p className="mt-1 text-sm text-brand-muted">
          The commissioner creates them from the league office.
        </p>
      </div>
    );
  }

  const openOutlook =
    outlook?.seasons.find((season) => season.seasonStartYear === selected) ??
    outlook?.seasons[0];

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-brand-dark">Contracts</h1>
          <nav className="mt-2 hidden items-center gap-5 lg:flex">
            {CONTRACTS_SUBNAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`relative pb-1.5 text-sm transition ${
                  pathname === item.href
                    ? "font-semibold text-brand-dark"
                    : "font-medium text-brand-muted hover:text-brand-dark"
                }`}
              >
                {item.label}
                {pathname === item.href ? (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand-cta-dark" />
                ) : null}
              </a>
            ))}
          </nav>
        </div>
        {/* On a phone the picker shares the title's row, so it is capped. */}
        <div className="w-44 shrink-0 lg:w-auto [&>select]:w-full">
          <TeamSelector
            teams={teams}
            value={activeTeamId}
            onChange={setViewTeamId}
            myTeamId={myTeamId}
          />
        </div>
      </div>

      {/* Phone: Contracts / Draft Picks as one pill switch. */}
      <nav className="flex rounded-full bg-brand-soft p-1 lg:hidden">
        {CONTRACTS_SUBNAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={`flex-1 rounded-full py-2 text-center text-sm font-semibold transition ${
              pathname === item.href
                ? "bg-white text-brand-dark shadow-sm"
                : "text-brand-muted"
            }`}
          >
            {item.label}
          </a>
        ))}
      </nav>

      {notice ? (
        <div className="flex items-start justify-between gap-2 rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 text-xs font-semibold text-brand-muted hover:text-brand-dark"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {isLoading || !data ? (
        <p className="text-sm text-brand-muted">Loading…</p>
      ) : (
        <>
          {outlook && outlook.seasons.length > 0 ? (
            <ContractsSummaryCard
              seasons={outlook.seasons}
              selected={selected}
              onSelect={setOpenSeason}
              capGrowthPct={settings?.capGrowthPct ?? null}
            />
          ) : null}

          {openOutlook ? (
            <ContractsSections
              season={openOutlook}
              taxHistory={outlook?.taxHistory}
              standard={data.counts.standard}
              twoWay={data.counts.twoWay}
              maxRosterSize={data.rules?.maxRosterSize ?? 0}
              maxTwoWay={data.rules?.maxTwoWay ?? 0}
              dead={dead.filter((row) => row.seasonStartYear === selected)}
            />
          ) : null}

          {data.players.length === 0 ? (
            <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
              <p className="text-sm font-semibold text-brand-dark">
                No contracts on this team.
              </p>
              <p className="mt-1 text-sm text-brand-muted">
                Contracts arrive with Player Import, and change through trades
                and free agency.
              </p>
            </div>
          ) : (
            <>
              <section
                className="hidden overflow-hidden rounded-2xl border border-brand-border bg-white shadow-card lg:block"
                data-testid="contracts-table"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border px-6 py-4">
                  <p className="text-[15px] text-brand-muted">
                    <span className="font-bold text-brand-dark">
                      Player contracts
                    </span>{" "}
                    · {data.players.length} player
                    {data.players.length === 1 ? "" : "s"} · click a season or
                    Player to sort
                  </p>
                  <ColorKey />
                </div>
                <ContractsTable
                  players={sorted}
                  seasons={seasons}
                  selected={selected}
                  sort={sort}
                  onSeasonHeader={onSeasonHeader}
                  onPlayerHeader={onPlayerHeader}
                  holds={holds}
                  dead={dead}
                  onView={(player) => setDetail(player.playerId)}
                  renderActions={(player) => (
                    <ContractActionMenu
                      playerName={player.name}
                      actions={actionsBy.get(player.id) ?? []}
                      onView={() => setDetail(player.playerId)}
                      onPick={(choice) => setActing({ player, choice })}
                    />
                  )}
                />
                <div className="border-t border-brand-border px-6 py-3">
                  <CapHoldsNote
                    year={selected}
                    cells={holdCells}
                    nameOf={nameOf}
                  />
                </div>
              </section>

              <div className="lg:hidden">
                <ContractsPlayerList
                  players={data.players}
                  seasons={seasons}
                  selected={selected}
                  onSelect={setOpenSeason}
                  holds={holds}
                  holdCells={holdCells}
                  dead={dead}
                  nameOf={nameOf}
                  onView={(player) => setDetail(player.playerId)}
                  onMore={setSheetFor}
                />
              </div>
            </>
          )}

          <TradeExceptionsCard
            exceptions={tradeExceptions}
            canTrade={isMyTeam}
            leagueId={leagueId}
            myTeamId={myTeamId}
            blockedReason={
              outlook?.taxHistory?.tradeExceptionsBlocked
                ? "Blocked while over the tax line · Repeat taxpayer"
                : null
            }
          />

          <PlayerDetailModal
            playerId={detail}
            leagueId={leagueId}
            onClose={() => setDetail(null)}
          />

          <ContractActionSheet
            key={sheetFor?.id ?? "closed"}
            playerName={sheetFor?.name ?? null}
            actions={sheetFor ? (actionsBy.get(sheetFor.id) ?? []) : []}
            onView={() => sheetFor && setDetail(sheetFor.playerId)}
            onPick={(choice) =>
              sheetFor && setActing({ player: sheetFor, choice })
            }
            onClose={() => setSheetFor(null)}
          />

          {acting && activeTeamId !== null ? (
            <ContractActionHost
              key={`${acting.player.id}-${acting.choice.action.key}`}
              leagueId={leagueId}
              teamId={activeTeamId}
              player={acting.player}
              choice={acting.choice}
              seasonStartYear={data.seasonStartYear}
              capRoomFor={(year) =>
                outlook?.seasons.find((s) => s.seasonStartYear === year)
                  ?.capSpace ?? null
              }
              roster={{
                standard: data.counts.standard,
                minRosterSize: data.rules?.minRosterSize ?? 0,
              }}
              onClose={closeAction}
              onDone={(message, ok = true) => {
                if (acting.choice.action.key === "extension") {
                  setOfferSent({ message, ok });
                } else {
                  setNotice(message);
                }
              }}
            />
          ) : null}
          <OfferSentModal
            message={offerSent?.message ?? null}
            ok={offerSent?.ok}
            onClose={() => setOfferSent(null)}
          />
        </>
      )}
    </div>
  );
}
