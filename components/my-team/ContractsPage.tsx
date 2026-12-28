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
import SeasonCapOverview from "./SeasonCapOverview";
import TaxHistoryCard from "./TaxHistoryCard";
import {
  RosterAndDeadMoneyStrip,
  SeasonExceptionsCard,
  TradeExceptionsCard,
} from "./ContractsExtras";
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
  // Which year card is open. The panel and the grid read the same one, which
  // is what makes a card worth clicking.
  const [openSeason, setOpenSeason] = useState<number | null>(null);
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

  // V6 Part 3 — each player's action menu. Only the team's owner and
  // co-owner get one (canAct); everyone else's view is read-only (3.13), so
  // the column is not drawn at all rather than drawn and refused.
  const { data: menus } = useContractActionsQuery(
    { leagueId: leagueId as number, teamId: activeTeamId as number },
    { skip: !leagueId || !activeTeamId },
  );
  const actionsBy = useMemo(
    () =>
      new Map(
        (menus?.players ?? []).map((row) => [row.leaguePlayerId, row.actions]),
      ),
    [menus],
  );
  const canAct = !!menus?.canAct && menus.players.length > 0;

  // The projection the Payroll Simulator draws, read here rather than
  // recomputed so both pages cannot disagree about the same five seasons.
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

  // Article 7 — what this team holds. Read here rather than inside the card
  // so the page can skip it entirely for a league with exceptions turned off.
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-dark">Contracts</h1>
          <p className="text-sm text-brand-muted">
            Every contract on this team, season by season.
          </p>
        </div>
        <TeamSelector
          teams={teams}
          value={activeTeamId}
          onChange={setViewTeamId}
          myTeamId={myTeamId}
        />
      </div>

      <nav className="flex flex-wrap items-center gap-1 border-b border-brand-border">
        {CONTRACTS_SUBNAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={`relative px-3 py-2.5 text-sm transition ${
              pathname === item.href
                ? "font-semibold text-brand-cta-dark"
                : "font-medium text-brand-muted hover:text-brand-dark"
            }`}
          >
            {item.label}
            {pathname === item.href ? (
              <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-cta" />
            ) : null}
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
            <>
              <SeasonCapOverview
                seasons={outlook.seasons}
                selected={openSeason ?? outlook.seasons[0].seasonStartYear}
                onSelect={setOpenSeason}
                capGrowthPct={settings?.capGrowthPct ?? null}
              />

              {/* V5 — between Team Salary and Exceptions. */}
              {outlook.taxHistory ? (
                <TaxHistoryCard history={outlook.taxHistory} />
              ) : null}

              <SeasonExceptionsCard
                season={
                  outlook.seasons.find(
                    (season) => season.seasonStartYear === openSeason,
                  ) ?? outlook.seasons[0]
                }
              />
            </>
          ) : null}

          <RosterAndDeadMoneyStrip
            standard={data.counts.standard}
            twoWay={data.counts.twoWay}
            maxRosterSize={data.rules?.maxRosterSize ?? 0}
            maxTwoWay={data.rules?.maxTwoWay ?? 0}
            deadMoneyRows={data.deadMoneyRows}
            seasonStartYear={data.seasonStartYear}
          />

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
            // V5: the Contract Breakdown, Roster Summary and Future Outlook
            // cards that sat beside the table were removed at the client's
            // request — the year cards above already carry those figures.
            <div className="min-w-0">
              <ContractsTable
                players={data.players}
                seasons={seasons}
                deadMoneyRows={data.deadMoneyRows}
                capHoldRows={data.capHoldRows}
                capHoldCells={data.capHoldCells ?? []}
                onView={(player) => setDetail(player.playerId)}
                renderActions={
                  canAct
                    ? (player) => (
                        <ContractActionMenu
                          playerName={player.name}
                          actions={actionsBy.get(player.id) ?? []}
                          onPick={(choice) => setActing({ player, choice })}
                        />
                      )
                    : undefined
                }
              />
            </div>
          )}

          <PlayerDetailModal
            playerId={detail}
            leagueId={leagueId}
            onClose={() => setDetail(null)}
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
