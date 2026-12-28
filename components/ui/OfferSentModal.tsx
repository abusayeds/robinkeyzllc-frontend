"use client";

import { FiCheck, FiInfo, FiX } from "react-icons/fi";
import { useModalShell } from "@/lib/useModalShell";

/**
 * V8 item 11: what happened to an offer just sent — a free agent offer or an
 * extension — as a small popup in the middle of a dimmed page, e.g. "Offer
 * sent to Boo Buie's agent." Closes with the X, a click outside, or Esc.
 * `ok` false (declined on the spot) shows an info mark instead of the check.
 */
export default function OfferSentModal({
  message,
  ok = true,
  onClose,
}: {
  message: string | null;
  ok?: boolean;
  onClose: () => void;
}) {
  useModalShell(message !== null, onClose);
  if (message === null) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-dark/50 p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md rounded-2xl bg-white px-8 pb-7 pt-8 text-center shadow-card"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1 text-brand-muted transition hover:bg-brand-soft hover:text-brand-dark"
        >
          <FiX className="h-5 w-5" />
        </button>
        <span
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
            ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"
          }`}
        >
          {ok ? (
            <FiCheck className="h-6 w-6" />
          ) : (
            <FiInfo className="h-6 w-6" />
          )}
        </span>
        <p className="mt-4 text-base font-semibold text-brand-dark">
          {message}
        </p>
      </div>
    </div>
  );
}
