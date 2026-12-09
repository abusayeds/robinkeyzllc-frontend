"use client";

import { useEffect, type ReactNode } from "react";
import { FiAlertTriangle, FiX } from "react-icons/fi";
import { money } from "@/lib/money";

export const seasonLabel = (startYear: number) =>
  `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

export const dateLabel = (value: string | Date | null | undefined) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

/** The frame every contract action opens in: title, body, Cancel and a main button. */
export function ActionDialog({
  title,
  subtitle,
  children,
  onClose,
  confirmLabel,
  onConfirm,
  busy,
  disabled,
  danger,
  error,
  extraButtons,
  testId,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  /** Left out for a dialog that only shows something. */
  confirmLabel?: string;
  onConfirm?: () => void;
  busy?: boolean;
  disabled?: boolean;
  danger?: boolean;
  error?: string | null;
  /** Shown before the main button, e.g. a second choice. */
  extraButtons?: ReactNode;
  testId?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-brand-dark/50 p-4"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
    >
      <div
        className="my-8 w-full max-w-lg rounded-xl bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-brand-border px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-brand-dark">{title}</h2>
            {subtitle ? (
              <p className="text-xs text-brand-muted">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-brand-muted transition hover:bg-brand-soft hover:text-brand-dark"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4 px-5 py-4">
          {children}
          {error ? (
            <p className="text-xs text-red-500" data-testid="action-error">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-brand-border px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-brand-border px-4 py-2 text-sm font-semibold text-brand-dark transition hover:bg-brand-soft"
          >
            {confirmLabel ? "Cancel" : "Close"}
          </button>
          {extraButtons}
          {confirmLabel && onConfirm ? (
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy || disabled}
              data-testid="action-confirm"
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-50 ${
                danger
                  ? "bg-red-500 hover:bg-red-600"
                  : "bg-brand-cta hover:bg-brand-cta-dark"
              }`}
            >
              {busy ? "Working…" : confirmLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
      <FiAlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

/** A small label / value list. */
export function Facts({
  rows,
}: {
  rows: { label: string; value: ReactNode; tone?: "good" | "bad" }[];
}) {
  return (
    <dl className="divide-y divide-brand-border rounded-lg border border-brand-border text-xs">
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between gap-3 px-3 py-1.5">
          <dt className="text-brand-muted">{row.label}</dt>
          <dd
            className={`text-right font-medium ${
              row.tone === "good"
                ? "text-brand-cta-dark"
                : row.tone === "bad"
                  ? "text-red-600"
                  : "text-brand-dark"
            }`}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Cap room, which can be negative: "−$69,315,500" like the rest of the app. */
export const roomMoney = (value: number) =>
  value < 0 ? `−${money(-value)}` : money(value);

/** Signed dollars: "+$1,000,000" / "−$1,000,000". */
export const signedMoney = (value: number) =>
  `${value >= 0 ? "+" : "−"}${money(Math.abs(value))}`;

/**
 * V6 3.13 — what a destructive action costs, laid out the same way for every
 * one of them: dead cap by season, the cap room it gains or loses, and the
 * rights given up. The owner reads it before anything is written.
 */
export function ActionImpact({
  deadCap,
  capRoom,
  rightsLost,
}: {
  deadCap?: { seasonStartYear: number; amount: number }[];
  capRoom?: {
    seasonStartYear: number;
    before: number | null;
    change: number;
  } | null;
  rightsLost?: string[];
}) {
  const deadTotal = (deadCap ?? []).reduce((sum, row) => sum + row.amount, 0);
  return (
    <div className="space-y-3" data-testid="action-impact">
      {deadCap ? (
        <div>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-muted">
            Dead cap
          </p>
          {deadCap.length === 0 || deadTotal === 0 ? (
            <p className="text-xs text-brand-muted">None.</p>
          ) : (
            <ul className="divide-y divide-brand-border rounded-lg border border-brand-border">
              {deadCap.map((row) => (
                <li
                  key={row.seasonStartYear}
                  className="flex justify-between px-3 py-1.5 text-xs"
                >
                  <span className="text-brand-dark">
                    {seasonLabel(row.seasonStartYear)}
                  </span>
                  <span className="text-red-600">{money(row.amount)}</span>
                </li>
              ))}
              <li className="flex justify-between bg-brand-soft/40 px-3 py-1.5 text-xs font-semibold">
                <span className="text-brand-dark">Total</span>
                <span className="text-brand-dark">{money(deadTotal)}</span>
              </li>
            </ul>
          )}
        </div>
      ) : null}
      {capRoom ? (
        <Facts
          rows={[
            {
              label: `Cap room ${seasonLabel(capRoom.seasonStartYear)}`,
              value:
                capRoom.before === null
                  ? signedMoney(capRoom.change)
                  : `${roomMoney(capRoom.before)} → ${roomMoney(capRoom.before + capRoom.change)}`,
              tone:
                capRoom.change > 0
                  ? "good"
                  : capRoom.change < 0
                    ? "bad"
                    : undefined,
            },
            {
              label: capRoom.change >= 0 ? "Cap room gained" : "Cap room lost",
              value: money(Math.abs(capRoom.change)),
            },
          ]}
        />
      ) : null}
      {rightsLost && rightsLost.length > 0 ? (
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-brand-muted">
            Rights given up
          </p>
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-brand-dark">
            {rightsLost.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Escape closes a dialog, as it does every contract action dialog. */
export function useEscape(onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, active]);
}
