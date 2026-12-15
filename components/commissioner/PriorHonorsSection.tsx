"use client";

import { useState } from "react";
import { FiSearch, FiTrash2 } from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import { useLazySearchPlayersQuery } from "@/lib/store/api/endpoints/playerImportApi";
import {
  HONOR_CATEGORIES,
  HONOR_OPTIONS,
  useAddPriorHonorMutation,
  usePriorHonorsQuery,
  useRemovePriorHonorMutation,
  type HonorType,
} from "@/lib/store/api/endpoints/rankingsApi";

const seasonText = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

/**
 * V6 Phase 3: prior honors (PDF page 8). For seasons before the league
 * joined Avora, the commissioner enters honors (player, honor, season).
 * For this league, a season with any entry here replaces Avora's own
 * honors for that season, supermax eligibility included. From the league's
 * first Avora season on, honors are Avora's and can't be edited.
 */
export default function PriorHonorsSection({
  leagueId,
  canEdit,
}: {
  leagueId: number;
  canEdit: boolean;
}) {
  const { data, isLoading, error: loadError } = usePriorHonorsQuery(leagueId);
  const [add, { isLoading: adding }] = useAddPriorHonorMutation();
  const [remove, { isLoading: removing }] = useRemovePriorHonorMutation();
  const [search, { data: hits = [], isFetching }] = useLazySearchPlayersQuery();

  const [term, setTerm] = useState("");
  const [player, setPlayer] = useState<{ id: number; name: string } | null>(null);
  const [honor, setHonor] = useState<HonorType>("mvfp");
  const [category, setCategory] = useState<string>("pts");
  const [season, setSeason] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const chosenSeason = season ?? data?.seasons[0] ?? null;

  async function submit() {
    if (!player || chosenSeason === null) return;
    setError(null);
    setDone(null);
    try {
      await add({
        leagueId,
        playerId: player.id,
        season: chosenSeason,
        honor,
        category: honor === "allCategory" ? category : undefined,
      }).unwrap();
      setDone(`Added for ${player.name}.`);
      setPlayer(null);
      setTerm("");
    } catch (e) {
      setError(getApiErrorMessage(e, "The honor could not be added."));
    }
  }

  async function drop(id: number) {
    setError(null);
    setDone(null);
    try {
      await remove({ leagueId, id }).unwrap();
    } catch (e) {
      setError(getApiErrorMessage(e, "The honor could not be removed."));
    }
  }

  const select =
    "rounded-lg border border-brand-border px-3 py-1.5 text-sm text-brand-dark outline-none focus:border-brand-cta disabled:bg-brand-soft";

  return (
    <section className="rounded-xl border border-brand-border bg-white shadow-card">
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">Prior Honors</h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          Honors from seasons before this league joined Avora
          {data ? ` (before ${data.firstSeasonLabel})` : ""}. For any season
          you enter, your entries replace Avora&apos;s own honors for that
          season, including supermax and 30% rookie max eligibility. From{" "}
          {data ? data.firstSeasonLabel : "the league's first season"} on,
          honors are named by Avora and can&apos;t be edited.
        </p>
      </div>

      <div className="space-y-4 px-5 py-4">
        {isLoading ? (
          <p className="text-sm text-brand-muted">Loading…</p>
        ) : loadError ? (
          <p className="text-sm text-red-600">
            {getApiErrorMessage(loadError, "Prior honors could not be loaded.")}
          </p>
        ) : null}

        {canEdit && data ? (
          <div className="space-y-3 rounded-lg bg-brand-soft/50 p-4">
            <div>
              <p className="text-xs font-semibold text-brand-dark">Player</p>
              {player ? (
                <div className="mt-1 flex items-center gap-2 text-sm">
                  <span className="font-semibold text-brand-dark">{player.name}</span>
                  <button
                    type="button"
                    onClick={() => setPlayer(null)}
                    className="text-xs font-semibold text-brand-cta-dark hover:underline"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <form
                    className="mt-1 flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (term.trim().length >= 2) void search(term.trim());
                    }}
                  >
                    <input
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                      placeholder="Search a player"
                      aria-label="Search a player"
                      className="w-56 max-w-full rounded-lg border border-brand-border px-3 py-1.5 text-sm text-brand-dark outline-none focus:border-brand-cta"
                    />
                    <button
                      type="submit"
                      disabled={term.trim().length < 2 || isFetching}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-white px-3 py-1.5 text-xs font-semibold text-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FiSearch className="h-3.5 w-3.5" />
                      {isFetching ? "Searching…" : "Search"}
                    </button>
                  </form>
                  {hits.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {hits.map((hit) => (
                        <button
                          key={hit.id}
                          type="button"
                          onClick={() => setPlayer({ id: hit.id, name: hit.name })}
                          className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-left text-xs hover:border-brand-cta"
                        >
                          <span className="font-semibold text-brand-dark">{hit.name}</span>
                          <span className="ml-1 text-brand-muted">
                            {[hit.position, hit.nbaTeam].filter(Boolean).join(" · ")}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="block text-xs font-semibold text-brand-dark">
                Honor
                <select
                  value={honor}
                  onChange={(e) => setHonor(e.target.value as HonorType)}
                  className={`mt-1 block ${select}`}
                >
                  {HONOR_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              {honor === "allCategory" ? (
                <label className="block text-xs font-semibold text-brand-dark">
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`mt-1 block ${select}`}
                  >
                    {HONOR_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="block text-xs font-semibold text-brand-dark">
                Season
                <select
                  value={chosenSeason ?? ""}
                  onChange={(e) => setSeason(Number(e.target.value))}
                  className={`mt-1 block ${select}`}
                >
                  {data.seasons.map((s) => (
                    <option key={s} value={s}>
                      {seasonText(s)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={!player || adding}
                className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {adding ? "Adding…" : "Add honor"}
              </button>
            </div>
            {error ? <p className="text-xs text-red-600">{error}</p> : null}
            {done ? <p className="text-xs text-brand-cta-dark">{done}</p> : null}
          </div>
        ) : null}

        {data ? (
          data.honors.length === 0 ? (
            <p className="text-sm text-brand-muted">
              No prior honors entered. Avora&apos;s own honors are used for
              every season.
            </p>
          ) : (
            <ul className="divide-y divide-brand-border rounded-lg border border-brand-border">
              {data.honors.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-brand-dark">{h.player.name}</span>
                    <span className="text-brand-muted">
                      {" "}
                      · {h.label} · {h.seasonLabel}
                    </span>
                  </span>
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={() => void drop(h.id)}
                      disabled={removing}
                      aria-label={`Remove ${h.label} ${h.seasonLabel} for ${h.player.name}`}
                      className="shrink-0 rounded p-1 text-brand-muted hover:text-red-600 disabled:opacity-50"
                    >
                      <FiTrash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </section>
  );
}
