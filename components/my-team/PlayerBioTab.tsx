"use client";

import { useState } from "react";
import { usePlayerBioQuery } from "@/lib/store/api/endpoints/playerApi";

const TAG_TONE: Record<string, string> = {
  Signed: "bg-emerald-50 text-brand-cta-dark",
  Trade: "bg-blue-50 text-blue-700",
  Extension: "bg-emerald-50 text-brand-cta-dark",
  Option: "bg-amber-50 text-amber-700",
  Waived: "bg-red-50 text-red-600",
  Claimed: "bg-blue-50 text-blue-700",
  Drafted: "bg-blue-50 text-blue-700",
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "transaction", label: "Transactions" },
  { key: "news", label: "News" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

const card = "rounded-xl border border-brand-border bg-white p-4";

/**
 * V8 item 14 — the player card's last tab: his details in two columns, and
 * his moves and league news in this league, newest first.
 */
export default function PlayerBioTab({
  leagueId,
  playerId,
}: {
  leagueId: number;
  playerId: number;
}) {
  const { data, isLoading, isError } = usePlayerBioQuery({
    leagueId,
    playerId,
  });
  const [filter, setFilter] = useState<Filter>("all");

  if (isLoading) {
    return <p className="text-sm text-brand-muted">Loading…</p>;
  }
  if (isError || !data) {
    return (
      <p className="text-sm text-brand-muted">His bio could not be loaded.</p>
    );
  }

  const items = data.items.filter(
    (item) => filter === "all" || item.kind === filter,
  );

  return (
    <>
      {data.details.length > 0 ? (
        <section className={card} data-testid="bio-details">
          <h3 className="text-sm font-bold text-brand-dark">Player details</h3>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3">
            {data.details.map((row) => (
              <div key={row.label} className="min-w-0">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-brand-muted">
                  {row.label}
                </dt>
                <dd className="text-sm font-semibold text-brand-dark">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <section className={card} data-testid="bio-items">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-bold text-brand-dark">
            Transactions &amp; news
          </h3>
          <span className="text-[11px] text-brand-muted">This league only</span>
        </div>
        <div className="mt-3 flex gap-2">
          {FILTERS.map((one) => (
            <button
              key={one.key}
              type="button"
              onClick={() => setFilter(one.key)}
              aria-pressed={filter === one.key}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                filter === one.key
                  ? "border-brand-cta bg-emerald-50 text-brand-dark"
                  : "border-brand-border text-brand-dark hover:bg-brand-soft"
              }`}
            >
              {one.label}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <p className="mt-3 border-t border-brand-border pt-3 text-sm text-brand-muted">
            Nothing yet in this league.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-brand-border border-t border-brand-border">
            {items.map((item, index) => (
              <li
                key={`${item.date}-${index}`}
                className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 py-3"
              >
                <span
                  className={`mt-0.5 rounded px-1.5 py-0.5 text-center text-[11px] font-semibold ${
                    TAG_TONE[item.tag] ?? "bg-brand-soft text-brand-muted"
                  }`}
                >
                  {item.tag}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-brand-dark">
                    {item.text}
                  </span>
                  <span className="block text-xs text-brand-muted">
                    {new Date(item.date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-3 text-[11px] text-brand-muted">
          Trades, signings, extensions, options, waivers and league news about
          him, newest first. Injury reports are left out.
        </p>
      </section>
    </>
  );
}
