"use client";

import { Fragment, useEffect, useState } from "react";
import { FiChevronDown, FiChevronRight, FiSearch } from "react-icons/fi";
import {
  AVORA_CATEGORIES,
  useAvoraPlayerQuery,
  useAvoraRankingsQuery,
  type AvoraRow,
  type ContractRankSource,
} from "@/lib/store/api/endpoints/rankingsApi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import { useAppSelector } from "@/lib/store/hooks";
import PlayerDetailModal from "@/components/my-team/PlayerDetailModal";

// V6 Phase 1 (PDF pages 1-5): Avora's own rankings, the same in every
// league. One rank is shown: Live Rank during the regular season, the last
// locked rank in the offseason. The nine category scores sit beside it so an
// owner can see why a player ranks where he does.

const PAGE = 100;

const seasonLabel = (season: number) =>
  `${season}-${String((season + 1) % 100).padStart(2, "0")}`;

const formatDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const fixed = (value: number | null, places = 2) =>
  value === null ? "—" : value.toFixed(places);

/** Green above the pool average, red below; stronger the further away. */
function zClass(value: number | null) {
  if (value === null) return "text-brand-muted";
  if (value >= 1.5) return "bg-emerald-100 text-emerald-800";
  if (value >= 0.5) return "bg-emerald-50 text-emerald-700";
  if (value <= -1.5) return "bg-red-100 text-red-700";
  if (value <= -0.5) return "bg-red-50 text-red-600";
  return "text-brand-dark";
}

const SOURCE_LABEL: Record<ContractRankSource, string> = {
  live: "This season",
  priorLocked: "Last season's locked rank",
  unranked: "Unranked",
};

function ContractCell({ row }: { row: AvoraRow }) {
  if (row.contractSource === "unranked" || row.contractRank === null) {
    return <span className="text-brand-muted">Unranked</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="font-semibold text-brand-dark">#{row.contractRank}</span>
      {row.contractSource === "priorLocked" ? (
        <span
          className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
          title="Under 15 games this season: last season's locked rank is used for contracts until he reaches 15."
        >
          Last season
        </span>
      ) : null}
    </span>
  );
}

/**
 * V7 item 7: a season he did not reach the game cutoff in is left out of
 * the blend (the same test the server blends with: no score of his own).
 */
function LeftOut({ cutoff }: { cutoff: number }) {
  return (
    <td colSpan={3} className="py-1.5 pr-3 text-brand-muted">
      Under {cutoff} games, left out
    </td>
  );
}

function PlayerDetail({
  playerId,
  cutoff,
}: {
  playerId: number;
  cutoff: number;
}) {
  const { data, isLoading, error } = useAvoraPlayerQuery({ playerId });

  if (isLoading) {
    return <p className="text-sm text-brand-muted">Loading…</p>;
  }
  if (error || !data) {
    return (
      <p className="text-sm text-red-600">
        {getApiErrorMessage(error, "Could not load this player.")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold text-brand-dark">
          Contract value blend ({data.blend.label})
        </span>
        {data.blend.parts.length === 0 ? (
          <span className="text-brand-muted">
            No season counts yet: valued at his minimum.
          </span>
        ) : (
          <span className="text-brand-dark">
            {data.blend.parts
              .map((p) => `${seasonLabel(p.season)} ${p.pct}%`)
              .join(" · ")}{" "}
            → score <b>{fixed(data.blend.score)}</b>
          </span>
        )}
        {data.askUsesPreviousSeason ? (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
            Ask based on previous season
          </span>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-brand-muted">
              <th className="py-1.5 pr-3 font-semibold">Season</th>
              <th className="py-1.5 pr-3 font-semibold">GP</th>
              <th className="py-1.5 pr-3 font-semibold">Score</th>
              <th className="py-1.5 pr-3 font-semibold">Season rank</th>
              <th className="py-1.5 pr-3 font-semibold">Locked Contract Rank</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {data.live ? (
              <tr>
                <td className="py-1.5 pr-3 text-brand-dark">
                  {seasonLabel(data.live.season)} (live)
                </td>
                <td className="py-1.5 pr-3">{data.live.gamesPlayed}</td>
                {data.live.contractSource !== "live" ? (
                  <LeftOut cutoff={cutoff} />
                ) : (
                  <>
                    <td className="py-1.5 pr-3">{fixed(data.live.score)}</td>
                    <td className="py-1.5 pr-3">
                      {data.live.liveRank ? `#${data.live.liveRank}` : "—"}
                    </td>
                    <td className="py-1.5 pr-3 text-brand-muted">
                      {data.live.contractRank
                        ? `Now #${data.live.contractRank} (${SOURCE_LABEL[data.live.contractSource].toLowerCase()})`
                        : "Unranked"}
                    </td>
                  </>
                )}
              </tr>
            ) : null}
            {data.seasons.map((s) => (
              <tr key={s.season}>
                <td className="py-1.5 pr-3 text-brand-dark">
                  {seasonLabel(s.season)}
                  {s.origin === "backfill" ? (
                    <span className="ml-1 text-brand-muted">(backfill)</span>
                  ) : null}
                </td>
                <td className="py-1.5 pr-3">{s.gamesPlayed}</td>
                {s.carriedFromSeason !== null ||
                s.contractSource !== "live" ||
                s.score === null ? (
                  <LeftOut cutoff={cutoff} />
                ) : (
                  <>
                    <td className="py-1.5 pr-3">{fixed(s.score)}</td>
                    <td className="py-1.5 pr-3">
                      {s.liveRank ? `#${s.liveRank}` : "—"}
                    </td>
                    <td className="py-1.5 pr-3">
                      {s.contractRank ? `#${s.contractRank}` : "Unranked"}
                      {s.carriedFromSeason ? (
                        <span className="ml-1 text-brand-muted">
                          (carried from {seasonLabel(s.carriedFromSeason)})
                        </span>
                      ) : null}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AvoraRankingsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);
  // V6 Phase 3: the player card (category scores, Awards tab) from here.
  const leagueId = useAppSelector((s) => s.activeLeague.current?.id);
  const [card, setCard] = useState<number | null>(null);

  // Search as the owner types, without a request per key.
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(search.trim());
      setLimit(PAGE);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const { data, isFetching, error } = useAvoraRankingsQuery({
    search: query || undefined,
    limit,
  });

  const heading =
    data?.mode === "live" && data.season !== null
      ? `Live Rank · ${seasonLabel(data.season)}`
      : data?.mode === "locked" && data.season !== null
        ? `Locked ranks · ${seasonLabel(data.season)}`
        : "Avora rankings";

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-brand-dark">
              {heading}
            </h2>
            <p className="mt-0.5 max-w-3xl text-sm text-brand-muted">
              Every player is scored each night from his per-game stats in all
              nine categories, against the top 300 players. The same ranking
              is used in every league. Contract money comes from a blend of
              his last three seasons&apos; scores. A season counts once he
              plays {data?.gameCutoff ?? 15} games.
            </p>
          </div>
          {data?.runDate ? (
            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-dark">
              Updated {formatDay(data.runDate)}
            </span>
          ) : null}
        </div>
        {data ? (
          <p className="mt-3 text-xs text-brand-muted">
            Category weights:{" "}
            {AVORA_CATEGORIES.map(
              (c) => `${c.label} ${data.weights[c.key].toFixed(2)}`,
            ).join(" · ")}
          </p>
        ) : null}
      </section>

      <div className="relative max-w-sm">
        <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search players…"
          className="w-full rounded-xl border border-brand-border bg-white py-2.5 pl-9 pr-3 text-sm text-brand-dark outline-none focus:border-brand-cta"
        />
      </div>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {getApiErrorMessage(error, "Could not load the rankings.")}
        </p>
      ) : null}

      {data && data.mode === null ? (
        <p className="rounded-xl border border-brand-border bg-white p-5 text-sm text-brand-muted">
          No rankings yet. They are calculated every night at 3 AM Eastern once
          NBA games have been synced.
        </p>
      ) : null}

      {data && data.rows.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-brand-border bg-white shadow-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-border bg-brand-soft/40 text-left text-[11px] uppercase tracking-wide text-brand-muted">
                <th className="sticky left-0 z-10 w-14 min-w-[3.5rem] bg-white px-3 py-2.5 font-semibold">
                  Rank
                </th>
                <th className="sticky left-14 z-10 bg-white px-3 py-2.5 font-semibold">
                  Player
                </th>
                <th className="px-2 py-2.5 text-right font-semibold">GP</th>
                <th className="px-2 py-2.5 text-right font-semibold">Score</th>
                {AVORA_CATEGORIES.map((c) => (
                  <th
                    key={c.key}
                    className="px-2 py-2.5 text-right font-semibold"
                  >
                    {c.label}
                  </th>
                ))}
                <th className="px-3 py-2.5 font-semibold">Contract Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {data.rows.map((row) => {
                const expanded = open === row.playerId;
                return (
                  <Fragment key={row.playerId}>
                    <tr
                      className="cursor-pointer transition hover:bg-brand-soft/40"
                      onClick={() =>
                        setOpen(expanded ? null : row.playerId)
                      }
                    >
                      <td className="sticky left-0 z-10 w-14 min-w-[3.5rem] bg-white px-3 py-2 font-semibold text-brand-dark">
                        {row.rank ? `#${row.rank}` : "—"}
                      </td>
                      <td className="sticky left-14 z-10 bg-white px-3 py-2">
                        <span className="flex items-center gap-1.5">
                          {expanded ? (
                            <FiChevronDown className="shrink-0 text-brand-muted" />
                          ) : (
                            <FiChevronRight className="shrink-0 text-brand-muted" />
                          )}
                          <span>
                            <button
                              type="button"
                              onClick={(e) => {
                                // The row itself opens the blend detail.
                                e.stopPropagation();
                                setCard(row.playerId);
                              }}
                              className="block text-left font-medium text-brand-dark hover:text-brand-cta-dark hover:underline"
                            >
                              {row.name}
                            </button>
                            <span className="block text-xs text-brand-muted">
                              {[row.position, row.team]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right text-brand-dark">
                        {row.gamesPlayed}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-brand-dark">
                        {fixed(row.score)}
                      </td>
                      {AVORA_CATEGORIES.map((c) => (
                        <td key={c.key} className="px-1 py-2 text-right">
                          <span
                            className={`inline-block min-w-[3rem] rounded px-1.5 py-0.5 text-xs tabular-nums ${zClass(row.categories[c.key])}`}
                          >
                            {fixed(row.categories[c.key])}
                          </span>
                        </td>
                      ))}
                      <td className="px-3 py-2">
                        <ContractCell row={row} />
                      </td>
                    </tr>
                    {expanded ? (
                      <tr className="bg-brand-soft/20">
                        <td colSpan={14} className="px-4 py-3">
                          <PlayerDetail
                            playerId={row.playerId}
                            cutoff={data.gameCutoff ?? 15}
                          />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {data && data.rows.length < data.total ? (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={isFetching}
            onClick={() => setLimit((n) => n + PAGE)}
            className="rounded-xl border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-dark transition hover:bg-brand-soft disabled:opacity-60"
          >
            {isFetching
              ? "Loading…"
              : `Show more (${data.rows.length} of ${data.total})`}
          </button>
        </div>
      ) : null}

      <PlayerDetailModal
        playerId={card}
        leagueId={leagueId}
        onClose={() => setCard(null)}
      />
    </div>
  );
}
