"use client";

import { useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiPlus, FiTrash2 } from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  AVORA_CATEGORIES,
  useAvoraPayCurveQuery,
  useAvoraSettingsQuery,
  useRunAvoraRankingsMutation,
  useUpdateAvoraSettingsMutation,
  type AvoraSettings,
  type BlendPreset,
} from "@/lib/store/api/endpoints/rankingsApi";

// V6 Phase 1 (PDF page 43): pool size, category cap, pay curve anchors and
// the 15-game cutoff are Super Admin settings, not hard-coded.

const PRESETS: { key: BlendPreset; label: string; split: string }[] = [
  { key: "nbaStyle", label: "NBA-style", split: "70 / 20 / 10" },
  { key: "balanced", label: "Balanced", split: "60 / 25 / 15" },
  { key: "conservative", label: "Conservative", split: "50 / 30 / 20" },
];

const fieldClass =
  "mt-1 w-28 rounded-lg border border-brand-border px-3 py-2 text-brand-dark";

type AnchorDraft = { perTeam: string; pct: string };

function Editor({ settings }: { settings: AvoraSettings }) {
  const [save, { isLoading }] = useUpdateAvoraSettingsMutation();
  const [run, { isLoading: running }] = useRunAvoraRankingsMutation();
  const [poolSize, setPoolSize] = useState(String(settings.poolSize));
  const [poolPasses, setPoolPasses] = useState(String(settings.poolPasses));
  const [categoryCap, setCategoryCap] = useState(String(settings.categoryCap));
  const [gameCutoff, setGameCutoff] = useState(String(settings.gameCutoff));
  const [noPrior, setNoPrior] = useState(String(settings.noPriorGameCutoff));
  const [anchors, setAnchors] = useState<AnchorDraft[]>(() =>
    settings.payCurve.map((a) => ({
      perTeam: String(a.perTeam),
      pct: String(a.pct),
    })),
  );
  const [presets, setPresets] = useState<BlendPreset[]>(
    settings.enabledBlendPresets,
  );
  const [teams, setTeams] = useState("30");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const teamCount = Math.min(60, Math.max(2, Number(teams) || 30));
  const { data: curve } = useAvoraPayCurveQuery({ teams: teamCount });

  const onSave = async () => {
    setMessage(null);
    try {
      await save({
        poolSize: Number(poolSize),
        poolPasses: Number(poolPasses),
        categoryCap: Number(categoryCap),
        gameCutoff: Number(gameCutoff),
        noPriorGameCutoff: Number(noPrior),
        payCurve: anchors.map((a) => ({
          perTeam: Number(a.perTeam),
          pct: Number(a.pct),
        })),
        enabledBlendPresets: presets,
      }).unwrap();
      setMessage({
        ok: true,
        text: "Saved. Tonight's run uses the new settings.",
      });
    } catch (error) {
      setMessage({ ok: false, text: getApiErrorMessage(error) });
    }
  };

  const onRun = async () => {
    setMessage(null);
    try {
      await run().unwrap();
      setMessage({ ok: true, text: "Rankings recalculated." });
    } catch (error) {
      setMessage({ ok: false, text: getApiErrorMessage(error) });
    }
  };

  const number = (
    label: string,
    value: string,
    set: (v: string) => void,
    hint: string,
  ) => (
    <label className="block text-sm">
      <span className="block font-semibold text-brand-dark">{label}</span>
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => set(e.target.value)}
        className={fieldClass}
      />
      <span className="mt-1 block text-xs text-brand-muted">{hint}</span>
    </label>
  );

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-brand-dark">
              Score and rank
            </h2>
            <p className="mt-0.5 text-sm text-brand-muted">
              {settings.mode
                ? settings.mode.mode === "live"
                  ? `Live Rank for ${settings.mode.season}-${String((settings.mode.season + 1) % 100).padStart(2, "0")}, recalculated every night at 3 AM Eastern.`
                  : `Showing the ${settings.mode.season} locked ranks (offseason).`
                : "No rankings yet."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRun()}
            disabled={running}
            className="rounded-xl border border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark transition hover:bg-brand-soft disabled:opacity-60"
          >
            {running ? "Running…" : "Recalculate now"}
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {number("Pool size", poolSize, setPoolSize, "Top players compared against (300).")}
          {number("Pool passes", poolPasses, setPoolPasses, "Times the pool is re-drawn (3).")}
          {number("Category cap", categoryCap, setCategoryCap, "Each category score is held within ± this (3).")}
          {number("Games cutoff", gameCutoff, setGameCutoff, "Games for a current-season Contract Rank (15).")}
          {number("No prior season", noPrior, setNoPrior, "With no prior season, Live Rank counts from (10).")}
        </div>
        {settings.categories ? (
          <p className="mt-4 text-xs text-brand-muted">
            Category weights {settings.categories.season} (
            {settings.categories.source === "computed"
              ? `from ${settings.categories.fromSeason} game logs`
              : "starting weights"}
            ):{" "}
            {settings.categories.weights
              .map(
                (w) =>
                  `${AVORA_CATEGORIES.find((c) => c.key === w.key)?.label ?? w.key} ${w.weight.toFixed(2)}`,
              )
              .join(" · ")}
          </p>
        ) : null}
      </section>

      <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-brand-dark">Pay curve</h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          Each anchor is a position on the ranking, as players per team times
          the league&apos;s team count. A blended score between two anchors
          gets a share of the cap on a straight line between them. Below the
          last anchor the share slides down to the player&apos;s own minimum
          for his years of service, reached at 13 players per team.
        </p>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span className="text-brand-muted">Preview for</span>
          <input
            inputMode="numeric"
            value={teams}
            onChange={(e) => setTeams(e.target.value)}
            className="w-16 rounded-lg border border-brand-border px-2 py-1 text-brand-dark"
          />
          <span className="text-brand-muted">teams</span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-border text-left text-[11px] uppercase tracking-wide text-brand-muted">
                <th className="py-2 pr-3 font-semibold">Players per team</th>
                <th className="py-2 pr-3 font-semibold">Share of cap</th>
                <th className="py-2 pr-3 font-semibold">Position</th>
                <th className="py-2 pr-3 font-semibold">Score there</th>
                <th className="py-2 font-semibold" />
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {anchors.map((a, index) => {
                const placed = curve?.anchors.find(
                  (c) => c.perTeam === Number(a.perTeam),
                );
                return (
                  <tr key={index}>
                    <td className="py-2 pr-3">
                      <input
                        inputMode="decimal"
                        value={a.perTeam}
                        onChange={(e) =>
                          setAnchors((list) =>
                            list.map((x, i) =>
                              i === index ? { ...x, perTeam: e.target.value } : x,
                            ),
                          )
                        }
                        className="w-24 rounded-lg border border-brand-border px-2 py-1 text-brand-dark"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-1">
                        <input
                          inputMode="decimal"
                          value={a.pct}
                          onChange={(e) =>
                            setAnchors((list) =>
                              list.map((x, i) =>
                                i === index ? { ...x, pct: e.target.value } : x,
                              ),
                            )
                          }
                          className="w-20 rounded-lg border border-brand-border px-2 py-1 text-brand-dark"
                        />
                        <span className="text-brand-muted">%</span>
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-brand-dark">
                      {placed ? `#${placed.position}` : "—"}
                    </td>
                    <td className="py-2 pr-3 text-brand-dark">
                      {placed ? placed.score.toFixed(2) : "—"}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        aria-label="Remove anchor"
                        onClick={() =>
                          setAnchors((list) => list.filter((_, i) => i !== index))
                        }
                        className="rounded-lg p-1.5 text-brand-muted hover:bg-red-50 hover:text-red-600"
                      >
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                );
              })}
              <tr className="text-brand-muted">
                <td className="py-2 pr-3">
                  {curve?.minimumAnchor?.perTeam ?? 13} (fixed)
                </td>
                <td className="py-2 pr-3">His minimum</td>
                <td className="py-2 pr-3">
                  {curve?.minimumAnchor?.position
                    ? `#${curve.minimumAnchor.position}`
                    : "—"}
                </td>
                <td className="py-2 pr-3">
                  {curve?.minimumAnchor?.score != null
                    ? curve.minimumAnchor.score.toFixed(2)
                    : "—"}
                </td>
                <td className="py-2" />
              </tr>
            </tbody>
          </table>
        </div>
        <button
          type="button"
          onClick={() => setAnchors((list) => [...list, { perTeam: "", pct: "" }])}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-cta-dark"
        >
          <FiPlus /> Add anchor
        </button>
      </section>

      <section className="rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-brand-dark">
          Season blend presets
        </h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          How a player&apos;s last three seasons are blended into his contract
          value. NBA-style is the default and always available; turn the others
          on to let commissioners choose them.
        </p>
        <div className="mt-3 space-y-2">
          {PRESETS.map((p) => (
            <label key={p.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                disabled={p.key === "nbaStyle"}
                checked={p.key === "nbaStyle" || presets.includes(p.key)}
                onChange={(e) =>
                  setPresets((list) =>
                    e.target.checked
                      ? [...new Set([...list, p.key])]
                      : list.filter((k) => k !== p.key),
                  )
                }
              />
              <span className="font-semibold text-brand-dark">{p.label}</span>
              <span className="text-brand-muted">{p.split}</span>
            </label>
          ))}
        </div>
      </section>

      {message ? (
        <p
          className={`flex items-center gap-2 rounded-xl p-3 text-sm ${
            message.ok
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.ok ? <FiCheckCircle /> : <FiAlertTriangle />}
          {message.text}
        </p>
      ) : null}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={isLoading}
          className="rounded-xl bg-brand-cta px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:opacity-60"
        >
          {isLoading ? "Saving…" : "Save settings"}
        </button>
      </div>
    </div>
  );
}

export default function AvoraRankingSettingsPage() {
  const { data, isLoading, error } = useAvoraSettingsQuery();
  if (isLoading) return <p className="text-sm text-brand-muted">Loading…</p>;
  if (error || !data) {
    return (
      <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {getApiErrorMessage(error, "Could not load the ranking settings.")}
      </p>
    );
  }
  // Not keyed on updatedAt: a save must not remount the form, or the
  // "Saved" message is lost with it.
  return <Editor settings={data} />;
}
