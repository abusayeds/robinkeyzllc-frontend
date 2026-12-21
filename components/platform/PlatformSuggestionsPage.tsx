"use client";

import { useAllSuggestionsQuery } from "@/lib/store/api/endpoints/supportApi";

const dateText = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** V6 (page 42): feedback and ideas users have sent, for the Super Admin. */
export default function PlatformSuggestionsPage() {
  const { data: suggestions = [], isLoading } = useAllSuggestionsQuery();

  if (isLoading) return <p className="text-sm text-brand-muted">Loading…</p>;
  if (!suggestions.length)
    return <p className="text-sm text-brand-muted">No suggestions yet.</p>;

  return (
    <ul className="space-y-3 pb-12">
      {suggestions.map((s) => (
        <li
          key={s.id}
          data-testid="admin-suggestion"
          className="space-y-1 rounded-xl border border-brand-border bg-white p-4 shadow-card"
        >
          <p className="text-xs text-brand-muted">
            {s.user?.name} ({s.user?.email}) · {dateText(s.createdAt)}
          </p>
          <p className="whitespace-pre-line text-sm text-brand-dark">
            {s.message}
          </p>
        </li>
      ))}
    </ul>
  );
}
