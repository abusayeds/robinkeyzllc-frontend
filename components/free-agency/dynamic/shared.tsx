"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  FiAlertTriangle,
  FiChevronDown,
  FiChevronRight,
  FiX,
} from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api";
import {
  STATUS_LABEL,
  type DfaOfferStatus,
  type PreviousOffer,
  type Shape,
} from "@/lib/store/api/endpoints/dfaApi";
import { money as fullMoney } from "@/lib/money";

export { money, shortMoney } from "@/lib/money";

export const errorText = (e: unknown, fallback: string) =>
  getApiErrorMessage(e, fallback);
export const errorStatus = (e: unknown) => (e as { status?: number })?.status;

export const seasonLabel = (y: number) =>
  `${y}-${String((y + 1) % 100).padStart(2, "0")}`;

export const dateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/New_York",
      }) + " ET"
    : "—";

export const dateOnly = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "America/New_York",
      })
    : "—";

/**
 * V8 item 1: a calendar event's date, with its time and "ET" when the event
 * has a time ("Dec 24, 2026, 12:00 PM ET"); an event at 12:00 AM ET shows the
 * date only.
 */
export const eventDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const at = new Date(iso);
  const time = at.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
  return time === "12:00 AM" ? dateOnly(iso) : `${dateOnly(iso)}, ${time} ET`;
};

/**
 * §20 "Average per year math", the same as the server's fillByShape:
 * Year 1 = average ÷ (1 ± change × (years − 1) ÷ 2); the yearly step rounded
 * down to whole dollars; leftover dollars on Year 1 (Rising) or the last
 * year (Declining), so the total is exactly average × years.
 */
export function fillByShape(
  average: number,
  years: number,
  shape: Exclude<Shape, "custom">,
  changePct: number,
) {
  if (years < 1) return [];
  const avg = Math.round(average);
  const total = avg * years;
  if (shape === "flat" || changePct === 0 || years === 1)
    return Array.from({ length: years }, () => avg);
  const c = changePct / 100;
  const sign = shape === "rising" ? 1 : -1;
  const steps = (years * (years - 1)) / 2;
  const rawYear1 = avg / (1 + (sign * c * (years - 1)) / 2);
  let step = Math.floor(c * rawYear1);
  for (;;) {
    const result = layOut(total, years, sign, step, steps);
    if (step <= c * result[0] || step === 0) return result;
    step -= 1;
  }
}

function layOut(
  total: number,
  years: number,
  sign: 1 | -1,
  step: number,
  steps: number,
) {
  if (sign === 1) {
    const base = Math.floor((total - step * steps) / years);
    const leftover = total - step * steps - base * years;
    return Array.from(
      { length: years },
      (_, i) => base + step * i + (i === 0 ? leftover : 0),
    );
  }
  const base = Math.floor((total + step * steps) / years);
  const leftover = total + step * steps - base * years;
  return Array.from(
    { length: years },
    (_, i) => base - step * i + (i === years - 1 ? leftover : 0),
  );
}

/** Salaries from a fixed Year 1 ("Use maximum"), like the server's fromYear1. */
export function fromYear1(
  year1: number,
  years: number,
  shape: Shape,
  pct: number,
) {
  const y1 = Math.round(year1);
  const step =
    shape === "flat" || shape === "custom" ? 0 : Math.floor((y1 * pct) / 100);
  const sign = shape === "declining" ? -1 : 1;
  return Array.from({ length: years }, (_, i) => y1 + sign * step * i);
}

export const totalOf = (s: number[]) => s.reduce((a, b) => a + b, 0);
export const averageOf = (s: number[]) =>
  s.length ? totalOf(s) / s.length : 0;

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  wide,
  children,
  footer,
}: {
  open: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-dark/50 p-4"
      onMouseDown={onClose}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col rounded-xl bg-white shadow-xl ${wide ? "max-w-5xl" : "max-w-lg"}`}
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
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="border-t border-brand-border px-5 py-3">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">
      <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function Notice({
  tone = "amber",
  children,
}: {
  tone?: "amber" | "green" | "blue" | "red";
  children: ReactNode;
}) {
  const cls = {
    amber: "bg-amber-50 text-amber-800",
    green: "bg-emerald-50 text-emerald-800",
    blue: "bg-sky-50 text-sky-800",
    red: "bg-red-50 text-red-700",
  }[tone];
  return (
    <div className={`rounded-lg px-4 py-2.5 text-sm ${cls}`}>{children}</div>
  );
}

export function StatusPill({ status }: { status: DfaOfferStatus }) {
  const tone =
    status === "agreed" ||
    status === "signed" ||
    status === "matched" ||
    status === "signedAndTraded"
      ? "bg-emerald-100 text-emerald-800"
      : status === "countered" ||
          status === "matchWindow" ||
          status === "awaitingApproval" ||
          status === "final"
        ? "bg-amber-100 text-amber-800"
        : status === "sent"
          ? "bg-sky-100 text-sky-800"
          : "bg-gray-100 text-gray-600";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export const btn = {
  primary:
    "rounded-lg bg-brand-cta px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:cursor-not-allowed disabled:opacity-50",
  ghost:
    "rounded-lg border border-brand-border bg-white px-3.5 py-2 text-sm font-medium text-brand-dark transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50",
  small:
    "rounded-md border border-brand-border bg-white px-2.5 py-1 text-xs font-medium text-brand-dark transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50",
  danger:
    "rounded-lg bg-red-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50",
};

// V6: fields carry the normal text colour. Inside a label they used to
// inherit its muted grey and looked disabled.
export const input =
  "w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand-cta disabled:bg-brand-soft disabled:text-brand-muted";

/** A field label: readable, not greyed out. */
export const fieldLabel = "block text-xs font-medium text-brand-dark";

/** "$7,950,000" for whole dollars; "" for nothing typed. */
export const dollars = (n: number | null | undefined) =>
  n === null || n === undefined || Number.isNaN(n)
    ? ""
    : `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * V6 (page 16, screen fix 1): a salary field. Opens the number keypad and
 * shows "$7,950,000" as the owner types. While it has focus it keeps what he
 * typed (even an empty field), so the screen refilling the years can't
 * overwrite it mid-typing: that is what reset Average per year to a single
 * digit on phones. The value is sent up on every keystroke; an empty field
 * sends nothing.
 */
export function MoneyInput({
  value,
  onChange,
  className = "",
  placeholder,
  ariaLabel,
  disabled,
}: {
  value: number | null;
  onChange: (value: number) => void;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(dollars(value));
  // Follow the value from outside only while he isn't typing in it.
  useEffect(() => {
    if (!focused) setText(dollars(value));
  }, [value, focused]);
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      placeholder={placeholder}
      disabled={disabled}
      className={`${input} ${className}`}
      value={text}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setText(dollars(value));
      }}
      onChange={(e) => {
        const digits = e.target.value
          .replace(/[^\d]/g, "")
          .replace(/^0+(?=\d)/, "");
        setText(digits ? dollars(Number(digits)) : "");
        if (digits) onChange(Number(digits));
      }}
    />
  );
}

/**
 * V6 (page 16, screen fix 3): the team's earlier offers to this player in
 * this free agency (or season, for extensions), newest first. Closed by
 * default.
 */
export function PreviousOffersPanel({
  offers,
}: {
  offers: PreviousOffer[] | undefined;
}) {
  const [open, setOpen] = useState(false);
  if (!offers || offers.length === 0) return null;
  return (
    <div className="rounded-xl border border-brand-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-semibold text-brand-dark"
        aria-expanded={open}
      >
        <span>Previous offers ({offers.length})</span>
        {open ? (
          <FiChevronDown className="h-4 w-4" />
        ) : (
          <FiChevronRight className="h-4 w-4" />
        )}
      </button>
      {open ? (
        <ul className="divide-y divide-brand-border border-t border-brand-border text-xs">
          {offers.map((o, i) => (
            <li key={`${o.at}-${i}`} className="space-y-0.5 px-4 py-2">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-brand-muted">{dateTime(o.at)}</span>
                <span className="font-semibold text-brand-dark">
                  {o.years} yr{o.years === 1 ? "" : "s"} ·{" "}
                  {fullMoney(o.average)} / yr
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-brand-muted">
                  {o.playerOption
                    ? "Player option"
                    : o.teamOption
                      ? "Team option"
                      : "No option"}
                  {o.final ? " · sealed final" : ""}
                </span>
                <span className="text-brand-dark">{o.reply}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function salaryLine(
  salaries: number[],
  playerOption?: boolean,
  teamOption?: boolean,
) {
  const years = salaries.length;
  const total = totalOf(salaries);
  const opt = playerOption
    ? " · player option"
    : teamOption
      ? " · team option"
      : "";
  return `${years} yr${years === 1 ? "" : "s"} · $${(total / 1_000_000).toFixed(1)}M total${opt}`;
}
