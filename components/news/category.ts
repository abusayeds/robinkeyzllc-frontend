import type { NewsCategory } from "@/lib/store/api/endpoints/newsApi";

type Style = { badge: string; border: string; label: string };

export const CATEGORY_STYLE: Record<NewsCategory, Style> = {
  Trade: {
    badge: "bg-blue-100 text-blue-700",
    border: "border-l-blue-500",
    label: "Trade",
  },
  Signing: {
    badge: "bg-blue-100 text-blue-700",
    border: "border-l-blue-500",
    label: "Signing",
  },
  Leak: {
    badge: "bg-violet-100 text-violet-700",
    border: "border-l-violet-500",
    label: "Leak",
  },
  Waiver: {
    badge: "bg-amber-100 text-amber-700",
    border: "border-l-amber-500",
    label: "Waiver",
  },
  Commissioner: {
    badge: "bg-brand-soft text-brand-forest",
    border: "border-l-transparent",
    label: "Commissioner",
  },
  Draft: {
    badge: "bg-purple-100 text-purple-700",
    border: "border-l-purple-500",
    label: "Draft",
  },
  "League Update": {
    badge: "bg-brand-soft text-brand-muted",
    border: "border-l-brand-border",
    label: "League Update",
  },

};

// One tab per category that has a source behind it. Extensions, Salary
// Cap and Rumors were in this list with nothing to fill them: AVORA has
// no extension event, no rumour mill, and a cap change is a setting
// rather than something that happens.
export const FILTER_TABS = [
  "All News",
  "Trades",
  "Signings",
  "Leaks",
  "Waivers",
  "Draft",
  "League Updates",
  "Commissioner",
] as const;

/** V6: the filter tab's category, sent to the server so paging stays in it. */
export const FILTER_CATEGORY: Record<string, NewsCategory | undefined> = {
  "All News": undefined,
  Trades: "Trade",
  Signings: "Signing",
  Leaks: "Leak",
  Waivers: "Waiver",
  Draft: "Draft",
  "League Updates": "League Update",
  Commissioner: "Commissioner",
};

export function categoryMatchesFilter(cat: NewsCategory, filter: string) {
  if (filter === "All News") return true;
  return FILTER_CATEGORY[filter] === cat;
}
