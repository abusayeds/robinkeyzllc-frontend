import type { TpePreview as Preview } from "@/lib/store/api/endpoints/tradeApi";
import { tpeAlsoFrom, tpeLine } from "@/lib/tpe";

/**
 * V6 5.3 — the traded player exception this trade will create for the team:
 * the player it is named after, the amount and the expiration date. Shown in
 * each team's card before submitting and where the other teams accept.
 */
export default function TpePreview({ preview }: { preview: Preview }) {
  const also = tpeAlsoFrom(preview.alsoFrom);
  return (
    <div
      className="mt-2 rounded-lg bg-brand-soft px-2.5 py-2 text-xs"
      data-testid="tpe-preview"
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-muted">
        Creates a traded player exception
      </p>
      <p className="mt-0.5 font-semibold text-brand-dark">
        {tpeLine(preview.label, preview.amount, preview.expiresAt)}
      </p>
      {also ? <p className="text-[11px] text-brand-muted">{also}</p> : null}
    </div>
  );
}
