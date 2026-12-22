import { FiLock } from "react-icons/fi";

/**
 * V6 5.5 — a frozen first-round pick: the "Frozen" tag with its reason
 * (2nd apron or Repeat Taxpayer), what it takes to unfreeze it, and the
 * "Move to end of round" note when Avora has set it. Shown wherever picks
 * are listed.
 */
export default function FrozenTag({
  label,
  unfreezeText,
  moveToEnd = false,
  showText = true,
}: {
  label: string;
  unfreezeText?: string | null;
  moveToEnd?: boolean;
  /** Off where the row is too narrow: the text stays in the tooltip. */
  showText?: boolean;
}) {
  return (
    <span className="inline-flex flex-col items-start gap-0.5 not-italic">
      <span className="inline-flex flex-wrap items-center gap-1">
        <span
          title={unfreezeText ?? undefined}
          className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold text-sky-700"
          data-testid="frozen-tag"
        >
          <FiLock className="h-3 w-3" />
          {label}
        </span>
        {moveToEnd ? (
          <span className="inline-flex rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-600">
            Move to end of round
          </span>
        ) : null}
      </span>
      {showText && unfreezeText ? (
        <span className="text-[11px] text-brand-muted">{unfreezeText}</span>
      ) : null}
    </span>
  );
}
