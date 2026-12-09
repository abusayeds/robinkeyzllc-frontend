"use client";

import { useState } from "react";
import AgentTuningEditor from "./AgentTuningEditor";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  usePlayerAgentSettingsQuery,
  useUpdatePlayerAgentSettingsMutation,
  type PlayerAgentSettings,
  type RankBand,
} from "@/lib/store/api/endpoints/rankingsApi";
import { useAppSelector } from "@/lib/store/hooks";
import { useHydrated } from "@/lib/useHydrated";

type Kind = "max" | "pct" | "minimum";

/** One editable band. Ranks are text while typed, so a cleared box is allowed. */
type Draft = { toRank: string; kind: Kind; pct: string };

const toDrafts = (table: RankBand[]): Draft[] =>
  table.map((b) => ({
    toRank: b.toRank === null ? "" : String(b.toRank),
    kind: b.value === "max" ? "max" : b.value === "minimum" ? "minimum" : "pct",
    pct: typeof b.value === "number" ? String(b.value) : "",
  }));

/**
 * Bands follow each other, so only the end rank is typed: each band starts
 * one after the one before, and the last one runs on forever.
 */
const toTable = (drafts: Draft[]): RankBand[] => {
  let from = 1;
  return drafts.map((d, index) => {
    const last = index === drafts.length - 1;
    const toRank = last ? null : Number(d.toRank);
    const band: RankBand = {
      fromRank: from,
      toRank,
      value: d.kind === "pct" ? Number(d.pct) : d.kind,
    };
    from = (toRank ?? from) + 1;
    return band;
  });
};

function Editor({ settings }: { settings: PlayerAgentSettings }) {
  const [save, { isLoading }] = useUpdatePlayerAgentSettingsMutation();
  const [drop, setDrop] = useState(String(settings.dailyDropPct));
  const [rfaDrop, setRfaDrop] = useState(String(settings.rfaDailyDropPct));
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    toDrafts(settings.defaultRankTable),
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const table = toTable(drafts);
  const update = (index: number, patch: Partial<Draft>) =>
    setDrafts((list) =>
      list.map((d, i) => (i === index ? { ...d, ...patch } : d)),
    );

  const submit = async () => {
    setMessage(null);
    try {
      await save({
        dailyDropPct: Number(drop),
        rfaDailyDropPct: Number(rfaDrop),
        defaultRankTable: table,
      }).unwrap();
      setMessage({
        ok: true,
        text: "Saved. Every league uses these numbers from now on.",
      });
    } catch (e) {
      setMessage({
        ok: false,
        text: getApiErrorMessage(e, "The settings could not be saved."),
      });
    }
  };

  const reset = () => {
    setDrop(String(settings.dailyDropPct));
    setRfaDrop(String(settings.rfaDailyDropPct));
    setDrafts(toDrafts(settings.defaultRankTable));
    setMessage(null);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-brand-dark">
          Daily price drop
        </h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          Once a free agent&apos;s patience runs out unsigned, his ask and floor
          drop every day at 3:00 AM ET by this share of the previous day&apos;s
          amount, never below his minimum salary.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-semibold text-brand-dark">Free agents</span>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={drop}
                onChange={(e) => setDrop(e.target.value)}
                className="w-28 rounded-lg border border-brand-border px-3 py-2"
              />
              <span className="text-brand-muted">% a day</span>
            </div>
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-brand-dark">
              Restricted free agents
            </span>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={rfaDrop}
                onChange={(e) => setRfaDrop(e.target.value)}
                className="w-28 rounded-lg border border-brand-border px-3 py-2"
              />
              <span className="text-brand-muted">% a day</span>
            </div>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-brand-dark">
          Market value when contracts are thin
        </h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          A player&apos;s market value is normally the median of contracts held
          by players ranked near him. When fewer than about 5 exist, even after
          widening the band, this table is used instead.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-border text-left text-[11px] uppercase tracking-wide text-brand-muted">
                <th className="py-2 pr-3 font-semibold">Ranks</th>
                <th className="py-2 pr-3 font-semibold">Market value</th>
                <th className="py-2 font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {drafts.map((d, index) => {
                const last = index === drafts.length - 1;
                return (
                  <tr key={index}>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span className="w-10 text-right font-semibold text-brand-dark">
                          {table[index].fromRank}
                        </span>
                        <span className="text-brand-muted">to</span>
                        {last ? (
                          <span className="text-brand-muted">and beyond</span>
                        ) : (
                          <input
                            type="number"
                            min={table[index].fromRank}
                            value={d.toRank}
                            onChange={(e) =>
                              update(index, { toRank: e.target.value })
                            }
                            aria-label={`Band ${index + 1} last rank`}
                            className="w-20 rounded-lg border border-brand-border px-2 py-1"
                          />
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <select
                          value={d.kind}
                          onChange={(e) =>
                            update(index, { kind: e.target.value as Kind })
                          }
                          aria-label={`Band ${index + 1} value`}
                          className="rounded-lg border border-brand-border px-2 py-1"
                        >
                          <option value="max">His max contract</option>
                          <option value="pct">% of the cap</option>
                          <option value="minimum">Minimum salary</option>
                        </select>
                        {d.kind === "pct" ? (
                          <>
                            <input
                              type="number"
                              min={0.5}
                              max={35}
                              step={0.5}
                              value={d.pct}
                              onChange={(e) =>
                                update(index, { pct: e.target.value })
                              }
                              aria-label={`Band ${index + 1} percent of cap`}
                              className="w-20 rounded-lg border border-brand-border px-2 py-1"
                            />
                            <span className="text-brand-muted">%</span>
                          </>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2 text-right">
                      {drafts.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDrafts((list) =>
                              list.filter((_, i) => i !== index),
                            )
                          }
                          aria-label={`Remove band ${index + 1}`}
                          className="rounded p-1 text-brand-muted hover:text-red-600"
                        >
                          <FiTrash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          onClick={() =>
            setDrafts((list) => {
              // A new band goes before the open-ended last one.
              const copy = [...list];
              const prevEnd =
                copy.length > 1 ? Number(copy[copy.length - 2].toRank) || 0 : 0;
              copy.splice(copy.length - 1, 0, {
                toRank: String(prevEnd + 50),
                kind: "pct",
                pct: "1",
              });
              return copy;
            })
          }
          className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-cta-dark hover:underline"
        >
          <FiPlus className="h-3.5 w-3.5" /> Add a band
        </button>
        <p className="mt-2 text-xs text-brand-muted">
          Unranked players always go on the minimum track.
        </p>
      </section>

      {message ? (
        <div
          className={`flex items-start gap-2 rounded-lg px-4 py-2.5 text-sm ${message.ok ? "bg-brand-cta/10 text-brand-cta-dark" : "bg-red-50 text-red-600"}`}
        >
          {message.ok ? (
            <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <span className="mr-auto text-xs text-brand-muted">
          Last saved {new Date(settings.updatedAt).toLocaleString()}
          {settings.updatedBy ? ` by ${settings.updatedBy.name}` : ""}
        </span>
        <button
          type="button"
          onClick={reset}
          disabled={isLoading}
          className="rounded-lg border border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark disabled:opacity-50"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={isLoading}
          className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-50"
        >
          {isLoading ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

export default function PlayerAgentSettingsPage() {
  const user = useAppSelector((s) => s.auth.user);
  const hydrated = useHydrated();
  const { data, isLoading, error } = usePlayerAgentSettingsQuery(undefined, {
    skip: !hydrated || user?.role !== "superAdmin",
  });

  if (!hydrated) return null;
  if (user?.role !== "superAdmin") {
    return (
      <p className="text-sm text-brand-muted">
        Only a Super Admin can tune the player agent.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">Player Agent</h1>
        <p className="text-sm text-brand-muted">
          The numbers the Dynamic Free Agency player agent runs on, for every
          league. These are starting values to tune in the simulator; more
          appear here as each part of the agent is built.
        </p>
      </div>
      {isLoading ? <p className="text-sm text-brand-muted">Loading…</p> : null}
      {error ? (
        <p className="text-sm text-red-600">
          {getApiErrorMessage(error, "The settings could not be loaded.")}
        </p>
      ) : null}
      {data ? <Editor key={data.updatedAt} settings={data} /> : null}
      {data?.tuning ? (
        <AgentTuningEditor key={`t-${data.updatedAt}`} tuning={data.tuning} />
      ) : null}
    </div>
  );
}
