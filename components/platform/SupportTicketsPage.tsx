"use client";

import { useState } from "react";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  TICKET_STATUS_LABEL,
  useAllTicketsQuery,
  useUpdateTicketMutation,
  type SupportTicket,
  type SupportTicketStatus,
} from "@/lib/store/api/endpoints/supportApi";
import TicketImages from "@/components/support/TicketImages";
import TicketStatusPill from "@/components/support/TicketStatusPill";

const STATUSES: SupportTicketStatus[] = ["open", "inProgress", "resolved"];

const dateText = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function TicketCard({ ticket }: { ticket: SupportTicket }) {
  const [update, { isLoading }] = useUpdateTicketMutation();
  const [note, setNote] = useState(ticket.adminNote ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = async (patch: {
    status?: SupportTicketStatus;
    adminNote?: string;
  }) => {
    setError(null);
    try {
      await update({ id: ticket.id, ...patch }).unwrap();
    } catch (e) {
      setError(getApiErrorMessage(e, "The ticket could not be updated."));
    }
  };

  return (
    <li
      data-testid="admin-ticket"
      className="space-y-3 rounded-xl border border-brand-border bg-white p-4 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-brand-dark">
            {ticket.subject}
          </p>
          <p className="text-xs text-brand-muted">
            #{ticket.id} · {ticket.user?.name} ({ticket.user?.email}) ·{" "}
            {dateText(ticket.createdAt)}
          </p>
        </div>
        <TicketStatusPill status={ticket.status} />
      </div>

      <p className="whitespace-pre-line text-sm text-brand-dark">
        {ticket.description}
      </p>
      <TicketImages images={ticket.images} />

      {error ? <p className="text-xs text-red-600">{error}</p> : null}

      <div className="flex flex-wrap items-end gap-3 border-t border-brand-border pt-3">
        <label className="space-y-1">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
            Status
          </span>
          <select
            value={ticket.status}
            disabled={isLoading}
            onChange={(e) =>
              void save({ status: e.target.value as SupportTicketStatus })
            }
            className="rounded-lg border border-brand-border px-3 py-1.5 text-sm text-brand-dark outline-none focus:border-brand-cta"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {TICKET_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[14rem] flex-1 space-y-1">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
            Reply to the user
          </span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            placeholder="Shown on the user's ticket"
            className="w-full rounded-lg border border-brand-border px-3 py-1.5 text-sm text-brand-dark outline-none focus:border-brand-cta"
          />
        </label>
        <button
          type="button"
          onClick={() => void save({ adminNote: note })}
          disabled={isLoading || note === (ticket.adminNote ?? "")}
          className="rounded-lg bg-brand-cta px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          Save reply
        </button>
      </div>
    </li>
  );
}

/** V6 (page 42): the Super Admin sees and manages submitted tickets. */
export default function SupportTicketsPage() {
  const [filter, setFilter] = useState<SupportTicketStatus | undefined>();
  const { data, isLoading } = useAllTicketsQuery(filter);
  const counts = data?.counts;
  const total = counts ? STATUSES.reduce((n, s) => n + counts[s], 0) : 0;

  return (
    <div className="space-y-4 pb-12">
      <div className="flex flex-wrap gap-2">
        {([undefined, ...STATUSES] as const).map((s) => (
          <button
            key={s ?? "all"}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              filter === s
                ? "border-brand-dark bg-brand-dark text-white"
                : "border-brand-border bg-white text-brand-dark hover:bg-brand-soft"
            }`}
          >
            {s ? TICKET_STATUS_LABEL[s] : "All"}{" "}
            {counts ? (s ? counts[s] : total) : ""}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-brand-muted">Loading…</p>
      ) : !data?.tickets.length ? (
        <p className="text-sm text-brand-muted">No tickets here.</p>
      ) : (
        <ul className="space-y-3">
          {data.tickets.map((t) => (
            <TicketCard key={`${t.id}-${t.updatedAt}`} ticket={t} />
          ))}
        </ul>
      )}
    </div>
  );
}
