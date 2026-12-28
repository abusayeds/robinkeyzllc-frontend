"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FiPause, FiPlay, FiSearch } from "react-icons/fi";
import {
  PHASE_LABEL,
  useDfaBoardQuery,
  useDfaInboxQuery,
  useDfaPauseMutation,
  useDfaResumeMutation,
  type BoardPlayer,
  type DfaStatus,
  type TeamFinances,
} from "@/lib/store/api/endpoints/dfaApi";
import TeamLogo from "@/components/ui/TeamLogo";
import PlayerDetailModal from "@/components/my-team/PlayerDetailModal";
import { cityOf } from "@/components/trade-center/PickTerms";
import { useAppSelector } from "@/lib/store/hooks";
import AcceptedOffersTab from "./AcceptedOffersTab";
import GroupsTab from "./GroupsTab";
import MyOffersTab from "./MyOffersTab";
import OfferScreen from "./OfferScreen";
import SignedPlayersTab from "./SignedPlayersTab";
import OfferSentModal from "@/components/ui/OfferSentModal";
import {
  ErrorBanner,
  Notice,
  btn,
  dateOnly,
  dateTime,
  errorText,
  eventDate,
  input,
  money,
  shortMoney,
} from "./shared";

const TABS = [
  "Free Agents",
  "My Offers",
  "Groups",
  "Accepted Offers",
  "Signed Players",
] as const;
type Tab = (typeof TABS)[number];

/**
 * Dynamic Free Agency. Every owner sees each player's asking range and
 * Wants (V8 item 6: his own free agents' exact asks too), and only his own
 * team's offers. Nobody — commissioner and
 * Super Admin included — sees anything else live (§15).
 */
export default function DynamicFreeAgencyPage({
  leagueId,
  myTeamId,
  status,
}: {
  leagueId: number;
  myTeamId: number | null;
  status: DfaStatus;
}) {
  const role = useAppSelector((s) => s.activeLeague.current?.role);
  const isCommissioner = role === "commissioner" || role === "coCommissioner";
  const { data: board, isLoading } = useDfaBoardQuery(
    { leagueId, teamId: myTeamId },
    { pollingInterval: 60_000 },
  );
  const { data: inbox } = useDfaInboxQuery(
    { leagueId, teamId: myTeamId ?? 0 },
    { skip: !myTeamId, pollingInterval: 60_000 },
  );
  const [pause, { isLoading: pausing }] = useDfaPauseMutation();
  const [resume, { isLoading: resuming }] = useDfaResumeMutation();

  const [tab, setTab] = useState<Tab>("Free Agents");
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("All");
  const [offerFor, setOfferFor] = useState<number | null>(null);
  const [cardFor, setCardFor] = useState<number | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  // V8 item 11: "Offer sent to …'s agent." as a popup, not the green bar.
  const [offerSent, setOfferSent] = useState<{
    message: string;
    ok: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ?player=<leaguePlayerId> (the contracts menu's Re-sign) opens his offer screen.
  const params = useSearchParams();
  useEffect(() => {
    const id = Number(params.get("player")) || null;
    if (id && myTeamId) setOfferFor(id);
  }, [params, myTeamId]);
  // V6: notifications open the tab they are about (?tab=my-offers, accepted, groups).
  useEffect(() => {
    const t = params.get("tab");
    const pick: Record<string, Tab> = {
      "my-offers": "My Offers",
      accepted: "Accepted Offers",
      groups: "Groups",
      signed: "Signed Players",
    };
    if (t && pick[t]) setTab(pick[t]);
  }, [params]);

  const players = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (board?.players ?? []).filter(
      (p) =>
        (!needle || p.player.name.toLowerCase().includes(needle)) &&
        (position === "All" || p.player.position === position),
    );
  }, [board, search, position]);
  const positions = useMemo(
    () => [
      "All",
      ...new Set(
        (board?.players ?? [])
          .map((p) => p.player.position)
          .filter(Boolean) as string[],
      ),
    ],
    [board],
  );

  const s = board?.status ?? status;
  const canOffer =
    !!myTeamId &&
    !s.paused &&
    ["ownWindow", "moratorium", "open", "inSeason"].includes(s.phase);
  const pendingCount =
    (inbox?.offerSheetIds.length ?? 0) +
    (inbox?.priorityPending.length ?? 0) +
    (inbox?.signAndTradeRequests.length ?? 0);

  const togglePause = async () => {
    setError(null);
    try {
      if (s.paused) await resume(leagueId).unwrap();
      else await pause(leagueId).unwrap();
    } catch (e) {
      setError(errorText(e, "Couldn’t change the pause."));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-dark">Free Agency</h1>
          <p className="text-sm text-brand-muted">
            {PHASE_LABEL[s.phase]}
            {s.temperature
              ? ` · ${s.temperature[0].toUpperCase()}${s.temperature.slice(1)} market (${s.temperaturePct! > 0 ? "+" : ""}${s.temperaturePct}%)`
              : ""}
            {s.modeLabel ? ` · ${s.modeLabel}` : ""}
          </p>
        </div>
        {isCommissioner ? (
          <button
            type="button"
            className={s.paused ? btn.primary : btn.ghost}
            disabled={pausing || resuming}
            onClick={() => void togglePause()}
          >
            <span className="inline-flex items-center gap-1.5">
              {s.paused ? <FiPlay /> : <FiPause />}{" "}
              {s.paused ? "Resume free agency" : "Pause free agency"}
            </span>
          </button>
        ) : null}
      </div>

      <ErrorBanner message={error} />
      {flash ? <Notice tone="green">{flash}</Notice> : null}
      {s.paused ? (
        <Notice tone="blue">
          Free agency is paused by the commissioner
          {s.pausedAt ? ` since ${dateTime(s.pausedAt)}` : ""}. Every clock is
          frozen; when it resumes every deadline moves forward by the paused
          time.
        </Notice>
      ) : null}

      <KeyDates status={s} />

      {board?.teamFinances ? <FinancesCard f={board.teamFinances} /> : null}

      <div className="inline-flex flex-wrap rounded-xl border border-brand-border bg-white p-1">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-lg px-3 py-1.5 text-sm transition ${
              tab === item
                ? "bg-brand-cta/15 font-semibold text-brand-cta-dark"
                : "font-medium text-brand-muted hover:text-brand-dark"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {item}
              {item === "My Offers" && pendingCount > 0 ? (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-cta px-1 text-[10px] font-bold text-white">
                  {pendingCount}
                </span>
              ) : null}
            </span>
          </button>
        ))}
      </div>

      {tab === "Free Agents" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-[200px] flex-1">
              <FiSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search free agents..."
                className={`${input} pl-9`}
              />
            </div>
            <select
              className="rounded-lg border border-brand-border bg-white px-3 py-2 text-sm"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
            >
              {positions.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          {isLoading ? (
            <p className="text-sm text-brand-muted">Loading…</p>
          ) : null}
          {!isLoading && players.length === 0 ? (
            <div className="rounded-xl border border-brand-border bg-white p-10 text-center text-sm text-brand-muted shadow-card">
              {s.phase === "beforeOwnWindow"
                ? `The market opens with the own free agent window on ${dateOnly(s.dates.ownWindowAt)}.`
                : "No free agents on the market."}
            </div>
          ) : (
            <Board
              players={players}
              teamName={board?.teamFinances?.name ?? null}
              canOffer={canOffer}
              onOffer={(p) => setOfferFor(p.leaguePlayerId)}
              onCard={(p) => setCardFor(p.player.id)}
            />
          )}
          {!myTeamId ? (
            <p className="text-xs text-brand-muted">
              You don’t hold a team in this league, so you can look but not
              offer.
            </p>
          ) : null}
        </div>
      ) : null}

      {tab === "My Offers" && myTeamId ? (
        <MyOffersTab
          leagueId={leagueId}
          teamId={myTeamId}
          inbox={inbox}
          onRevise={(id) => setOfferFor(id)}
          onFlash={setFlash}
        />
      ) : null}
      {tab === "Groups" && myTeamId ? (
        <GroupsTab leagueId={leagueId} teamId={myTeamId} />
      ) : null}
      {tab === "Accepted Offers" && myTeamId ? (
        <AcceptedOffersTab
          leagueId={leagueId}
          teamId={myTeamId}
          onFlash={setFlash}
        />
      ) : null}
      {tab !== "Free Agents" && tab !== "Signed Players" && !myTeamId ? (
        <p className="text-sm text-brand-muted">
          You don’t hold a team in this league.
        </p>
      ) : null}
      {tab === "Signed Players" ? (
        <SignedPlayersTab leagueId={leagueId} />
      ) : null}

      <PlayerDetailModal
        playerId={cardFor}
        leagueId={leagueId}
        onClose={() => setCardFor(null)}
      />

      {myTeamId ? (
        <OfferScreen
          leagueId={leagueId}
          teamId={myTeamId}
          leaguePlayerId={offerFor}
          onClose={() => setOfferFor(null)}
          onSent={(message, ok = true) => {
            setFlash(null);
            setOfferSent({ message, ok });
            setTab("My Offers");
          }}
        />
      ) : null}

      <OfferSentModal
        message={offerSent?.message ?? null}
        ok={offerSent?.ok}
        onClose={() => setOfferSent(null)}
      />
    </div>
  );
}

/**
 * V6 (page 16, screen fix 6): the team's money, as the Trade Center card
 * shows it: cap space, room under the tax and each apron, and the roster.
 */
function FinancesCard({ f }: { f: TeamFinances }) {
  const dollars = (n: number) =>
    `$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
  return (
    <div className="rounded-xl border border-brand-border bg-white p-4 shadow-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <TeamLogo name={f.name} src={f.logo} className="h-7 w-7 shrink-0" />
          <p className="truncate text-sm font-bold text-brand-dark">
            {f.name} · Team finances
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-dark">
          {f.tierLabel}
        </span>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex justify-between gap-2">
          <dt className="text-brand-muted">Salary total</dt>
          <dd className="font-semibold text-brand-dark">
            {dollars(f.payroll)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-brand-muted">Cap space</dt>
          <dd className="font-semibold text-brand-dark">
            {dollars(f.capSpace)}
          </dd>
        </div>
        {f.lines.slice(1).map((l) => (
          <div key={l.label} className="flex justify-between gap-2">
            <dt className="text-brand-muted">{l.label}</dt>
            <dd
              className={`font-semibold ${l.room < 0 ? "text-red-500" : "text-brand-cta-dark"}`}
            >
              {dollars(l.room)} {l.room < 0 ? "Over" : "Under"}
            </dd>
          </div>
        ))}
        <div className="flex justify-between gap-2">
          <dt className="text-brand-muted">Roster</dt>
          <dd
            className={`font-semibold ${f.roster.count > f.roster.max ? "text-red-500" : "text-brand-dark"}`}
          >
            {f.roster.count} of {f.roster.max}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-brand-muted">Two-way</dt>
          <dd className="font-semibold text-brand-dark">
            {f.twoWay.count} of {f.twoWay.max}
          </dd>
        </div>
        {f.hardCap ? (
          <div className="flex justify-between gap-2">
            <dt className="text-brand-muted">Hard cap</dt>
            <dd className="font-semibold text-orange-700">
              {dollars(f.hardCap.amount)}
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

function KeyDates({ status }: { status: DfaStatus }) {
  const d = status.dates;
  const items: [string, string][] = [
    ["Own FA window", d.ownWindowAt],
    ["Moratorium", d.moratoriumAt],
    ["Free agency opens", d.openAt],
    ["In-season rules", d.inSeasonAt],
    [
      status.faCloses === "tradeDeadline"
        ? "Closes (trade deadline)"
        : "Closes (playoffs start)",
      d.closesAt,
    ],
  ];
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {items.map(([label, at]) => (
        <span
          key={label}
          className="rounded-full border border-brand-border bg-white px-2.5 py-1 text-brand-muted"
        >
          {label}:{" "}
          <span className="font-medium text-brand-dark">{eventDate(at)}</span>
        </span>
      ))}
    </div>
  );
}

/** V8 item 6: "4–5 years" over "5 only from Boston" or "Player option". */
function WantsCell({ p }: { p: BoardPlayer }) {
  const w = p.wants;
  const years = w.min === w.max ? w.min : `${w.min}–${w.max}`;
  const note = [
    w.fifthOnlyFrom ? `5 only from ${w.fifthOnlyFrom}` : null,
    w.playerOption ? "Player option" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <td className="whitespace-nowrap px-3 py-2">
      <p className="text-brand-dark">
        {years} year{w.max === 1 ? "" : "s"}
      </p>
      {note ? <p className="text-xs text-brand-muted">{note}</p> : null}
    </td>
  );
}

/** Name (a link to the player card) over position · UFA · team. */
function PlayerCell({
  p,
  onCard,
}: {
  p: BoardPlayer;
  onCard: (p: BoardPlayer) => void;
}) {
  return (
    // V6: pinned so the name stays in view when the table scrolls sideways on a phone.
    <td className="sticky left-0 z-10 bg-white px-3 py-2 shadow-[1px_0_0_0_var(--tw-shadow-color)] shadow-brand-border">
      <button
        type="button"
        className="text-left font-medium text-brand-dark underline decoration-brand-muted underline-offset-4 hover:decoration-brand-dark"
        onClick={() => onCard(p)}
      >
        {p.player.name}
      </button>
      <p className="flex flex-wrap items-center gap-x-1 text-xs text-brand-muted">
        <span>
          {p.player.position ? `${p.player.position} · ` : ""}
          {p.isRestricted ? "RFA" : "UFA"}
          {p.homeTeam
            ? ` · ${p.isOwn ? cityOf(p.homeTeam.name) : p.homeTeam.abbr}`
            : ""}
        </span>
        {p.isOwn && p.birdYears !== null ? (
          <>
            <span>·</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              Bird rights · {p.birdYears} yr{p.birdYears === 1 ? "" : "s"}
            </span>
          </>
        ) : null}
        {p.isOwn && p.exactAsk === null ? (
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-dark">
            Your free agent
          </span>
        ) : null}
      </p>
    </td>
  );
}

const th = "px-3 py-2 text-left text-xs font-medium text-brand-muted";

/** A section's label and its column heads, inside the one shared table. */
function SectionHead({
  label,
  price,
}: {
  label: string | null;
  price: string;
}) {
  return (
    <>
      {label ? (
        <tr>
          <td
            colSpan={6}
            className="px-3 pb-1 pt-4 text-xs font-medium uppercase tracking-wide text-brand-muted"
          >
            {label}
          </td>
        </tr>
      ) : null}
      <tr className="border-b border-brand-border">
        <th className={th}>Rank</th>
        <th className={`sticky left-0 z-10 bg-white ${th}`}>Player</th>
        <th className={th}>Age</th>
        <th className={th}>{price}</th>
        <th className={th}>Wants</th>
        <th className="px-3 py-2" />
      </tr>
    </>
  );
}

/**
 * V8 item 6 (PDF pages 18–19): during the own window and the moratorium the
 * team's own free agents come first with their exact ask; everyone else
 * below with the asking range. One table, so the columns line up. No row
 * opens anything: the name opens the player card.
 */
function Board({
  players,
  teamName,
  canOffer,
  onOffer,
  onCard,
}: {
  players: BoardPlayer[];
  teamName: string | null;
  canOffer: boolean;
  onOffer: (p: BoardPlayer) => void;
  onCard: (p: BoardPlayer) => void;
}) {
  const own = players.filter((p) => p.exactAsk !== null);
  const all = players.filter((p) => p.exactAsk === null);
  const action = (p: BoardPlayer, label: string, tone: string) =>
    p.status === "agreed" ? (
      <span className="text-xs text-emerald-700">
        Agreed with {p.agreedWith?.name ?? "a team"}
      </span>
    ) : canOffer ? (
      <button type="button" className={tone} onClick={() => onOffer(p)}>
        {p.myOffer && ["sent", "countered", "final"].includes(p.myOffer.status)
          ? "Revise"
          : label}
      </button>
    ) : null;
  return (
    <div className="overflow-x-auto rounded-xl border border-brand-border bg-white shadow-card">
      <table className="w-full text-sm">
        {own.length ? (
          <tbody>
            <SectionHead
              label={`Your free agents · only ${teamName ? cityOf(teamName) : "your team"} sees these asks`}
              price="His ask"
            />
            {own.map((p) => (
              <tr key={p.profileId} className="border-t border-brand-border">
                <td className="px-3 py-2 text-brand-muted">{p.rank ?? "—"}</td>
                <PlayerCell p={p} onCard={onCard} />
                <td className="px-3 py-2">{p.age}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <p className="text-brand-dark">
                    {money(p.exactAsk)} per year
                  </p>
                  <p className="text-xs text-brand-muted">
                    Pay this now and he signs
                  </p>
                </td>
                <WantsCell p={p} />
                <td className="px-3 py-2 text-right">
                  {action(
                    p,
                    "Re-sign",
                    "rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100",
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        ) : null}
        {all.length ? (
          <tbody>
            <SectionHead
              label={own.length ? "All free agents" : null}
              price="Asking range"
            />
            {all.map((p) => (
              <tr key={p.profileId} className="border-t border-brand-border">
                {/* Read-only: the Super Admin's imported rank. */}
                <td className="px-3 py-2 text-brand-muted">{p.rank ?? "—"}</td>
                <PlayerCell p={p} onCard={onCard} />
                <td className="px-3 py-2">{p.age}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  {p.minimumTrack ? (
                    <>Minimum {money(p.askingRange.low)}</>
                  ) : (
                    <>
                      {shortMoney(p.askingRange.low)} –{" "}
                      {shortMoney(p.askingRange.high)}
                    </>
                  )}
                </td>
                <WantsCell p={p} />
                <td className="px-3 py-2 text-right">
                  {action(p, "Make offer", btn.small)}
                </td>
              </tr>
            ))}
          </tbody>
        ) : null}
      </table>
    </div>
  );
}
