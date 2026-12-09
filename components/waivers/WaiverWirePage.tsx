"use client";

import { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCheck, FiClock } from "react-icons/fi";
import { useMyLeaguesQuery } from "@/lib/store/api/endpoints/leagueApi";
import {
  useClaimWaiverMutation,
  useProcessWaiversMutation,
  useWaiverWireQuery,
  useWithdrawWaiverClaimMutation,
  type ClaimRoute,
  type WaiverPlayer,
} from "@/lib/store/api/endpoints/waiversApi";
import { canManageLeague } from "@/lib/store/features/activeLeagueSlice";
import { useAppSelector } from "@/lib/store/hooks";
import { money } from "@/lib/money";
import PlayerHeadshot from "@/components/ui/PlayerHeadshot";
import TeamLogo from "@/components/ui/TeamLogo";
import {
  ActionDialog,
  dateLabel,
  seasonLabel,
} from "@/components/my-team/contract-actions/ActionDialog";

const errorText = (error: unknown, fallback: string) =>
  (error as { data?: { message?: string } })?.data?.message ?? fallback;

const whenLabel = (value: string) =>
  new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** "in 47h 12m", or "ending now" once the period is over. */
function timeLeft(clearsAt: string, now: number) {
  const ms = new Date(clearsAt).getTime() - now;
  if (ms <= 0) return "ending now";
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  return hours > 0 ? `in ${hours}h ${minutes}m` : `in ${minutes}m`;
}

/**
 * V6 3.2 / Rule 10.13 — the waiver wire.
 *
 * A waived player sits here for the league's waiver period. Teams claim him;
 * when the period ends the claim with the highest waiver priority that is
 * still legal wins, the claiming team takes on his contract and the waiving
 * team's dead cap for him is cleared. Unclaimed, he becomes a free agent.
 */
export default function WaiverWirePage() {
  const activeLeague = useAppSelector((s) => s.activeLeague.current);
  const leagueId = activeLeague?.id;
  const isManager = canManageLeague(activeLeague);

  const { data: memberships = [] } = useMyLeaguesQuery(undefined, {
    skip: !leagueId,
  });
  const myTeam = useMemo(
    () => memberships.find((league) => league.id === leagueId)?.team ?? null,
    [memberships, leagueId],
  );

  const { data: wire, isLoading } = useWaiverWireQuery(
    { leagueId: leagueId as number, teamId: myTeam?.id ?? null },
    { skip: !leagueId, pollingInterval: 60_000 },
  );
  const [withdrawClaim, { isLoading: withdrawing }] =
    useWithdrawWaiverClaimMutation();
  const [processWaivers, { isLoading: processing }] =
    useProcessWaiversMutation();

  const [claimFor, setClaimFor] = useState<WaiverPlayer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The countdown only needs minutes.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (!leagueId) {
    return (
      <p className="text-sm text-brand-muted">
        Choose a league to see its waiver wire.
      </p>
    );
  }

  const withdraw = async (claimId: number) => {
    setError(null);
    setNotice(null);
    try {
      await withdrawClaim({ leagueId, claimId }).unwrap();
      setNotice("Claim withdrawn.");
    } catch (e) {
      setError(errorText(e, "That claim could not be withdrawn."));
    }
  };

  const process = async () => {
    setError(null);
    setNotice(null);
    try {
      await processWaivers(leagueId).unwrap();
      setNotice("Every waiver period that has ended is now resolved.");
    } catch (e) {
      setError(errorText(e, "Waivers could not be processed."));
    }
  };

  const players = wire?.players ?? [];

  return (
    <div className="space-y-5" data-testid="waiver-wire">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-dark">Waiver Wire</h1>
          <p className="max-w-3xl text-sm text-brand-muted">
            A waived player stays on waivers for{" "}
            {wire?.periodHours ?? 48} hours. Any other team can claim him;
            the claim with the highest waiver priority wins. The claiming team
            takes on his contract, and the waiving team&apos;s dead cap for him
            is cleared. If nobody claims him, he becomes a free agent.
          </p>
        </div>
        {isManager ? (
          <button
            type="button"
            onClick={process}
            disabled={processing}
            data-testid="process-waivers"
            className="rounded-lg border border-brand-border bg-white px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-soft disabled:opacity-50"
          >
            {processing ? "Processing…" : "Process ended waivers"}
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">
          <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      {notice ? (
        <div className="flex items-start gap-2 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          <FiCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-muted">
            On waivers now
          </h2>

          {isLoading ? (
            <p className="text-sm text-brand-muted">Loading…</p>
          ) : players.length === 0 ? (
            <div className="rounded-xl border border-brand-border bg-white p-8 text-center shadow-card">
              <p className="text-sm font-semibold text-brand-dark">
                Nobody is on waivers.
              </p>
              <p className="mt-1 text-sm text-brand-muted">
                Players appear here when a team waives them.
              </p>
            </div>
          ) : (
            players.map((row) => (
              <WaiverCard
                key={row.waiverId}
                row={row}
                now={now}
                hasTeam={!!myTeam}
                onClaim={() => {
                  setError(null);
                  setNotice(null);
                  setClaimFor(row);
                }}
                onWithdraw={() => row.myClaim && withdraw(row.myClaim.id)}
                withdrawing={withdrawing}
              />
            ))
          )}

          {(wire?.recent.length ?? 0) > 0 ? (
            <div className="pt-3">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-brand-muted">
                Recent results
              </h2>
              <ul className="divide-y divide-brand-border rounded-xl border border-brand-border bg-white shadow-card">
                {wire!.recent.map((row) => (
                  <li
                    key={row.waiverId}
                    className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
                    data-testid="waiver-result"
                  >
                    <PlayerHeadshot
                      name={row.player.name}
                      src={row.player.headshot}
                      className="h-8 w-8"
                    />
                    <span className="font-semibold text-brand-dark">
                      {row.player.name}
                    </span>
                    <span className="text-brand-muted">
                      {row.result === "claimed" && row.claimedBy
                        ? `claimed by ${row.claimedBy.name} from ${row.waivedBy.name}${
                            row.deadMoneyTotal > 0
                              ? `; ${row.waivedBy.abbr}'s ${money(row.deadMoneyTotal)} dead cap cleared`
                              : ""
                          }`
                        : `cleared waivers from ${row.waivedBy.name}; now a free agent`}
                    </span>
                    <span className="ml-auto text-xs text-brand-muted">
                      {dateLabel(row.resolvedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <aside className="h-fit rounded-xl border border-brand-border bg-white p-4 shadow-card">
          <h2 className="text-sm font-semibold text-brand-dark">
            Waiver priority
          </h2>
          <p className="mt-0.5 text-xs text-brand-muted">
            {wire?.priorityMode === "custom"
              ? "Set by the commissioner."
              : "Worst record first."}
          </p>
          <ol className="mt-3 space-y-2" data-testid="waiver-priority">
            {(wire?.priority ?? []).map((row) => (
              <li key={row.teamId} className="flex items-center gap-2 text-sm">
                <span className="w-5 text-right text-xs font-semibold text-brand-muted">
                  {row.rank}
                </span>
                <TeamLogo name={row.name} src={row.logo} className="h-6 w-6" rounded="rounded" />
                <span
                  className={`flex-1 truncate ${
                    row.teamId === myTeam?.id
                      ? "font-semibold text-brand-cta-dark"
                      : "text-brand-dark"
                  }`}
                >
                  {row.name}
                </span>
                <span className="text-xs text-brand-muted">{row.record}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      {claimFor && myTeam ? (
        <ClaimDialog
          leagueId={leagueId}
          teamId={myTeam.id}
          teamName={myTeam.name}
          row={claimFor}
          onClose={() => setClaimFor(null)}
          onDone={(name) => {
            setClaimFor(null);
            setNotice(
              `Claim on ${name} submitted. It is decided when his waiver period ends.`,
            );
          }}
        />
      ) : null}
    </div>
  );
}

function WaiverCard({
  row,
  now,
  hasTeam,
  onClaim,
  onWithdraw,
  withdrawing,
}: {
  row: WaiverPlayer;
  now: number;
  hasTeam: boolean;
  onClaim: () => void;
  onWithdraw: () => void;
  withdrawing: boolean;
}) {
  const legal = (row.routes ?? []).some((route) => route.legal);
  const ownPlayer = (row.routes ?? []).some((route) =>
    route.checks.some(
      (check) => check.label === "Not the team that waived him" && !check.pass,
    ),
  );
  const why = !hasTeam
    ? "You need a team in this league to claim."
    : ownPlayer
      ? "Your team waived him."
      : !legal
        ? "No cap room or exception your team has covers his salary."
        : null;

  return (
    <div
      className="rounded-xl border border-brand-border bg-white p-4 shadow-card"
      data-testid="waiver-card"
    >
      <div className="flex flex-wrap items-start gap-3">
        <PlayerHeadshot
          name={row.player.name}
          src={row.player.headshot}
          className="h-11 w-11"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-brand-dark">
            {row.player.name}
            {row.player.position ? (
              <span className="ml-1.5 text-xs font-medium text-brand-muted">
                {row.player.position}
              </span>
            ) : null}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-brand-muted">
            <TeamLogo name={row.waivedBy.name} src={row.waivedBy.logo} className="h-4 w-4" rounded="rounded" />
            Waived by {row.waivedBy.name} · {dateLabel(row.waivedAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="flex items-center justify-end gap-1 text-xs font-semibold text-amber-700">
            <FiClock className="h-3.5 w-3.5" />
            Clears {timeLeft(row.clearsAt, now)}
          </p>
          <p className="text-xs text-brand-muted">{whenLabel(row.clearsAt)}</p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <Fact label="This season" value={money(row.contract.salaryThisSeason)} />
        <Fact
          label="Contract left"
          value={`${row.contract.years.length} ${row.contract.years.length === 1 ? "season" : "seasons"} · ${money(row.contract.total)}`}
        />
        <Fact
          label="Through"
          value={
            row.contract.years.length
              ? seasonLabel(row.contract.years[row.contract.years.length - 1].seasonStartYear)
              : "—"
          }
        />
      </div>

      {row.deadMoneyTotal > 0 ? (
        <p className="mt-2 text-xs text-brand-muted">
          {row.waivedBy.abbr} carries {money(row.deadMoneyTotal)} of dead cap for
          him{row.isStretched ? " (stretched)" : ""}. A claim clears it.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {row.claimCount !== null ? (
          <span className="mr-auto text-xs text-brand-muted" data-testid="claim-count">
            {row.claimCount} {row.claimCount === 1 ? "claim" : "claims"} so far
          </span>
        ) : null}
        {row.myClaim ? (
          <>
            <span
              className="rounded-full bg-brand-cta/15 px-2.5 py-1 text-xs font-semibold text-brand-cta-dark"
              data-testid="my-claim"
            >
              Your claim · {row.myClaim.routeLabel}
            </span>
            <button
              type="button"
              onClick={onWithdraw}
              disabled={withdrawing}
              data-testid="withdraw-claim"
              className="rounded-lg border border-brand-border px-3 py-1.5 text-sm font-medium text-brand-dark hover:bg-brand-soft disabled:opacity-50"
            >
              Withdraw claim
            </button>
          </>
        ) : (
          <>
            {why ? (
              <span className="text-xs text-brand-muted" data-testid="claim-blocked">
                {why}
              </span>
            ) : null}
            <button
              type="button"
              onClick={onClaim}
              disabled={!!why}
              title={why ?? undefined}
              data-testid="claim-button"
              className="rounded-lg bg-brand-cta px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-cta-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              Claim
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-brand-soft px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
        {label}
      </p>
      <p className="font-semibold text-brand-dark">{value}</p>
    </div>
  );
}

/** For a route that works, the line about money: room left, or how much of the exception it uses. */
function moneyDetail(checks: { label: string; detail?: string }[]) {
  const skip = new Set(["Roster spot available", "Not the team that waived him"]);
  const lines = checks
    .filter((check) => !skip.has(check.label) && check.detail)
    .map((check) => check.detail as string);
  return lines.join(" ") || "Works for your team.";
}

function ClaimDialog({
  leagueId,
  teamId,
  teamName,
  row,
  onClose,
  onDone,
}: {
  leagueId: number;
  teamId: number;
  teamName: string;
  row: WaiverPlayer;
  onClose: () => void;
  onDone: (name: string) => void;
}) {
  const routes = row.routes ?? [];
  const [route, setRoute] = useState<ClaimRoute | null>(
    routes.find((r) => r.legal)?.route ?? null,
  );
  const [claim, { isLoading }] = useClaimWaiverMutation();
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!route) return;
    setError(null);
    try {
      await claim({ leagueId, waiverId: row.waiverId, teamId, route }).unwrap();
      onDone(row.player.name);
    } catch (e) {
      setError(errorText(e, "That claim could not be made."));
    }
  };

  return (
    <ActionDialog
      title={`Claim ${row.player.name}`}
      subtitle={`${teamName} · decided ${whenLabel(row.clearsAt)}`}
      onClose={onClose}
      confirmLabel={isLoading ? "Claiming…" : "Submit claim"}
      onConfirm={submit}
      busy={isLoading}
      disabled={!route}
      error={error}
      testId="claim-dialog"
    >
      <p className="text-sm text-brand-muted">
        If your claim wins, you take on his contract as it stands:{" "}
        <strong className="text-brand-dark">
          {money(row.contract.salaryThisSeason)}
        </strong>{" "}
        this season, {row.contract.years.length}{" "}
        {row.contract.years.length === 1 ? "season" : "seasons"} in all. Pick how
        your team pays for it.
      </p>
      <div className="mt-3 space-y-2">
        {routes.map((option) => {
          const failed = option.checks.filter((check) => !check.pass);
          return (
            <label
              key={option.route}
              data-testid={`claim-route-${option.route}`}
              data-legal={option.legal}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                route === option.route
                  ? "border-brand-cta bg-brand-cta/5"
                  : "border-brand-border"
              } ${option.legal ? "" : "cursor-not-allowed opacity-50"}`}
            >
              <input
                type="radio"
                name="claim-route"
                className="mt-0.5"
                disabled={!option.legal}
                checked={route === option.route}
                onChange={() => setRoute(option.route)}
              />
              <span className="min-w-0">
                <span className="font-semibold text-brand-dark">{option.label}</span>
                <span className="block text-xs text-brand-muted">
                  {option.legal
                    ? moneyDetail(option.checks)
                    : failed.map((c) => c.detail ?? c.label).join(" ")}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-brand-muted">
        The Non-Taxpayer MLE and the Bi-Annual Exception hard-cap your team at
        the First Apron for the rest of the league year; the Taxpayer MLE at the
        Second Apron. Your team&apos;s room is checked again when waivers end.
      </p>
    </ActionDialog>
  );
}
