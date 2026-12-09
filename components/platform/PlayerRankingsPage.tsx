"use client";

import { useMemo, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiChevronDown,
  FiChevronRight,
  FiDownload,
  FiSearch,
  FiUploadCloud,
} from "react-icons/fi";
import { API_URL, getApiErrorMessage } from "@/lib/store/api/baseApi";
import { useLazySearchPlayersQuery } from "@/lib/store/api/endpoints/playerImportApi";
import {
  BLOCKING_STATUSES,
  RANKING_STATUS_LABEL,
  useImportRankingsMutation,
  useRankingImportQuery,
  useRankingImportsQuery,
  type RankingPreview,
  type RankingPreviewRow,
  type RowPick,
} from "@/lib/store/api/endpoints/rankingsApi";
import { useAppSelector } from "@/lib/store/hooks";
import { useHydrated } from "@/lib/useHydrated";

const TONE: Record<RankingPreviewRow["status"], string> = {
  ok: "bg-emerald-100 text-emerald-700",
  picked: "bg-sky-100 text-sky-700",
  skipped: "bg-slate-100 text-slate-600",
  invalid: "bg-red-100 text-red-700",
  notFound: "bg-red-100 text-red-700",
  needsReview: "bg-amber-100 text-amber-700",
  duplicatePlayer: "bg-orange-100 text-orange-700",
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function Stat({
  label,
  value,
  tone = "text-brand-dark",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-brand-border bg-white px-4 py-3">
      <p className={`text-xl font-bold ${tone}`}>{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-brand-muted">
        {label}
      </p>
    </div>
  );
}

/** The search box for a row the matcher could not place. */
function PlayerSearch({
  onPick,
  disabled,
}: {
  onPick: (id: number) => void;
  disabled: boolean;
}) {
  const [q, setQ] = useState("");
  const [search, { data, isFetching }] = useLazySearchPlayersQuery();
  return (
    <div className="mt-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim().length >= 2) void search(q.trim());
        }}
        className="flex gap-1.5"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search players"
          aria-label="Search players"
          className="w-full min-w-0 rounded-md border border-brand-border px-2 py-1 text-xs"
        />
        <button
          type="submit"
          disabled={disabled || q.trim().length < 2}
          className="inline-flex items-center gap-1 rounded-md border border-brand-border px-2 py-1 text-xs font-semibold text-brand-dark disabled:opacity-50"
        >
          <FiSearch className="h-3 w-3" />
          {isFetching ? "…" : "Find"}
        </button>
      </form>
      {data && data.length === 0 ? (
        <p className="mt-1 text-xs text-brand-muted">No player found.</p>
      ) : null}
      {data && data.length > 0 ? (
        <div className="mt-1 flex flex-wrap gap-1">
          {data.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={disabled}
              onClick={() => onPick(c.id)}
              className="rounded-full border border-brand-border px-2 py-0.5 text-xs text-brand-dark hover:border-brand-cta disabled:opacity-50"
            >
              {c.name}
              {c.nbaTeam ? (
                <span className="text-brand-muted"> · {c.nbaTeam}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function RowActions({
  row,
  busy,
  onPick,
  onUndo,
}: {
  row: RankingPreviewRow;
  busy: boolean;
  onPick: (playerId: number | null) => void;
  onUndo: () => void;
}) {
  if (row.status === "picked" || row.status === "skipped") {
    return (
      <button
        type="button"
        onClick={onUndo}
        disabled={busy}
        className="text-xs font-semibold text-brand-cta-dark hover:underline disabled:opacity-50"
      >
        Undo
      </button>
    );
  }
  if (!BLOCKING_STATUSES.has(row.status)) return null;
  return (
    <div className="min-w-[220px]">
      {row.candidates.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {row.candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              onClick={() => onPick(c.id)}
              className="rounded-full border border-brand-border px-2 py-0.5 text-xs text-brand-dark hover:border-brand-cta disabled:opacity-50"
            >
              {c.name}
              {c.nbaTeam ? (
                <span className="text-brand-muted"> · {c.nbaTeam}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
      {row.status !== "invalid" ? (
        <PlayerSearch onPick={(id) => onPick(id)} disabled={busy} />
      ) : null}
      <button
        type="button"
        onClick={() => onPick(null)}
        disabled={busy}
        className="mt-2 text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
      >
        Leave out (unranked)
      </button>
    </div>
  );
}

function ImportDetail({ id }: { id: number }) {
  const { data, isLoading } = useRankingImportQuery(id);
  if (isLoading || !data)
    return <p className="px-4 py-3 text-xs text-brand-muted">Loading…</p>;
  return (
    <div className="max-h-80 overflow-y-auto">
      <table className="w-full text-xs">
        <tbody className="divide-y divide-brand-border">
          {data.ranks.map((r) => (
            <tr key={r.player.id}>
              <td className="w-16 px-4 py-1.5 font-semibold text-brand-dark">
                {r.rank}
              </td>
              <td className="px-4 py-1.5 text-brand-dark">
                {r.player.name}
                {r.sourceName !== r.player.name ? (
                  <span className="ml-1 text-brand-muted">
                    (file: {r.sourceName})
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-1.5 text-brand-muted">
                {r.player.position ?? ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function History() {
  const { data, isLoading } = useRankingImportsQuery();
  const [open, setOpen] = useState<number | null>(null);
  if (isLoading) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-brand-dark">
        Import history
      </h2>
      {!data || data.length === 0 ? (
        <p className="rounded-xl border border-brand-border bg-white px-4 py-3 text-sm text-brand-muted shadow-card">
          No rankings imported yet. Until there are, every player counts as
          unranked.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-brand-border bg-white shadow-card">
          {data.map((row) => (
            <div
              key={row.id}
              className="border-b border-brand-border last:border-b-0"
            >
              <button
                type="button"
                onClick={() => setOpen(open === row.id ? null : row.id)}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left text-sm"
                aria-expanded={open === row.id}
              >
                {open === row.id ? (
                  <FiChevronDown className="h-4 w-4 text-brand-muted" />
                ) : (
                  <FiChevronRight className="h-4 w-4 text-brand-muted" />
                )}
                <span className="font-semibold text-brand-dark">
                  {row.label}
                </span>
                {row.isLatest ? (
                  <span className="rounded-full bg-brand-cta/10 px-2 py-0.5 text-[11px] font-semibold text-brand-cta-dark">
                    Latest
                  </span>
                ) : null}
                <span className="text-brand-muted">
                  {row.rowCount} players
                  {row.skippedCount > 0 ? `, ${row.skippedCount} left out` : ""}
                </span>
                <span className="ml-auto text-xs text-brand-muted">
                  {formatDate(row.importedAt)}
                  {row.importedBy ? ` · ${row.importedBy.name}` : ""}
                </span>
              </button>
              {open === row.id ? <ImportDetail id={row.id} /> : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function PlayerRankingsPage() {
  const token = useAppSelector((s) => s.auth.token);
  const user = useAppSelector((s) => s.auth.user);
  const hydrated = useHydrated();

  const [runImport, { isLoading }] = useImportRankingsMutation();
  const [file, setFile] = useState<File | null>(null);
  const [picks, setPicks] = useState<Map<number, number | null>>(new Map());
  const [preview, setPreview] = useState<RankingPreview | null>(null);
  const [done, setDone] = useState<RankingPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const pickList = (map: Map<number, number | null>): RowPick[] =>
    [...map.entries()].map(([lineNumber, playerId]) => ({
      lineNumber,
      playerId,
    }));

  const check = async (chosen: File, nextPicks: Map<number, number | null>) => {
    setError(null);
    try {
      const result = await runImport({
        file: chosen,
        picks: pickList(nextPicks),
        dryRun: true,
      }).unwrap();
      setPreview(result);
      setPicks(nextPicks);
      setFile(chosen);
    } catch (e) {
      setError(getApiErrorMessage(e, "That file could not be read."));
    }
  };

  const choose = (chosen: File | null | undefined) => {
    if (!chosen) return;
    setDone(null);
    setPreview(null);
    setShowAll(false);
    // A new file starts with no picks: line numbers belong to one file.
    void check(chosen, new Map());
  };

  const setPick = (lineNumber: number, playerId: number | null | undefined) => {
    if (!file) return;
    const next = new Map(picks);
    if (playerId === undefined) next.delete(lineNumber);
    else next.set(lineNumber, playerId);
    void check(file, next);
  };

  const confirm = async () => {
    if (!file) return;
    setError(null);
    try {
      const result = await runImport({
        file,
        picks: pickList(picks),
        dryRun: false,
      }).unwrap();
      setDone(result);
      setPreview(null);
      setFile(null);
      setPicks(new Map());
    } catch (e) {
      setError(getApiErrorMessage(e, "The rankings could not be imported."));
    }
  };

  const downloadTemplate = async () => {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/rankings/template`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error("Template download failed");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "player-rankings.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("The template could not be downloaded. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  const shownRows = useMemo(() => {
    if (!preview) return [];
    if (showAll) return preview.rows;
    return preview.rows.filter(
      (r) =>
        BLOCKING_STATUSES.has(r.status) ||
        r.status === "picked" ||
        r.status === "skipped" ||
        r.duplicateRank,
    );
  }, [preview, showAll]);

  if (!hydrated) return null;
  if (user?.role !== "superAdmin") {
    return (
      <p className="text-sm text-brand-muted">
        Only a Super Admin can import player rankings.
      </p>
    );
  }

  const s = preview?.summary;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">Player Rankings</h1>
        <p className="text-sm text-brand-muted">
          Dynamic Free Agency prices every free agent and extension from a
          player&apos;s rank. Import Hashtag Basketball&apos;s 9-category
          rankings here: weekly in season from about week 3, and one Final list
          after the fantasy playoffs, before Apr 19. The rankings apply to every
          league. Only the latest import is used; a player missing from it
          counts as unranked.
        </p>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">
          <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {done ? (
        <div className="flex items-start gap-2 rounded-xl bg-brand-cta/10 px-4 py-3 text-sm text-brand-cta-dark">
          <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {done.summary.label} imported: {done.summary.ready} players ranked
            {done.summary.skipped > 0
              ? `, ${done.summary.skipped} left out`
              : ""}
            . Players already on a free agency market keep the values they were
            priced with.
          </span>
        </div>
      ) : null}

      <div className="rounded-xl border border-brand-border bg-white p-6 shadow-card">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files?.[0]);
          }}
          className="flex flex-col items-center rounded-lg border-2 border-dashed border-brand-border px-6 py-8 text-center"
        >
          <FiUploadCloud className="h-8 w-8 text-brand-cta-dark" />
          <p className="mt-2 text-sm font-semibold text-brand-dark">
            Drop the rankings CSV here
          </p>
          <p className="mt-0.5 max-w-md text-xs text-brand-muted">
            Columns: <code>Player Name</code>, <code>Rank</code> (1 = best),{" "}
            <code>Season</code> written as 2026-27, and <code>Type</code>: Final
            or Current. One season and one type per file. Nothing is saved until
            you confirm.
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isLoading}
            className="mt-3 rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-50"
          >
            {isLoading && !preview ? "Checking…" : "Choose a file"}
          </button>
        </div>
        <button
          type="button"
          onClick={() => void downloadTemplate()}
          disabled={downloading}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cta-dark hover:underline disabled:opacity-50"
        >
          <FiDownload className="h-3.5 w-3.5" />
          {downloading ? "Preparing…" : "Download the template"}
        </button>
      </div>

      {preview && s ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-brand-dark">
            Preview: {s.label}
            {file ? (
              <span className="ml-2 text-xs font-normal text-brand-muted">
                {file.name}
              </span>
            ) : null}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Rows in file" value={s.total} />
            <Stat label="Ready" value={s.ready} tone="text-brand-cta-dark" />
            <Stat
              label="Need you"
              value={s.needsAttention}
              tone={s.needsAttention > 0 ? "text-red-500" : undefined}
            />
            <Stat label="Left out" value={s.skipped} />
            <Stat
              label="Same rank twice"
              value={s.duplicateRanks}
              tone={s.duplicateRanks > 0 ? "text-amber-600" : undefined}
            />
            <Stat
              label="Missing since last"
              value={s.missingSinceLast}
              tone={s.missingSinceLast > 0 ? "text-amber-600" : undefined}
            />
          </div>

          {s.ignoredColumns.length > 0 ? (
            <p className="rounded-lg bg-amber-50 px-4 py-2.5 text-xs text-amber-700">
              Ignored {s.ignoredColumns.length === 1 ? "column" : "columns"}:{" "}
              {s.ignoredColumns.join(", ")}.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-border bg-white px-4 py-3 shadow-card">
            <p className="text-sm text-brand-muted">
              {s.needsAttention > 0
                ? `${s.needsAttention} row${s.needsAttention === 1 ? " needs" : "s need"} a player picked or left out before importing.`
                : `${s.ready} players will be ranked${s.skipped > 0 ? `; ${s.skipped} left out count as unranked` : ""}.`}
            </p>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={isLoading || s.needsAttention > 0 || s.ready === 0}
              className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-50"
            >
              {isLoading ? "Working…" : `Import ${s.label}`}
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setShowAll(false)}
              className={`rounded-full px-3 py-1 font-semibold ${!showAll ? "bg-brand-dark text-white" : "bg-brand-soft text-brand-dark"}`}
            >
              Needs a look
            </button>
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className={`rounded-full px-3 py-1 font-semibold ${showAll ? "bg-brand-dark text-white" : "bg-brand-soft text-brand-dark"}`}
            >
              All rows ({preview.rows.length})
            </button>
          </div>

          {shownRows.length === 0 ? (
            <p className="rounded-xl border border-brand-border bg-white px-4 py-3 text-sm text-brand-muted shadow-card">
              Every row matched one player. Nothing needs you.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-brand-border bg-white shadow-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-brand-border bg-brand-soft/60 text-left text-[11px] uppercase tracking-wide text-brand-muted">
                    <th className="px-4 py-2.5 font-semibold">Line</th>
                    <th className="px-4 py-2.5 font-semibold">Rank</th>
                    <th className="px-4 py-2.5 font-semibold">Name in file</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {shownRows.map((row) => (
                    <tr key={row.lineNumber} className="align-top">
                      <td className="px-4 py-2.5 text-brand-muted">
                        {row.lineNumber}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-brand-dark">
                        {row.rank ?? row.rawRank ?? "—"}
                        {row.duplicateRank ? (
                          <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-700">
                            tie
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-brand-dark">
                        {row.player || (
                          <span className="text-brand-muted">—</span>
                        )}
                        {row.matchedName && row.matchedName !== row.player ? (
                          <p className="text-xs text-brand-muted">
                            → {row.matchedName}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[row.status]}`}
                        >
                          {RANKING_STATUS_LABEL[row.status]}
                        </span>
                        {row.message ? (
                          <p className="mt-1 max-w-xs text-xs text-brand-muted">
                            {row.message}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <RowActions
                          row={row}
                          busy={isLoading}
                          onPick={(playerId) =>
                            setPick(row.lineNumber, playerId)
                          }
                          onUndo={() => setPick(row.lineNumber, undefined)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {preview.missing.length > 0 && s.previous ? (
            <div className="rounded-xl border border-brand-border bg-white shadow-card">
              <button
                type="button"
                onClick={() => setShowMissing((v) => !v)}
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-brand-dark"
                aria-expanded={showMissing}
              >
                {showMissing ? (
                  <FiChevronDown className="h-4 w-4" />
                ) : (
                  <FiChevronRight className="h-4 w-4" />
                )}
                {s.missingSinceLast} player
                {s.missingSinceLast === 1 ? " was" : "s were"} in{" "}
                {s.previous.label} but not in this file
              </button>
              {showMissing ? (
                <div className="border-t border-brand-border px-4 py-3">
                  <p className="mb-2 text-xs text-brand-muted">
                    They will count as unranked once this file is imported.
                    Check that none was renamed or cut off.
                  </p>
                  <ul className="grid gap-x-6 gap-y-1 text-xs text-brand-dark sm:grid-cols-2 lg:grid-cols-3">
                    {preview.missing.map((m) => (
                      <li key={m.playerId}>
                        <span className="text-brand-muted">#{m.rank}</span>{" "}
                        {m.name}
                      </li>
                    ))}
                  </ul>
                  {s.missingSinceLast > preview.missing.length ? (
                    <p className="mt-2 text-xs text-brand-muted">
                      And {s.missingSinceLast - preview.missing.length} more.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <History />
    </div>
  );
}
