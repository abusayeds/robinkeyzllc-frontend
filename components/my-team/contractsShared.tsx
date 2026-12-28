"use client";

import type {
  CapHoldCell,
  ContractSeason,
  RosterPlayer,
} from "@/lib/store/api/endpoints/rosterApi";
import type { MenuAction } from "@/lib/store/api/endpoints/contractActionsApi";
import { money } from "@/lib/money";

/** V8 item 12 — shared pieces of the Contracts page. */

export const seasonLabel = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

/** "26-27", for the small season chips on a phone. */
export const chipLabel = (startYear: number) =>
  `${String(startYear % 100).padStart(2, "0")}-${String((startYear + 1) % 100).padStart(2, "0")}`;

export const short = (value: number) => {
  if (Math.abs(value) >= 1_000_000)
    return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${Math.round(value / 1_000)}K`;
  return `$${value}`;
};

export type SeasonTag = { label: string; text: string; chip: string };

/** The file's own shorthand: PO blue, TO green, NG / PG amber. */
export const tagFor = (season: ContractSeason): SeasonTag | null => {
  if (season.optionType === "player")
    return {
      label: "PO",
      text: "text-blue-600",
      chip: "bg-blue-50 text-blue-700",
    };
  if (season.optionType === "team")
    return {
      label: "TO",
      text: "text-brand-cta-dark",
      chip: "bg-emerald-50 text-brand-cta-dark",
    };
  if (season.optionType === "earlyTermination")
    return {
      label: "ETO",
      text: "text-brand-dark",
      chip: "bg-brand-soft text-brand-muted",
    };
  if (season.guaranteeType === "none")
    return {
      label: "NG",
      text: "text-brand-dark",
      chip: "bg-amber-50 text-amber-700",
    };
  if (season.guaranteeType === "partial")
    return {
      label: "PG",
      text: "text-brand-dark",
      chip: "bg-amber-50 text-amber-700",
    };
  return null;
};

export type Cell =
  | { kind: "contract"; amount: number; tag: SeasonTag | null }
  | { kind: "hold"; amount: number; hold: CapHoldCell };

export type HoldIndex = Map<string, CapHoldCell>;

export const holdIndex = (cells: CapHoldCell[]): HoldIndex =>
  new Map(
    cells.map((cell) => [
      `${cell.leaguePlayerId}-${cell.seasonStartYear}`,
      cell,
    ]),
  );

/** What a player's row shows in one season: his contract, a cap hold, or nothing. */
export function cellOf(
  player: RosterPlayer,
  year: number,
  holds: HoldIndex,
): Cell | null {
  const season = player.contract?.seasons.find(
    (s) => s.seasonStartYear === year,
  );
  if (season)
    return { kind: "contract", amount: season.capHit, tag: tagFor(season) };
  // Only where he isn't under contract that season, and never two-way.
  if (player.slotType === "twoWay") return null;
  const hold = holds.get(`${player.id}-${year}`);
  return hold ? { kind: "hold", amount: hold.amount, hold } : null;
}

export type SortState =
  | { by: "name"; dir: "asc" | "desc" }
  | { by: "season"; year: number; dir: "asc" | "desc" };

/** Sorted by name, or by one season's amount (empty seasons last). */
export function sortPlayers(
  players: RosterPlayer[],
  sort: SortState,
  holds: HoldIndex,
): RosterPlayer[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...players].sort((a, b) => {
    if (sort.by === "season") {
      const av = cellOf(a, sort.year, holds)?.amount ?? null;
      const bv = cellOf(b, sort.year, holds)?.amount ?? null;
      if (av !== bv) {
        if (av === null) return 1;
        if (bv === null) return -1;
        return (av - bv) * sign;
      }
    }
    return a.name.localeCompare(b.name) * (sort.by === "name" ? sign : 1);
  });
}

export type DeadCell = {
  id: number;
  name: string;
  seasonStartYear: number;
  amount: number;
};

/** The client's names for the row actions, in the client's order. */
const RELABEL: Partial<Record<string, string>> = {
  trade: "Propose trade",
  tradeBlock: "Add to trade block",
  extension: "Extend contract",
  waive: "Waive player",
};
const FIRST = ["trade", "tradeBlock", "extension"];

export function orderedActions(actions: MenuAction[]): MenuAction[] {
  const relabeled = actions.map((action) => ({
    ...action,
    label: RELABEL[action.key] ?? action.label,
  }));
  const rank = (key: string) => {
    const at = FIRST.indexOf(key);
    if (at >= 0) return at;
    return key === "waive" ? 100 : 50;
  };
  return relabeled
    .map((action, index) => ({ action, index }))
    .sort(
      (a, b) => rank(a.action.key) - rank(b.action.key) || a.index - b.index,
    )
    .map((row) => row.action);
}

const KEY: { tag: string; label: string; chip: string }[] = [
  { tag: "PO", label: "Player option", chip: "bg-blue-50 text-blue-700" },
  {
    tag: "TO",
    label: "Team option",
    chip: "bg-emerald-50 text-brand-cta-dark",
  },
  { tag: "NG", label: "Non-guaranteed", chip: "bg-amber-50 text-amber-700" },
  { tag: "PG", label: "Partial guarantee", chip: "bg-amber-50 text-amber-700" },
  { tag: "CH", label: "Cap hold", chip: "bg-brand-soft text-brand-muted" },
];

/** The color key: in the table header on a computer, at the bottom on a phone. */
export function ColorKey({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-brand-muted ${className}`}
    >
      {KEY.map((item) => (
        <span key={item.tag} className="flex items-center gap-1.5">
          <span
            className={`rounded px-1 py-px text-[9px] font-bold ${item.chip}`}
          >
            {item.tag}
          </span>
          {item.label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-red-500" />
        Dead cap
      </span>
    </div>
  );
}

/** One season's amount, colored and tagged; a cap hold is grey italic. */
export function CellText({ cell }: { cell: Cell | null }) {
  if (!cell) return null;
  if (cell.kind === "hold") {
    return (
      <span
        className="whitespace-nowrap italic text-brand-muted"
        title={cell.hold.basis ?? "Cap hold"}
        data-testid="cap-hold-cell"
      >
        {short(cell.amount)}
        <span className="ml-1 rounded bg-brand-soft px-1 py-px text-[9px] font-bold not-italic text-brand-muted">
          CH
        </span>
        {/* V7 item 12 — a rookie-scale hold also shows his qualifying offer. */}
        {cell.hold.qualifyingOffer ? (
          <span
            className="block text-[10px] not-italic text-brand-muted"
            data-testid="cap-hold-qo"
          >
            QO {short(cell.hold.qualifyingOffer)}
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <span
      className={`whitespace-nowrap font-semibold ${cell.tag?.text ?? "text-brand-dark"}`}
    >
      {short(cell.amount)}
      {cell.tag ? (
        <span
          className={`ml-1 rounded px-1 py-px text-[9px] font-bold ${cell.tag.chip}`}
        >
          {cell.tag.label}
        </span>
      ) : null}
    </span>
  );
}

/** The cap holds line under the table, for the selected season. */
export function CapHoldsNote({
  year,
  cells,
  nameOf,
}: {
  year: number;
  cells: CapHoldCell[];
  nameOf: (leaguePlayerId: number) => string;
}) {
  const rows = cells.filter((cell) => cell.seasonStartYear === year);
  return (
    <p className="text-[11px] leading-relaxed text-brand-muted">
      {rows.length > 0 ? (
        <>
          Cap holds {seasonLabel(year)}:{" "}
          {rows
            .map(
              (row) =>
                `${nameOf(row.leaguePlayerId)} ${money(row.amount)}${row.basis ? ` (${row.basis})` : ""}`,
            )
            .join(", ")}
          .{" "}
        </>
      ) : (
        <>No cap holds in {seasonLabel(year)}. </>
      )}
      Cap holds count toward cap room only. They don&apos;t count toward the
      luxury tax or the aprons.
    </p>
  );
}
