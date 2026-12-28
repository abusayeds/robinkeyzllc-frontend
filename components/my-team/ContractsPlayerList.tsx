"use client";

import { useMemo, useState } from "react";
import { FiChevronDown, FiMoreHorizontal } from "react-icons/fi";
import type {
  CapHoldCell,
  RosterPlayer,
} from "@/lib/store/api/endpoints/rosterApi";
import { money } from "@/lib/money";
import ContractsTable, { NameBadges, playerSub } from "./ContractsTable";
import {
  CapHoldsNote,
  CellText,
  ColorKey,
  cellOf,
  chipLabel,
  seasonLabel,
  short,
  sortPlayers,
  type DeadCell,
  type HoldIndex,
  type SortState,
} from "./contractsShared";

function Toggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex rounded-full bg-brand-soft p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            value === option.value
              ? "bg-white text-brand-dark shadow-sm"
              : "text-brand-muted"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * V8 item 12 — the phone's player contracts: a list showing the selected
 * season (tap the amount for every season), or the Full table.
 */
export default function ContractsPlayerList({
  players,
  seasons,
  selected,
  onSelect,
  holds,
  holdCells,
  dead,
  nameOf,
  onView,
  onMore,
}: {
  players: RosterPlayer[];
  seasons: number[];
  selected: number;
  onSelect: (year: number) => void;
  holds: HoldIndex;
  holdCells: CapHoldCell[];
  dead: DeadCell[];
  nameOf: (leaguePlayerId: number) => string;
  onView: (player: RosterPlayer) => void;
  onMore: (player: RosterPlayer) => void;
}) {
  const [mode, setMode] = useState<"list" | "table">("list");
  const [order, setOrder] = useState<"salary" | "az">("salary");
  const [expanded, setExpanded] = useState<number | null>(null);

  const sort = useMemo<SortState>(
    () =>
      order === "az"
        ? { by: "name", dir: "asc" }
        : { by: "season", year: selected, dir: "desc" },
    [order, selected],
  );
  const sorted = useMemo(
    () => sortPlayers(players, sort, holds),
    [players, sort, holds],
  );

  const deadHere = dead.filter((row) => row.seasonStartYear === selected);
  const total = players.reduce((sum, player) => {
    const season = player.contract?.seasons.find(
      (s) => s.seasonStartYear === selected,
    );
    return sum + (season?.capHit ?? 0);
  }, 0);

  const more = (player: RosterPlayer, boxed = false) => (
    <button
      type="button"
      onClick={() => onMore(player)}
      aria-label={`Actions for ${player.name}`}
      className={`rounded-lg p-1.5 text-brand-muted hover:bg-brand-soft ${boxed ? "border border-brand-border px-2.5" : ""}`}
    >
      <FiMoreHorizontal className="h-4 w-4" />
    </button>
  );

  return (
    <section
      className="overflow-hidden rounded-2xl border border-brand-border bg-white shadow-card"
      data-testid="contracts-mobile-list"
    >
      <div className="space-y-3 px-4 pb-3 pt-4">
        <div>
          <h2 className="text-base font-bold text-brand-dark">
            Player contracts
          </h2>
          <p className="text-xs text-brand-muted">
            {mode === "list"
              ? `${seasonLabel(selected)} · tap a salary for every season`
              : "Every season · tap a season to highlight it"}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Toggle
            options={[
              { value: "list", label: "List" },
              { value: "table", label: "Full table" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Toggle
            options={[
              { value: "salary", label: "Salary" },
              { value: "az", label: "A–Z" },
            ]}
            value={order}
            onChange={setOrder}
          />
        </div>
      </div>

      {mode === "table" ? (
        <div className="border-t border-brand-border">
          <ContractsTable
            players={sorted}
            seasons={seasons}
            selected={selected}
            sort={sort}
            onSeasonHeader={onSelect}
            onPlayerHeader={() => setOrder("az")}
            holds={holds}
            dead={dead}
            onView={onView}
            renderActions={(player) => more(player, true)}
            compact
          />
        </div>
      ) : (
        <>
          <ul className="divide-y divide-brand-border border-t border-brand-border">
            {sorted.map((player) => {
              const isOpen = expanded === player.id;
              return (
                <li key={player.id} className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onView(player)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold text-brand-dark">
                        <span className="truncate">{player.name}</span>
                        <NameBadges player={player} />
                      </span>
                      <span className="block truncate text-xs text-brand-muted">
                        {playerSub(player)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : player.id)}
                      aria-expanded={isOpen}
                      className="flex shrink-0 items-center gap-1 text-base"
                    >
                      <CellText cell={cellOf(player, selected, holds)} />
                      {cellOf(player, selected, holds) ? null : (
                        <span className="text-brand-muted">—</span>
                      )}
                      <FiChevronDown
                        className={`h-4 w-4 text-brand-muted transition ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {more(player)}
                  </div>
                  {isOpen ? (
                    <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
                      {seasons.map((year) => {
                        const cell = cellOf(player, year, holds);
                        return (
                          <button
                            key={year}
                            type="button"
                            onClick={() => onSelect(year)}
                            className={`min-w-[5rem] shrink-0 rounded-lg px-2 py-1.5 text-left ${
                              year === selected
                                ? "bg-emerald-50"
                                : "bg-brand-soft/70"
                            }`}
                          >
                            <span className="block text-[10px] text-brand-muted">
                              {chipLabel(year)}
                            </span>
                            <span
                              className={`block whitespace-nowrap text-xs font-bold ${
                                cell?.kind === "hold"
                                  ? "text-brand-muted"
                                  : "text-brand-dark"
                              }`}
                            >
                              {cell
                                ? `${short(cell.amount)}${cell.kind === "hold" ? " CH" : cell.tag ? ` ${cell.tag.label}` : ""}`
                                : "—"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {deadHere.length > 0 ? (
            <ul className="divide-y divide-red-100 border-t border-brand-border bg-red-50/70">
              {deadHere.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <span>
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-red-600">
                      Dead money
                    </span>
                    <span className="block text-sm font-semibold text-brand-dark">
                      {row.name}
                    </span>
                  </span>
                  <span className="text-sm font-bold text-red-600">
                    {money(row.amount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex items-center justify-between border-t border-brand-border px-4 py-3 font-bold text-brand-dark">
            <span>Total</span>
            <span>{short(total)}</span>
          </div>
        </>
      )}

      <div className="space-y-3 border-t border-brand-border px-4 py-3">
        <CapHoldsNote year={selected} cells={holdCells} nameOf={nameOf} />
        <ColorKey />
      </div>
    </section>
  );
}
