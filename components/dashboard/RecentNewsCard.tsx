"use client";

import { useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiChevronDown, FiChevronUp } from "react-icons/fi";
import { Card } from "@/components/ui/Card";
import { newsAgo } from "@/components/news/BreakingNews";
import {
  useLeagueNewsQuery,
  type NewsArticle,
  type NewsCategory,
  type NewsItemType,
} from "@/lib/store/api/endpoints/newsApi";

/**
 * V6 (Team owner dashboard item 4, page 33): this league's latest news with
 * All, Trades, Signings and Leaks chips. Each item shows its tag, headline
 * and time; tapping it expands it in place with the details and a link to
 * the transaction. "All news" opens the news page. Injury reports are not in
 * the feed.
 */

const CHIPS: { label: string; category?: NewsCategory }[] = [
  { label: "All" },
  { label: "Trades", category: "Trade" },
  { label: "Signings", category: "Signing" },
  { label: "Leaks", category: "Leak" },
];

const SHOWN = 4;

/** "Breaking" is the post that has just landed. */
const BREAKING_MS = 60 * 60 * 1000;

const NOUN: Partial<Record<NewsItemType, string>> = {
  trade: "trade",
  veto: "trade",
  signing: "signing",
  extension: "signing",
  offerSheet: "offer sheet",
  waiver: "waiver",
  claim: "claim",
  draftPick: "pick",
};

/** A leak (or an insider's market update) reads "Julian Cross: …": the reporter is the tag. */
function splitLeak(a: NewsArticle) {
  if (a.category !== "Leak" && a.breaking?.type !== "market") return null;
  const m = a.headline.match(/^([^:]{2,40}):\s+(.+)$/);
  return m ? { reporter: m[1], headline: m[2] } : null;
}

function tagOf(a: NewsArticle) {
  const leak = splitLeak(a);
  if (leak) return { text: leak.reporter, breaking: false };
  const fresh = Boolean(a.breaking) && Date.now() - new Date(a.timestamp).getTime() < BREAKING_MS;
  return { text: fresh ? `Breaking · ${a.category}` : a.category, breaking: fresh };
}

export default function RecentNewsCard({ leagueId }: { leagueId: number }) {
  const [chip, setChip] = useState(CHIPS[0]);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, isFetching } = useLeagueNewsQuery({ leagueId, limit: SHOWN, category: chip.category });
  const items = (data?.articles ?? []).slice(0, SHOWN);

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-5 pt-5">
        <h2 className="text-base font-semibold text-brand-dark">Recent news</h2>
        <Link
          href="/league/news"
          className="flex items-center gap-1 text-xs font-medium text-brand-cta hover:text-brand-cta-dark"
        >
          All news <FiArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto px-5 pb-3 pt-3">
        {CHIPS.map((c) => (
          <button
            key={c.label}
            type="button"
            aria-pressed={chip.label === c.label}
            onClick={() => {
              setChip(c);
              setOpenId(null);
            }}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              chip.label === c.label
                ? "border-brand-dark bg-brand-dark text-white"
                : "border-brand-border bg-white text-brand-dark hover:bg-brand-soft"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="border-t border-brand-border px-5 py-4 text-sm text-brand-muted">
          {isFetching ? "Loading…" : chip.category ? `No ${chip.label.toLowerCase()} in this league yet.` : "No news in this league yet."}
        </p>
      ) : (
        <ul className="divide-y divide-brand-border border-t border-brand-border">
          {items.map((a) => {
            const tag = tagOf(a);
            const headline = splitLeak(a)?.headline ?? a.headline;
            const open = openId === a.id;
            const noun = a.breaking ? NOUN[a.breaking.type] : undefined;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : a.id)}
                  className="flex w-full items-start gap-3 px-5 py-3 text-left transition hover:bg-brand-soft/60"
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-[10px] font-bold uppercase tracking-wide ${
                        tag.breaking ? "text-red-600" : "text-brand-muted"
                      }`}
                    >
                      {tag.text}
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-brand-dark">{headline}</span>
                    <span className="mt-0.5 block text-[11px] text-brand-muted">{newsAgo(a.timestamp)}</span>
                  </span>
                  {open ? (
                    <FiChevronUp className="mt-1 h-4 w-4 shrink-0 text-brand-muted" />
                  ) : (
                    <FiChevronDown className="mt-1 h-4 w-4 shrink-0 text-brand-muted" />
                  )}
                </button>
                {open ? (
                  <div className="px-5 pb-3">
                    {a.excerpt ? <p className="text-xs text-brand-dark/80">{a.excerpt}</p> : null}
                    {noun ? (
                      <Link
                        href={`/league/news/${a.id}`}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-cta-dark hover:underline"
                      >
                        View the {noun} <FiArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
