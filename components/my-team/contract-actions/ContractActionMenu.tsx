"use client";

import { useEffect, useRef, useState } from "react";
import { FiChevronRight, FiMoreHorizontal } from "react-icons/fi";
import type { MenuAction } from "@/lib/store/api/endpoints/contractActionsApi";

/** What the owner picked: the action, plus Waive's stretch choice. */
export type ActionChoice = { action: MenuAction; stretch?: boolean };

/**
 * V6 3.1 — the "⋯" menu on a contract row. Greyed items say why on hover
 * (and in a line under the label, for touch screens). A player with nothing
 * to do gets no button at all.
 */
export default function ContractActionMenu({
  playerName,
  actions,
  onPick,
  onView,
}: {
  playerName: string;
  actions: MenuAction[];
  onPick: (choice: ActionChoice) => void;
  /** V8 item 12 — "View player card", first in the menu. */
  onView?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [waiveOpen, setWaiveOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The table scrolls sideways, which would clip a menu positioned inside
  // it, so the menu is fixed to the viewport next to its button instead.
  const [place, setPlace] = useState<{ top?: number; bottom?: number; right: number }>({ right: 0 });

  const toggle = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const right = window.innerWidth - rect.right;
      setPlace(
        window.innerHeight - rect.bottom < 320 && rect.top > 320
          ? { bottom: window.innerHeight - rect.top + 4, right }
          : { top: rect.bottom + 4, right },
      );
    }
    setOpen((v) => !v);
    setWaiveOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const close = (e: Event) => {
      if (e.target instanceof Node && ref.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  if (actions.length === 0 && !onView) return null;

  const pick = (choice: ActionChoice) => {
    setOpen(false);
    setWaiveOpen(false);
    onPick(choice);
  };

  return (
    <div className="relative inline-block text-left" ref={ref}>
      <button
        type="button"
        ref={buttonRef}
        onClick={toggle}
        aria-label={`Actions for ${playerName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="action-menu-button"
        className="rounded-lg border border-brand-border p-1.5 text-brand-muted transition hover:bg-brand-soft hover:text-brand-dark"
      >
        <FiMoreHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <div
          role="menu"
          data-testid="action-menu"
          style={place}
          className="fixed z-40 max-h-[70vh] w-64 overflow-y-auto rounded-lg border border-brand-border bg-white py-1 text-left shadow-xl"
        >
          {onView ? (
            <button
              type="button"
              role="menuitem"
              data-testid="action-view-card"
              onClick={() => {
                setOpen(false);
                onView();
              }}
              className="block w-full px-3 py-2 text-left text-sm font-medium text-brand-dark hover:bg-brand-soft"
            >
              View player card
            </button>
          ) : null}
          {actions.map((action) => {
            const greyed = action.state === "disabled";
            const isWaive = action.key === "waive" && !greyed;
            return (
              <div key={action.key} className="relative">
                <button
                  type="button"
                  role="menuitem"
                  disabled={greyed}
                  title={action.reason ?? undefined}
                  data-testid={`action-${action.key}`}
                  data-state={action.state}
                  onClick={() =>
                    isWaive ? setWaiveOpen((v) => !v) : pick({ action })
                  }
                  className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-sm ${
                    greyed
                      ? "cursor-not-allowed text-brand-muted/60"
                      : action.key === "waive" || action.key === "renounce"
                        ? "text-red-600 hover:bg-red-50"
                        : "text-brand-dark hover:bg-brand-soft"
                  }`}
                >
                  <span>
                    <span className="block font-medium">{action.label}</span>
                    {action.reason ? (
                      <span
                        className={`block text-[11px] leading-snug ${
                          greyed ? "text-brand-muted/70" : "text-amber-700"
                        }`}
                      >
                        {action.reason}
                      </span>
                    ) : null}
                  </span>
                  {isWaive ? (
                    <FiChevronRight
                      className={`mt-0.5 h-4 w-4 shrink-0 transition ${waiveOpen ? "rotate-90" : ""}`}
                    />
                  ) : null}
                </button>
                {isWaive && waiveOpen ? (
                  <div className="border-y border-brand-border bg-brand-soft/40 py-1">
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="action-waive-straight"
                      onClick={() => pick({ action, stretch: false })}
                      className="block w-full px-6 py-1.5 text-left text-sm text-red-600 hover:bg-red-50"
                    >
                      Waive
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="action-waive-stretch"
                      onClick={() => pick({ action, stretch: true })}
                      className="block w-full px-6 py-1.5 text-left text-sm text-red-600 hover:bg-red-50"
                    >
                      Waive and Stretch
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
