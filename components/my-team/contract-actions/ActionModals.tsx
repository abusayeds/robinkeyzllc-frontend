"use client";

import { useState } from "react";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  useConvertTwoWayMutation,
  useDecideTeamOptionMutation,
  useDraftPickOptionsQuery,
  useEndTenDayMutation,
  useOfferSheetQuery,
  useQualifyingOfferMutation,
  useRespondOfferSheetMutation,
  useSignDraftPickMutation,
  type DraftPickOptions,
} from "@/lib/store/api/endpoints/contractActionsApi";
import { useRenounceRightsMutation } from "@/lib/store/api/endpoints/salaryApi";
import { SIGNED_VIA } from "@/components/free-agency/OfferSheetModal";
import { money } from "@/lib/money";
import {
  ActionDialog,
  ActionImpact,
  Facts,
  Warning,
  dateLabel,
  roomMoney,
  seasonLabel,
} from "./ActionDialog";

type Base = {
  leagueId: number;
  teamId: number;
  leaguePlayerId: number;
  playerName: string;
  onClose: () => void;
  onDone: (message: string) => void;
};

/** This season's cap room, when the league has a cap to have room under. */
export type CapRoomBySeason = (seasonStartYear: number) => number | null;

const num = (value: unknown) => (typeof value === "number" ? value : 0);
const str = (value: unknown) => (typeof value === "string" ? value : null);

// ------------------------------------------------------------ 3.5 Team option
export function TeamOptionModal({
  detail,
  capRoomFor,
  ...base
}: Base & {
  detail: Record<string, unknown>;
  capRoomFor: CapRoomBySeason;
}) {
  const season = num(detail.seasonStartYear);
  const salary = num(detail.salary);
  const rookie = detail.rookie === true;
  const deadline = str(detail.deadline);
  const [step, setStep] = useState<"choose" | "exercised" | "declined">(
    "choose",
  );
  const [error, setError] = useState<string | null>(null);
  const [decide, { isLoading }] = useDecideTeamOptionMutation();

  const send = async (decision: "exercised" | "declined") => {
    setError(null);
    try {
      await decide({
        leagueId: base.leagueId,
        teamId: base.teamId,
        leaguePlayerId: base.leaguePlayerId,
        decision,
      }).unwrap();
      base.onDone(
        decision === "exercised"
          ? `${base.playerName}'s ${seasonLabel(season)} team option was exercised. That season is now fully guaranteed.`
          : `${base.playerName}'s ${seasonLabel(season)} team option was declined.`,
      );
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "That option could not be decided."));
    }
  };

  const terms = (
    <Facts
      rows={[
        { label: "Option season", value: seasonLabel(season) },
        { label: "Salary", value: money(salary) },
        { label: "Kind", value: rookie ? "Rookie scale option" : "Team option" },
        { label: "Decide by", value: dateLabel(deadline) },
      ]}
    />
  );

  if (step === "choose") {
    return (
      <ActionDialog
        testId="team-option-modal"
        title={`${base.playerName} — team option`}
        subtitle="Exercise keeps him and guarantees the season. Decline ends his contract a season early."
        onClose={base.onClose}
        error={error}
        extraButtons={
          <button
            type="button"
            data-testid="option-decline"
            onClick={() => setStep("declined")}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            Decline
          </button>
        }
        confirmLabel="Exercise"
        onConfirm={() => setStep("exercised")}
      >
        {terms}
        <p className="text-xs text-brand-muted">
          An option left undecided at the deadline is declined automatically.
        </p>
      </ActionDialog>
    );
  }

  if (step === "exercised") {
    return (
      <ActionDialog
        testId="team-option-confirm"
        title={`Exercise ${base.playerName}'s option?`}
        onClose={base.onClose}
        confirmLabel="Exercise option"
        onConfirm={() => void send("exercised")}
        busy={isLoading}
        error={error}
      >
        {terms}
        <p className="text-sm text-brand-dark">
          His {seasonLabel(season)} salary of {money(salary)} becomes fully
          guaranteed. This cannot be undone.
        </p>
      </ActionDialog>
    );
  }

  return (
    <ActionDialog
      testId="team-option-confirm"
      title={`Decline ${base.playerName}'s option?`}
      onClose={base.onClose}
      confirmLabel="Decline option"
      onConfirm={() => void send("declined")}
      busy={isLoading}
      danger
      error={error}
    >
      {terms}
      <ActionImpact
        deadCap={[]}
        capRoom={{
          seasonStartYear: season,
          before: capRoomFor(season),
          change: salary,
        }}
        rightsLost={[
          `His ${seasonLabel(season)} season and any after it come off his contract.`,
          `He becomes a free agent when the ${seasonLabel(season - 1)} season ends.`,
          ...(rookie
            ? [
                `You can re-sign him for no more than the declined option, ${money(salary)}, in the first year.`,
              ]
            : []),
        ]}
      />
    </ActionDialog>
  );
}

// ------------------------------------------------------- 3.6 Qualifying offer
export function QualifyingOfferModal({
  detail,
  ...base
}: Base & { detail: Record<string, unknown> }) {
  const mode = detail.mode === "withdraw" ? "withdraw" : "extend";
  const amount = num(detail.amount);
  const deadline = str(detail.deadline);
  const [error, setError] = useState<string | null>(null);
  const [send, { isLoading }] = useQualifyingOfferMutation();

  const confirm = async () => {
    setError(null);
    try {
      await send({
        leagueId: base.leagueId,
        teamId: base.teamId,
        leaguePlayerId: base.leaguePlayerId,
        mode,
      }).unwrap();
      base.onDone(
        mode === "extend"
          ? `A ${money(amount)} qualifying offer was extended to ${base.playerName}. He will be a restricted free agent.`
          : `${base.playerName}'s qualifying offer was withdrawn. He will be an unrestricted free agent.`,
      );
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "That could not be saved."));
    }
  };

  if (mode === "extend") {
    return (
      <ActionDialog
        testId="qo-modal"
        title={`Extend a qualifying offer to ${base.playerName}?`}
        subtitle="A one-year offer that makes him a restricted free agent."
        onClose={base.onClose}
        confirmLabel="Extend qualifying offer"
        onConfirm={() => void confirm()}
        busy={isLoading}
        error={error}
      >
        <Facts
          rows={[
            { label: "Qualifying offer", value: money(amount) },
            { label: "Extend by", value: dateLabel(deadline) },
          ]}
        />
        <p className="text-xs text-brand-muted">
          When his contract ends you may match any offer sheet another team
          signs him to. He can also accept the qualifying offer itself, a
          one-year contract for this amount.
        </p>
      </ActionDialog>
    );
  }

  return (
    <ActionDialog
      testId="qo-modal"
      title={`Withdraw ${base.playerName}'s qualifying offer?`}
      onClose={base.onClose}
      confirmLabel="Withdraw qualifying offer"
      onConfirm={() => void confirm()}
      busy={isLoading}
      danger
      error={error}
    >
      <Facts
        rows={[
          { label: "Qualifying offer", value: money(amount) },
          { label: "Withdraw by", value: dateLabel(deadline) },
        ]}
      />
      <ActionImpact
        rightsLost={[
          "He becomes an unrestricted free agent.",
          "You can no longer match an offer sheet for him.",
          "This cannot be undone.",
        ]}
      />
    </ActionDialog>
  );
}

// -------------------------------------------------------------- 3.7 Convert
/** A 10-day contract ends at midnight ET after its 10th day: show that day. */
export const tenDayLastDay = (endsAt: string) =>
  new Date(Date.parse(endsAt) - 1).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  });

/** V6 (page 13): end a 10-day contract early to open his roster spot. */
export function EndTenDayModal({
  contractId,
  endsAt,
  ...base
}: Base & { contractId: number; endsAt: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [end, { isLoading }] = useEndTenDayMutation();

  const confirm = async () => {
    setError(null);
    try {
      await end({ leagueId: base.leagueId, contractId }).unwrap();
      base.onDone(`${base.playerName}'s 10-day contract has ended. He is back in free agency.`);
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "The 10-day contract could not be ended."));
    }
  };

  return (
    <ActionDialog
      testId="end-ten-day-modal"
      title={`End ${base.playerName}'s 10-day contract`}
      subtitle="He returns to free agency and his standard roster spot opens."
      onClose={base.onClose}
      confirmLabel="End 10-Day Contract"
      onConfirm={() => void confirm()}
      busy={isLoading}
      error={error}
    >
      <Facts rows={[{ label: "Last day", value: endsAt ? tenDayLastDay(endsAt) : "—" }]} />
    </ActionDialog>
  );
}

export function ConvertModal(base: Base) {
  const [years, setYears] = useState(1);
  const [salary, setSalary] = useState("");
  const [raise, setRaise] = useState("0");
  const [signedVia, setSignedVia] = useState("capSpace");
  const [error, setError] = useState<string | null>(null);
  const [convert, { isLoading }] = useConvertTwoWayMutation();

  const firstYearSalary = Math.round(Number(salary.replace(/[^0-9.]/g, "")));

  const confirm = async () => {
    setError(null);
    try {
      await convert({
        leagueId: base.leagueId,
        teamId: base.teamId,
        leaguePlayerId: base.leaguePlayerId,
        years,
        firstYearSalary,
        raisePct: Number(raise) || 0,
        contractType: "standard",
        signedVia,
      }).unwrap();
      base.onDone(
        `${base.playerName} was converted to a standard contract and takes a standard roster spot.`,
      );
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "He could not be converted."));
    }
  };

  const field =
    "mt-1 w-full rounded-lg border border-brand-border px-3 py-2 text-sm text-brand-dark focus:border-brand-cta focus:outline-none";

  return (
    <ActionDialog
      testId="convert-modal"
      title={`Convert ${base.playerName} to a standard contract`}
      subtitle="His two-way deal ends and a new standard contract starts. The same cap rules as any signing apply."
      onClose={base.onClose}
      confirmLabel="Convert"
      onConfirm={() => void confirm()}
      busy={isLoading}
      disabled={!firstYearSalary}
      error={error}
    >
      <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-brand-muted">
        <label>
          Years
          <select
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            className={field}
            data-testid="convert-years"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          First-year salary
          <input
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            placeholder="e.g. 2000000"
            inputMode="numeric"
            className={field}
            data-testid="convert-salary"
          />
        </label>
        <label>
          Annual raise %
          <input
            value={raise}
            onChange={(e) => setRaise(e.target.value)}
            inputMode="decimal"
            className={field}
          />
        </label>
        <label>
          Signed via
          <select
            value={signedVia}
            onChange={(e) => setSignedVia(e.target.value)}
            className={field}
            data-testid="convert-signed-via"
          >
            {SIGNED_VIA.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </ActionDialog>
  );
}

// -------------------------------------------------------------- 3.9 Renounce
export function RenounceModal({
  holdAmount,
  seasonStartYear,
  capRoomFor,
  isDraftPick,
  ...base
}: Base & {
  holdAmount: number | null;
  seasonStartYear: number;
  capRoomFor: CapRoomBySeason;
  isDraftPick: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [renounce, { isLoading }] = useRenounceRightsMutation();

  const confirm = async () => {
    setError(null);
    try {
      await renounce({
        leagueId: base.leagueId,
        teamId: base.teamId,
        leaguePlayerId: base.leaguePlayerId,
      }).unwrap();
      base.onDone(
        `You renounced ${base.playerName}. His cap hold is gone and he is an unrestricted free agent.`,
      );
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "His rights could not be renounced."));
    }
  };

  return (
    <ActionDialog
      testId="renounce-modal"
      title={`Renounce ${base.playerName}?`}
      onClose={base.onClose}
      confirmLabel="Renounce rights"
      onConfirm={() => void confirm()}
      busy={isLoading}
      danger
      error={error}
    >
      <ActionImpact
        deadCap={[]}
        capRoom={{
          seasonStartYear,
          before: capRoomFor(seasonStartYear),
          change: holdAmount ?? 0,
        }}
        rightsLost={[
          isDraftPick ? "His draft rights." : "His Bird rights.",
          "He becomes an unrestricted free agent anyone can sign.",
          "This cannot be undone.",
        ]}
      />
    </ActionDialog>
  );
}

// ------------------------------------------------------- 3.11 Offer sheet
export function OfferSheetMatchModal({
  offerId,
  ...base
}: Base & { offerId: number }) {
  const { data, isLoading, isError, error: loadError } = useOfferSheetQuery({
    leagueId: base.leagueId,
    offerId,
  });
  const [respond, { isLoading: saving }] = useRespondOfferSheetMutation();
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (match: boolean) => {
    setError(null);
    try {
      await respond({ leagueId: base.leagueId, offerId, match }).unwrap();
      base.onDone(
        match
          ? `You matched the offer sheet. ${base.playerName} stays with your team on its terms.`
          : `You declined to match. ${base.playerName} signs with ${data?.offer.team.name ?? "the other team"}.`,
      );
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "That could not be saved."));
    }
  };

  if (isError || isLoading || !data) {
    return (
      <ActionDialog
        testId="offer-sheet-modal"
        title={`${base.playerName} — offer sheet`}
        onClose={base.onClose}
      >
        <p className="text-sm text-brand-muted">
          {isError
            ? getApiErrorMessage(loadError, "The offer sheet could not be loaded.")
            : "Loading the offer sheet…"}
        </p>
      </ActionDialog>
    );
  }

  const offer = data.offer;
  const terms = (
    <>
      <Facts
        rows={[
          { label: "Offering team", value: offer.team.name },
          {
            label: "Contract",
            value: `${offer.years} yr · ${money(offer.totalValue)}`,
          },
          { label: "Match by", value: dateLabel(offer.matchDeadline) },
        ]}
      />
      <ul className="divide-y divide-brand-border rounded-lg border border-brand-border text-xs">
        {data.seasons.map((season) => (
          <li
            key={season.seasonStartYear}
            className="flex justify-between px-3 py-1.5"
          >
            <span className="text-brand-dark">
              {seasonLabel(season.seasonStartYear)}
            </span>
            <span className="text-brand-muted">{money(season.salary)}</span>
          </li>
        ))}
      </ul>
    </>
  );

  if (declining) {
    return (
      <ActionDialog
        testId="offer-sheet-decline-confirm"
        title={`Let ${base.playerName} go?`}
        onClose={base.onClose}
        confirmLabel="Decline to match"
        onConfirm={() => void send(false)}
        busy={saving}
        danger
        error={error}
      >
        {terms}
        <ActionImpact
          capRoom={{
            seasonStartYear: data.seasons[0]?.seasonStartYear ?? 0,
            before: data.capRoomBefore,
            change: data.capHold,
          }}
          rightsLost={[
            `He signs with ${offer.team.name} on these terms.`,
            "His Bird rights and your right to match.",
            "This cannot be undone.",
          ]}
        />
      </ActionDialog>
    );
  }

  return (
    <ActionDialog
      testId="offer-sheet-modal"
      title={`${base.playerName} — offer sheet from ${offer.team.abbr}`}
      subtitle="Match to keep him on exactly these terms, or decline and he joins their team."
      onClose={base.onClose}
      confirmLabel="Match"
      onConfirm={() => void send(true)}
      busy={saving}
      disabled={!!data.hardCapProblem}
      error={error}
      extraButtons={
        <button
          type="button"
          data-testid="offer-sheet-decline"
          onClick={() => setDeclining(true)}
          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
        >
          Decline
        </button>
      }
    >
      {terms}
      <Facts
        rows={[
          { label: "His cap hold now", value: money(data.capHold) },
          {
            label: "Cap room if you match",
            value: `${roomMoney(data.capRoomBefore)} → ${roomMoney(data.capRoomAfter)}`,
            tone: data.capRoomAfter < data.capRoomBefore ? "bad" : undefined,
          },
        ]}
      />
      {data.hardCapProblem ? (
        <Warning>
          <span data-testid="hard-cap-problem">
            You cannot match: {data.hardCapProblem}
          </span>
        </Warning>
      ) : null}
      <p className="text-xs text-brand-muted">
        If you do nothing by the deadline he signs with {offer.team.name}.
      </p>
    </ActionDialog>
  );
}

// ------------------------------------------------------ 3.12 Sign draft pick
export function SignDraftPickModal(base: Base) {
  const { data, isLoading, isError, error: loadError } =
    useDraftPickOptionsQuery({
      leagueId: base.leagueId,
      teamId: base.teamId,
      leaguePlayerId: base.leaguePlayerId,
    });
  const [sign, { isLoading: saving }] = useSignDraftPickMutation();
  const [choice, setChoice] = useState<
    DraftPickOptions["options"][number]["structure"] | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  const usable = (structure: string) =>
    structure === "twoWay" ? !!data?.twoWaySpotOpen : !!data?.standardSpotOpen;

  const picked =
    choice ?? data?.options.find((option) => usable(option.structure))?.structure ?? null;

  const confirm = async () => {
    if (!picked) return;
    setError(null);
    try {
      await sign({
        leagueId: base.leagueId,
        teamId: base.teamId,
        leaguePlayerId: base.leaguePlayerId,
        structure: picked,
      }).unwrap();
      base.onDone(`${base.playerName} signed his rookie contract.`);
      base.onClose();
    } catch (e) {
      setError(getApiErrorMessage(e, "He could not be signed."));
    }
  };

  return (
    <ActionDialog
      testId="draft-pick-modal"
      title={`Sign ${base.playerName}`}
      subtitle={
        data
          ? `Round ${data.round}, pick ${data.pick} · ${
              data.round === 1 ? "Rookie scale" : "Second-Round Pick Exception"
            }`
          : undefined
      }
      onClose={base.onClose}
      confirmLabel="Sign"
      onConfirm={() => void confirm()}
      busy={saving}
      disabled={!picked}
      error={error}
    >
      {isError ? (
        <p className="text-sm text-brand-muted">
          {getApiErrorMessage(loadError, "His options could not be loaded.")}
        </p>
      ) : isLoading || !data ? (
        <p className="text-sm text-brand-muted">Loading…</p>
      ) : (
        <div className="space-y-2">
          {data.options.map((option) => {
            const open = usable(option.structure);
            return (
              <label
                key={option.structure}
                title={
                  open
                    ? undefined
                    : option.structure === "twoWay"
                      ? "No open two-way spot."
                      : "No open standard roster spot."
                }
                className={`block rounded-lg border px-3 py-2.5 ${
                  picked === option.structure
                    ? "border-brand-cta bg-brand-soft/50"
                    : "border-brand-border"
                } ${open ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-brand-dark">
                  <input
                    type="radio"
                    name="draft-structure"
                    value={option.structure}
                    disabled={!open}
                    checked={picked === option.structure}
                    onChange={() => setChoice(option.structure)}
                    data-testid={`draft-option-${option.structure}`}
                  />
                  {option.label}
                </span>
                <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 pl-5 text-[11px] text-brand-muted">
                  {option.seasons.map((season) => (
                    <span key={season.seasonStartYear}>
                      {seasonLabel(season.seasonStartYear)}{" "}
                      {money(season.salary)}
                      {season.teamOption ? " (TO)" : ""}
                    </span>
                  ))}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </ActionDialog>
  );
}
