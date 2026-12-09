"use client";

import { useEffect, useMemo, useState } from "react";
import { FiArrowDown, FiArrowUp } from "react-icons/fi";
import NumberField from "@/components/ui/NumberField";
import TeamLogo from "@/components/ui/TeamLogo";
import {
  getApiErrorMessage,
  useUpdateLeagueSettingsMutation,
  type LeagueSettings,
  type WaiverPriorityMode,
} from "@/lib/store/api";
import { useWaiverWireQuery } from "@/lib/store/api/endpoints/waiversApi";

/**
 * V6 3.2 / Rules 10.13 and 2.8 — how long a waived player stays on waivers,
 * and who wins when more than one team claims him.
 */
export default function WaiverSettingsCard({
  leagueId,
  settings,
  canEdit,
}: {
  leagueId: number;
  settings: LeagueSettings;
  canEdit: boolean;
}) {
  const { data: wire } = useWaiverWireQuery({ leagueId });
  const [update, { isLoading: saving }] = useUpdateLeagueSettingsMutation();

  const [hours, setHours] = useState(settings.waivers.periodHours);
  const [mode, setMode] = useState<WaiverPriorityMode>(settings.waivers.priority);
  const [order, setOrder] = useState<number[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setHours(settings.waivers.periodHours);
    setMode(settings.waivers.priority);
  }, [settings.waivers.periodHours, settings.waivers.priority]);

  // The custom list starts from the order in force today.
  const teams = useMemo(() => wire?.priority ?? [], [wire]);
  useEffect(() => {
    if (teams.length && order.length === 0) setOrder(teams.map((t) => t.teamId));
  }, [teams, order.length]);

  const byId = new Map(teams.map((t) => [t.teamId, t]));
  const move = (index: number, by: -1 | 1) =>
    setOrder((list) => {
      const next = [...list];
      const target = index + by;
      if (target < 0 || target >= next.length) return list;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const save = async () => {
    setMessage(null);
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
      setMessage({ ok: false, text: "The waiver period must be 1 to 168 hours." });
      return;
    }
    try {
      await update({
        leagueId,
        patch: {
          waiverPeriodHours: hours,
          waiverPriority: mode,
          waiverOrder: mode === "custom" ? order : [],
        },
      }).unwrap();
      setMessage({ ok: true, text: "Waiver settings saved." });
    } catch (e) {
      setMessage({ ok: false, text: getApiErrorMessage(e, "Could not save the waiver settings.") });
    }
  };

  return (
    <section
      className="rounded-xl border border-brand-border bg-white shadow-card"
      data-testid="waiver-settings"
    >
      <div className="border-b border-brand-border px-5 py-4">
        <h2 className="text-base font-semibold text-brand-dark">Waivers</h2>
        <p className="mt-0.5 text-sm text-brand-muted">
          A waived player stays on waivers for this long. Other teams can claim
          him; the claim with the highest priority wins, takes on his contract
          and clears the waiving team&apos;s dead cap. Unclaimed, he becomes a
          free agent.
        </p>
      </div>

      <div className="divide-y divide-brand-border">
        <div className="flex items-center justify-between gap-6 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-brand-dark">Waiver period (hours)</p>
            <p className="mt-0.5 text-xs text-brand-muted">48 is the NBA&apos;s period. 1 to 168.</p>
          </div>
          {canEdit ? (
            <NumberField
              value={hours}
              onChange={setHours}
              className="w-20 shrink-0 rounded-lg border border-brand-border bg-white px-2.5 py-1.5 text-center text-sm text-brand-dark outline-none focus:ring-2 focus:ring-brand-cta/30"
            />
          ) : (
            <span className="text-sm font-semibold text-brand-dark">{hours}</span>
          )}
        </div>

        <div className="px-5 py-4">
          <p className="text-sm font-semibold text-brand-dark">Waiver priority</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["reverseStandings", "Reverse standings", "Worst record first."],
                ["custom", "Custom order", "You set the order below."],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                disabled={!canEdit}
                onClick={() => setMode(value)}
                data-testid={`waiver-mode-${value}`}
                className={`rounded-lg border px-3 py-2 text-left text-sm ${
                  mode === value
                    ? "border-brand-cta bg-brand-cta/10 text-brand-cta-dark"
                    : "border-brand-border text-brand-dark"
                } disabled:cursor-default`}
              >
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs text-brand-muted">{hint}</span>
              </button>
            ))}
          </div>

          {mode === "custom" ? (
            <ol className="mt-3 space-y-1.5" data-testid="waiver-order">
              {order.map((id, index) => {
                const team = byId.get(id);
                if (!team) return null;
                return (
                  <li
                    key={id}
                    className="flex items-center gap-2 rounded-lg border border-brand-border px-3 py-1.5 text-sm"
                  >
                    <span className="w-5 text-right text-xs font-semibold text-brand-muted">
                      {index + 1}
                    </span>
                    <TeamLogo name={team.name} src={team.logo} className="h-5 w-5" rounded="rounded" />
                    <span className="flex-1 truncate text-brand-dark">{team.name}</span>
                    {canEdit ? (
                      <>
                        <button
                          type="button"
                          aria-label={`Move ${team.name} up`}
                          onClick={() => move(index, -1)}
                          disabled={index === 0}
                          className="rounded p-1 text-brand-muted hover:bg-brand-soft disabled:opacity-30"
                        >
                          <FiArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${team.name} down`}
                          onClick={() => move(index, 1)}
                          disabled={index === order.length - 1}
                          className="rounded p-1 text-brand-muted hover:bg-brand-soft disabled:opacity-30"
                        >
                          <FiArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>

        {canEdit ? (
          <div className="flex items-center justify-end gap-3 px-5 py-3">
            {message ? (
              <span className={`text-xs ${message.ok ? "text-emerald-600" : "text-red-500"}`}>
                {message.text}
              </span>
            ) : null}
            <button
              type="button"
              onClick={save}
              disabled={saving}
              data-testid="save-waiver-settings"
              className="rounded-lg bg-brand-cta px-4 py-2 text-sm font-semibold text-white hover:bg-brand-cta-dark disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save waiver settings"}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
