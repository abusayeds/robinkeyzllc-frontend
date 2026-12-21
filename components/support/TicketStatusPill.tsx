import {
  TICKET_STATUS_LABEL,
  type SupportTicketStatus,
} from "@/lib/store/api/endpoints/supportApi";

const TONE: Record<SupportTicketStatus, string> = {
  open: "bg-amber-100 text-amber-700",
  inProgress: "bg-sky-100 text-sky-700",
  resolved: "bg-brand-cta/15 text-brand-cta-dark",
};

export default function TicketStatusPill({
  status,
}: {
  status: SupportTicketStatus;
}) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[status]}`}
    >
      {TICKET_STATUS_LABEL[status]}
    </span>
  );
}
