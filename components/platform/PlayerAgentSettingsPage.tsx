"use client";

import { useState } from "react";
import AgentTuningEditor from "./AgentTuningEditor";
import { FiAlertTriangle, FiCheckCircle } from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  usePlayerAgentSettingsQuery,
  useUpdatePlayerAgentSettingsMutation,
  type PlayerAgentSettings,
} from "@/lib/store/api/endpoints/rankingsApi";
import { useAppSelector } from "@/lib/store/hooks";
import { useHydrated } from "@/lib/useHydrated";

function Editor({ settings }: { settings: PlayerAgentSettings }) {
  const [save, { isLoading }] = useUpdatePlayerAgentSettingsMutation();
  const [drop, setDrop] = useState(String(settings.dailyDropPct));
  const [rfaDrop, setRfaDrop] = useState(String(settings.rfaDailyDropPct));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const submit = async () => {
    setMessage(null);
    try {
      await save({
        dailyDropPct: Number(drop),
        rfaDailyDropPct: Number(rfaDrop),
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
      {/* Not keyed on updatedAt: a remount after saving would wipe the
          "Saved" message. The fields already hold what was saved. */}
      {data ? <Editor settings={data} /> : null}
      {data?.tuning ? (
        <AgentTuningEditor key={`t-${data.updatedAt}`} tuning={data.tuning} />
      ) : null}
    </div>
  );
}
