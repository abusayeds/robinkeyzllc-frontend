"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FiAlertTriangle, FiSearch } from "react-icons/fi";
import {
  useFreeAgentPoolQuery,
  useLeagueOffersQuery,
  useSubmitOfferMutation,
  useWithdrawOfferMutation,
  type FreeAgent,
  type Offer,
  type OfferInput,
} from "@/lib/store/api/endpoints/freeAgencyApi";
import { useMyLeaguesQuery } from "@/lib/store/api/endpoints/leagueApi";
import { useDfaStatusQuery } from "@/lib/store/api/endpoints/dfaApi";
import DynamicFreeAgencyPage from "./dynamic/DynamicFreeAgencyPage";
import { useAppSelector } from "@/lib/store/hooks";
import PlayerDetailModal from "@/components/my-team/PlayerDetailModal";
import CapOverview, { CapExceptionStrip } from "./CapOverview";
import CompetingOffersModal from "./CompetingOffersModal";
import FreeAgentTable from "./FreeAgentTable";
import OfferHistoryTab from "./OfferHistoryTab";
import OfferSheetModal from "./OfferSheetModal";
import WithdrawOfferModal from "./WithdrawOfferModal";

const TABS = ["All Players", "Signed Players", "Offer Sheet History"] as const;
type Tab = (typeof TABS)[number];

const ALL_POSITIONS = "All Positions";
const TYPES = ["All Types", "UFA", "RFA"] as const;

const errorText = (error: unknown, fallback: string) => {
  const message = (error as { data?: { message?: string } })?.data?.message;
  return message ?? fallback;
};

export default function FreeAgencyPage() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;
  const userName = useAppSelector((s) => s.auth.user?.name);

  // Which team the signed-in user holds here. The active league only records
  // that they have one, not which, so the membership list is the source.
  const { data: memberships = [] } = useMyLeaguesQuery(undefined, {
    skip: !leagueId,
  });
  const myTeamId = useMemo(
    () =>
      memberships.find((league) => league.id === leagueId)?.team?.id ?? null,
    [memberships, leagueId],
  );

  // Dynamic Free Agency leagues get their own page; the auction page below
  // is only for leagues that chose auction-style free agency.
  const { data: dfaStatus, isLoading: statusLoading } = useDfaStatusQuery(
    leagueId as number,
    { skip: !leagueId },
  );
  const isDynamic = dfaStatus?.style === "dynamic";
  const auction = !!dfaStatus && !isDynamic;

  const { data: pool, isLoading } = useFreeAgentPoolQuery(
    { leagueId: leagueId as number, teamId: myTeamId ?? undefined },
    { skip: !leagueId || !auction },
  );
  const { data: board } = useLeagueOffersQuery(leagueId as number, {
    skip: !leagueId || !auction,
  });

  const [submitOffer, { isLoading: submitting }] = useSubmitOfferMutation();
  const [withdrawOffer, { isLoading: withdrawing }] =
    useWithdrawOfferMutation();

  const [tab, setTab] = useState<Tab>("All Players");
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState(ALL_POSITIONS);
  const [type, setType] = useState<string>(TYPES[0]);
  const [offerFor, setOfferFor] = useState<FreeAgent | null>(null);
  const [viewOffers, setViewOffers] = useState<FreeAgent | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<Offer | null>(null);
  const [detailPlayerId, setDetailPlayerId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ?player=<leaguePlayerId> opens the offer form for that player once, when
  // the pool has loaded: the contracts menu's Re-sign links here.
  const params = useSearchParams();
  const preselect = Number(params.get("player")) || null;
  const preselected = useRef(false);
  useEffect(() => {
    if (!preselect || preselected.current || !pool || !myTeamId) return;
    preselected.current = true;
    const player = pool.players.find((p) => p.leaguePlayerId === preselect);
    if (player) setOfferFor(player);
    else setError("That player is not in the free agent pool right now.");
  }, [preselect, pool, myTeamId]);

  // Positions the pool actually has (G / F / C / pairs) — not the five the
  // design drew from a different data source.
  const positions = useMemo(() => {
    const set = new Set<string>();
    for (const player of pool?.players ?? []) {
      if (player.position) set.add(player.position);
    }
    return [ALL_POSITIONS, ...[...set].sort()];
  }, [pool]);

  const players = useMemo(() => {
    const all = pool?.players ?? [];
    const needle = search.trim().toLowerCase();

    return all.filter((player) => {
      if (needle && !player.name.toLowerCase().includes(needle)) return false;
      if (position !== ALL_POSITIONS && player.position !== position)
        return false;
      if (type !== TYPES[0] && player.faType !== type) return false;
      return true;
    });
  }, [pool, search, position, type]);

  const myOffers = useMemo(
    () => (board?.offers ?? []).filter((offer) => offer.team.id === myTeamId),
    [board, myTeamId],
  );
  const pendingCount = myOffers.filter((o) => o.status === "pending").length;

  // Everyone the league has signed out of free agency this season, not just
  // this team: the tab is a league-wide record of who went where.
  const signed = useMemo(
    () => (board?.offers ?? []).filter((offer) => offer.status === "accepted"),
    [board],
  );

  const send = async (offer: OfferInput) => {
    if (!leagueId || !myTeamId) return;
    setError(null);
    try {
      await submitOffer({ leagueId, teamId: myTeamId, offer }).unwrap();
      setOfferFor(null);
      setTab("Offer Sheet History");
    } catch (e) {
      setError(errorText(e, "That offer could not be sent."));
    }
  };

  const confirmWithdraw = async () => {
    if (!leagueId || !withdrawTarget) return;
    setError(null);
    try {
      await withdrawOffer({ leagueId, offerId: withdrawTarget.id }).unwrap();
      setWithdrawTarget(null);
    } catch (e) {
      setError(errorText(e, "That offer could not be withdrawn."));
    }
  };

  if (!leagueId) {
    return (
      <p className="text-sm text-brand-muted">
        Choose a league to see its free agents.
      </p>
    );
  }

  if (statusLoading || !dfaStatus) {
    return <p className="text-sm text-brand-muted">Loading…</p>;
  }

  if (isDynamic) {
    return (
      <DynamicFreeAgencyPage
        leagueId={leagueId}
        myTeamId={myTeamId}
        status={dfaStatus}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">Free Agency</h1>
        <p className="text-sm text-brand-muted">
          Available free agents across the league and your active offers.
        </p>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">
          <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {pool && !pool.windowOpen ? (
        <div className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-700">
          Free agency is closed.
          {pool.window
            ? ` ${pool.window.title} is on the calendar, but today is outside it.`
            : " No free agency period is on this league's calendar."}{" "}
          Offers can still be made, and will be flagged.
        </div>
      ) : null}

      {/* The design names the league and the owner under the team; only
          the page knows either. */}
      <CapOverview
        team={pool?.team ?? null}
        subtitle={
          [activeLeague?.name, userName ? `GM ${userName}` : null]
            .filter(Boolean)
            .join(" · ") || null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-brand-border bg-white p-1">
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                tab === item
                  ? "bg-brand-cta/15 font-semibold text-brand-cta-dark"
                  : "font-medium text-brand-muted hover:text-brand-dark"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {item}
                {item === "Offer Sheet History" && pendingCount > 0 ? (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-cta px-1 text-[10px] font-bold text-white">
                    {pendingCount}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>

        <CapExceptionStrip team={pool?.team ?? null} />
      </div>

      {isLoading ? <p className="text-sm text-brand-muted">Loading…</p> : null}

      {tab === "All Players" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <FiSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search free agents..."
                className="w-full rounded-lg border border-brand-border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-cta"
              />
            </div>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="rounded-lg border border-brand-border bg-white px-3 py-2 text-sm outline-none focus:border-brand-cta"
            >
              {positions.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-lg border border-brand-border bg-white px-3 py-2 text-sm outline-none focus:border-brand-cta"
            >
              {TYPES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>

          {!isLoading && (pool?.players.length ?? 0) === 0 ? (
            <div className="rounded-xl border border-brand-border bg-white p-10 text-center shadow-card">
              <p className="text-sm font-semibold text-brand-dark">
                No free agents in this league.
              </p>
              <p className="mt-1 text-sm text-brand-muted">
                Players reach free agency when a contract expires or a team
                releases them.
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-brand-muted">
                Showing {players.length} of {pool?.players.length ?? 0} free
                agents
              </p>
              <FreeAgentTable
                players={players}
                canOffer={Boolean(myTeamId)}
                onOffer={setOfferFor}
                onViewOffers={setViewOffers}
                onViewPlayer={(player) => setDetailPlayerId(player.playerId)}
              />
              {!myTeamId ? (
                <p className="text-xs text-brand-muted">
                  You do not hold a team in this league, so you can look but not
                  bid.
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {tab === "Signed Players" ? (
        signed.length === 0 ? (
          <div className="rounded-xl border border-brand-border bg-white p-10 text-center text-sm text-brand-muted shadow-card">
            No players signed this off-season yet.
          </div>
        ) : (
          <OfferHistoryTab offers={signed} onWithdraw={null} />
        )
      ) : null}

      {tab === "Offer Sheet History" ? (
        <OfferHistoryTab
          offers={myOffers}
          onWithdraw={setWithdrawTarget}
          // What the other teams bid, for a player this team has already
          // bid on — which is the only case the privacy rule allows.
          onViewOffers={(offer) => {
            const player = (pool?.players ?? []).find(
              (row) => row.leaguePlayerId === offer.player.leaguePlayerId,
            );
            if (player) setViewOffers(player);
          }}
          // Modifying reopens the offer sheet: submitting again replaces the
          // team's existing bid, which is what the endpoint already does.
          onModify={(offer) => {
            const player = (pool?.players ?? []).find(
              (row) => row.leaguePlayerId === offer.player.leaguePlayerId,
            );
            if (player) setOfferFor(player);
          }}
        />
      ) : null}

      <OfferSheetModal
        player={offerFor}
        team={pool?.team ?? null}
        seasonStartYear={pool?.seasonStartYear ?? 0}
        busy={submitting}
        error={error}
        onClose={() => {
          setOfferFor(null);
          setError(null);
        }}
        onSubmit={(offer) => void send(offer)}
      />

      <CompetingOffersModal
        player={viewOffers}
        seasonStartYear={pool?.seasonStartYear ?? 0}
        onClose={() => setViewOffers(null)}
      />

      <WithdrawOfferModal
        offer={withdrawTarget}
        busy={withdrawing}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={() => void confirmWithdraw()}
      />

      <PlayerDetailModal
        playerId={detailPlayerId}
        leagueId={leagueId}
        onClose={() => setDetailPlayerId(null)}
      />
    </div>
  );
}
