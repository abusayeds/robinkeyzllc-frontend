"use client";

import { useMemo, useState } from "react";
import { getApiErrorMessage } from "@/lib/store/api";
import { useUpdatePlayerAgentSettingsMutation } from "@/lib/store/api/endpoints/rankingsApi";

type Json = number | string | boolean | null | Json[] | { [k: string]: Json };

const SECTION_LABEL: Record<string, string> = {
  temperature: "Market temperature (§3)",
  hidden: "Hidden values (§4)",
  odds: "Motivation odds (§4)",
  scoring: "Offer scoring (§6)",
  leakRealPct: "Leaks: % real (§14)",
  rangeWidthPct: "Asking range width, % of ask",
};

// V6: age sets only the years a player wants, so the age price bands no
// longer apply and are not shown (the server keeps the stored values).
const HIDDEN_SECTIONS = new Set(["age"]);

/** "hotRatio" → "Hot ratio". */
const label = (key: string) =>
  SECTION_LABEL[key] ??
  key
    .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase())
    .replace(/ Pct$/, " %");

/**
 * Spec §18: the numbers to tune, edited globally by the Super Admin (like the
 * salary cap settings). Every value is validated on the server; a missing
 * one falls back to the spec's starting value.
 */
export default function AgentTuningEditor({ tuning }: { tuning: Record<string, Json> }) {
  const [draft, setDraft] = useState<Record<string, Json>>(tuning);
  const [save, { isLoading }] = useUpdatePlayerAgentSettingsMutation();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(tuning), [draft, tuning]);

  const setAt = (path: (string | number)[], value: number) => {
    setDraft((cur) => {
      const next = structuredClone(cur) as Record<string, Json>;
      let node: Json = next;
      for (const key of path.slice(0, -1)) node = (node as Record<string, Json>)[key as string];
      (node as Record<string, Json>)[path[path.length - 1] as string] = value;
      return next;
    });
  };

  const submit = async () => {
    setMessage(null);
    try {
      await save({ tuning: draft }).unwrap();
      setMessage({ ok: true, text: "Saved. New free agents are priced and scored with these numbers." });
    } catch (e) {
      setMessage({ ok: false, text: getApiErrorMessage(e, "These numbers could not be saved.") });
    }
  };

  const render = (value: Json, path: (string | number)[]): React.ReactNode => {
    if (typeof value === "number") {
      return (
        <input
          type="number"
          step="any"
          value={value}
          onChange={(e) => setAt(path, Number(e.target.value))}
          className="w-24 rounded-lg border border-brand-border px-2 py-1 text-right text-sm outline-none focus:border-brand-cta"
        />
      );
    }
    if (Array.isArray(value)) {
      return (
        <div className="flex flex-wrap gap-1">
          {value.map((v, i) => (
            <span key={i}>{render(v, [...path, i])}</span>
          ))}
        </div>
      );
    }
    if (value && typeof value === "object") {
      return (
        <div className="space-y-1.5 border-l border-brand-border pl-3">
          {Object.entries(value).map(([k, v]) => (
            <div key={k} className={typeof v === "object" && v !== null && !Array.isArray(v) ? "" : "flex items-center justify-between gap-3"}>
              <span className="text-xs text-brand-muted">{label(k)}</span>
              {render(v, [...path, k])}
            </div>
          ))}
        </div>
      );
    }
    return <span className="text-xs text-brand-muted">{String(value)}</span>;
  };

  return (
    <div className="rounded-xl border border-brand-border bg-white p-6 shadow-card">
      <h2 className="text-base font-semibold text-brand-dark">Player agent numbers</h2>
      <p className="mt-1 text-sm text-brand-muted">
        Starting values from the spec, to tune in the simulator. They apply to every league; commissioners can’t change
        them. Players already on a market keep the hidden values they were given.
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {Object.entries(draft).filter(([k]) => !HIDDEN_SECTIONS.has(k)).map(([k, v]) => (
          <div key={k} className="rounded-lg border border-brand-border p-3">
            <p className="mb-2 text-sm font-semibold text-brand-dark">{label(k)}</p>
            {render(v, [k])}
          </div>
        ))}
      </div>
      {message ? (
        <p className={`mt-3 text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={!dirty || isLoading}
          onClick={() => void submit()}
          className="rounded-lg bg-brand-cta px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-cta-dark disabled:opacity-50"
        >
          Save numbers
        </button>
        <button
          type="button"
          disabled={!dirty || isLoading}
          onClick={() => setDraft(tuning)}
          className="rounded-lg border border-brand-border px-3.5 py-2 text-sm font-medium text-brand-dark hover:bg-brand-soft disabled:opacity-50"
        >
          Discard
        </button>
      </div>
    </div>
  );
}
