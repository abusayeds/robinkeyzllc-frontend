"use client";

import { useMemo, type ReactNode } from "react";
import type { RosterPlayer } from "@/lib/store/api/endpoints/rosterApi";
import { tenDayLastDay } from "./contract-actions/ActionModals";
import {
  CellText,
  cellOf,
  seasonLabel,
  short,
  type DeadCell,
  type HoldIndex,
  type SortState,
} from "./contractsShared";

/** The badges after a name: two-way, 10-day, RFA. */
export function NameBadges({ player }: { player: RosterPlayer }) {
  return (
    <>
      {player.slotType === "twoWay" ? (
        <span className="shrink-0 rounded bg-brand-soft px-1 py-px text-[9px] font-bold text-brand-muted">
          TW
        </span>
      ) : null}
      {player.contract?.type === "tenDay" ? (
        <span
          className="shrink-0 rounded bg-brand-soft px-1 py-px text-[9px] font-bold text-brand-muted"
          title={`10-day contract${player.contract.endsAt ? `, last day ${tenDayLastDay(player.contract.endsAt)}` : ""}`}
        >
          10-Day
        </span>
      ) : null}
      {player.contract?.rfaOnExpiry ? (
        <span
          className="shrink-0 rounded bg-brand-soft px-1 py-px text-[9px] font-bold text-brand-muted"
          title="Restricted free agent when this contract expires"
        >
          RFA
        </span>
      ) : null}
    </>
  );
}

export const playerSub = (player: RosterPlayer) =>
  [player.position, `${player.birdYears} Bird`].filter(Boolean).join(" · ");

/** Dead money grouped into one row per player, each season in its column. */
export function deadRowsOf(dead: DeadCell[]) {
  const rows = new Map<
    string,
    { name: string; bySeason: Map<number, number> }
  >();
  for (const cell of dead) {
    const row = rows.get(cell.name) ?? { name: cell.name, bySeason: new Map() };
    row.bySeason.set(
      cell.seasonStartYear,
      (row.bySeason.get(cell.seasonStartYear) ?? 0) + cell.amount,
    );
    rows.set(cell.name, row);
  }
  return [...rows.values()];
}

/**
 * V8 item 12 — the contracts table. The selected season is shaded; a season
 * heading selects it (and on a computer sorts by it, again to reverse);
 * empty seasons are blank; dead money sits above Total.
 */
export default function ContractsTable({
  players,
  seasons,
  selected,
  sort,
  onSeasonHeader,
  onPlayerHeader,
  holds,
  dead,
  onView,
  renderActions,
  compact = false,
}: {
  players: RosterPlayer[];
  seasons: number[];
  selected: number;
  sort: SortState;
  onSeasonHeader: (year: number) => void;
  onPlayerHeader: () => void;
  holds: HoldIndex;
  dead: DeadCell[];
  onView: (player: RosterPlayer) => void;
  renderActions: (player: RosterPlayer) => ReactNode;
  /** The phone's Full table: narrower cells, the name column fixed. */
  compact?: boolean;
}) {
  // Totals are summed from the contracts the table prints.
  const totals = useMemo(
    () =>
      seasons.map((year) =>
        players.reduce((sum, player) => {
          const season = player.contract?.seasons.find(
            (s) => s.seasonStartYear === year,
          );
          return sum + (season?.capHit ?? 0);
        }, 0),
      ),
    [players, seasons],
  );
  const deadRows = useMemo(() => deadRowsOf(dead), [dead]);

  const pad = compact ? "px-3 py-2.5" : "px-4 py-3";
  const shade = (year: number) => (year === selected ? "bg-emerald-50/70" : "");
  const arrow = (active: boolean) =>
    active ? (sort.dir === "asc" ? " ▲" : " ▼") : "";
  const nameCol = compact
    ? "sticky left-0 z-10 w-[8.5rem] min-w-[8.5rem] max-w-[8.5rem] shadow-[1px_0_0_#E5EBE8]"
    : "w-[17rem] min-w-[14rem]";

  return (
    <div className="overflow-x-auto">
      <table
        className={`w-full ${compact ? "min-w-[44rem] text-[13px]" : "min-w-[60rem] text-sm"}`}
      >
        <thead>
          <tr className="border-b border-brand-border text-[11px] font-semibold uppercase tracking-[0.08em]">
            <th
              className={`${nameCol} bg-white text-left ${pad} ${compact ? "pl-4" : "pl-6"}`}
            >
              <button
                type="button"
                onClick={onPlayerHeader}
                className="uppercase tracking-[0.08em] text-brand-muted hover:text-brand-dark"
              >
                Player{arrow(sort.by === "name")}
              </button>
            </th>
            {seasons.map((year) => (
              <th
                key={year}
                className={`${pad} text-right ${shade(year)} ${
                  year === selected ? "text-brand-cta-dark" : "text-brand-muted"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSeasonHeader(year)}
                  className="whitespace-nowrap uppercase tracking-[0.08em] hover:text-brand-dark"
                  data-testid={`season-head-${year}`}
                >
                  {seasonLabel(year)}
                  {arrow(sort.by === "season" && sort.year === year)}
                </button>
              </th>
            ))}
            <th className={`${pad} w-14`} />
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-border">
          {players.map((player) => (
            <tr key={player.id} className="group">
              <td
                className={`${nameCol} bg-white ${pad} ${compact ? "pl-4" : "pl-6"}`}
              >
                <button
                  type="button"
                  onClick={() => onView(player)}
                  className="block w-full min-w-0 text-left"
                  title={player.name}
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold text-brand-dark hover:underline">
                    <span className="truncate">{player.name}</span>
                    <NameBadges player={player} />
                  </span>
                  <span className="block truncate text-xs text-brand-muted">
                    {playerSub(player)}
                  </span>
                </button>
              </td>
              {seasons.map((year) => (
                <td key={year} className={`${pad} text-right ${shade(year)}`}>
                  <CellText cell={cellOf(player, year, holds)} />
                </td>
              ))}
              <td className={`${pad} text-right`}>
                <span
                  className={
                    compact
                      ? ""
                      : "opacity-40 transition group-hover:opacity-100 focus-within:opacity-100"
                  }
                >
                  {renderActions(player)}
                </span>
              </td>
            </tr>
          ))}
          {deadRows.map((row) => (
            <tr key={`dead-${row.name}`} className="bg-red-50/70">
              <td
                className={`${nameCol} bg-red-50 ${pad} ${compact ? "pl-4" : "pl-6"}`}
              >
                <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-red-600">
                  Dead money
                </span>
                <span className="block truncate font-semibold text-brand-dark">
                  {row.name}
                </span>
              </td>
              {seasons.map((year) => (
                <td
                  key={year}
                  className={`${pad} text-right font-semibold text-red-600 ${
                    year === selected ? "bg-red-100/60" : ""
                  }`}
                >
                  {row.bySeason.get(year)
                    ? compact
                      ? short(row.bySeason.get(year) ?? 0)
                      : `$${(row.bySeason.get(year) ?? 0).toLocaleString("en-US")}`
                    : null}
                </td>
              ))}
              <td />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-brand-border font-bold text-brand-dark">
            <td
              className={`${nameCol} bg-white ${pad} ${compact ? "pl-4" : "pl-6"}`}
            >
              Total
            </td>
            {totals.map((total, index) => (
              <td
                key={seasons[index]}
                className={`${pad} text-right ${shade(seasons[index])}`}
              >
                {short(total)}
              </td>
            ))}
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
