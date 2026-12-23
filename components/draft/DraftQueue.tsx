"use client";

import { FiX } from "react-icons/fi";
import type { PoolPlayer } from "@/lib/store/api/endpoints/draftApi";

/**
 * The viewer's shortlist.
 *
 * Takes the players rather than looking them up: the room holds the pool page
 * already, and a queue entry whose player has since been taken by somebody
 * else should disappear from the list on its own — which it does, because the
 * pool no longer returns him.
 */
export default function DraftQueue({
  items,
  compact = false,
  onRemove,
  onSelect,
  autoPick = null,
  onAutoPick,
  savingAutoPick = false,
}: {
  items: PoolPlayer[];
  compact?: boolean;
  onRemove: (playerId: number) => void;
  onSelect: (playerId: number) => void;
  /** V7 item 24 — the team's own switch; null for a viewer with no team. */
  autoPick?: boolean | null;
  onAutoPick?: (on: boolean) => void;
  savingAutoPick?: boolean;
}) {
  return (
    <div className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-brand-dark">
          {compact ? "Draft Queue" : "My Queue"}
        </h3>
        {compact && autoPick !== null ? (
          // V7 item 24 — off by default, set by each owner for his own team.
          // On: Avora picks from the queue (then by Avora rank) as soon as
          // his pick comes up. Off: Avora picks only if his timer runs out.
          <label className="flex items-center gap-1.5 text-[11px] text-brand-muted">
            Auto Pick
            <button
              type="button"
              role="switch"
              aria-checked={autoPick}
              aria-label="Auto Pick"
              disabled={savingAutoPick}
              onClick={() => onAutoPick?.(!autoPick)}
              className={`relative h-5 w-9 shrink-0 rounded-full transition disabled:opacity-60 ${
                autoPick ? "bg-brand-cta" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                  autoPick ? "left-[18px]" : "left-0.5"
                }`}
              />
            </button>
          </label>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-brand-muted">Your queue is empty.</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((player, index) => (
            <li
              key={player.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-brand-border px-2.5 py-1.5 text-xs"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="text-brand-muted">{index + 1}</span>
                <button
                  type="button"
                  onClick={() => onSelect(player.id)}
                  className="truncate font-medium text-brand-dark hover:text-brand-cta-dark hover:underline"
                >
                  {player.name}
                </button>
                <span className="shrink-0 text-brand-muted">
                  {player.position ?? "—"} · {player.age ?? "—"}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-semibold text-brand-cta-dark">
                  {player.stats ? `${player.stats.pts.toFixed(1)} PTS` : "—"}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(player.id)}
                  aria-label={`Remove ${player.name}`}
                  className="text-brand-muted transition hover:text-red-500"
                >
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
