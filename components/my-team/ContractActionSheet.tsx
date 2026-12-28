"use client";

import { useState } from "react";
import type { MenuAction } from "@/lib/store/api/endpoints/contractActionsApi";
import { useModalShell } from "@/lib/useModalShell";
import type { ActionChoice } from "./contract-actions/ContractActionMenu";

/**
 * V8 item 12 — the phone's ••• menu: a sheet from the bottom with the
 * player's name and his actions, View player card first and Waive last.
 */
export default function ContractActionSheet({
  playerName,
  actions,
  onView,
  onPick,
  onClose,
}: {
  playerName: string | null;
  actions: MenuAction[];
  onView: () => void;
  onPick: (choice: ActionChoice) => void;
  onClose: () => void;
}) {
  const open = playerName !== null;
  useModalShell(open, onClose);
  const [waiveOpen, setWaiveOpen] = useState(false);
  if (!open) return null;

  const item =
    "block w-full px-1 py-3.5 text-left text-[15px] transition disabled:cursor-not-allowed";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end bg-brand-dark/50"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      data-testid="action-sheet"
    >
      <div
        role="menu"
        className="max-h-[80vh] w-full overflow-y-auto rounded-t-2xl bg-white px-5 pb-6 pt-2"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-brand-border" />
        <p className="border-b border-brand-border pb-2 text-base font-bold text-brand-dark">
          {playerName}
        </p>
        <ul className="divide-y divide-brand-border">
          <li>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                onView();
              }}
              className={`${item} text-brand-dark`}
            >
              View player card
            </button>
          </li>
          {actions.map((action) => {
            const greyed = action.state === "disabled";
            const red = action.key === "waive" || action.key === "renounce";
            const isWaive = action.key === "waive" && !greyed;
            return (
              <li key={action.key}>
                <button
                  type="button"
                  role="menuitem"
                  disabled={greyed}
                  title={action.reason ?? undefined}
                  data-testid={`sheet-${action.key}`}
                  onClick={() => {
                    if (isWaive) {
                      setWaiveOpen((v) => !v);
                      return;
                    }
                    onClose();
                    onPick({ action });
                  }}
                  className={`${item} ${greyed ? "text-brand-muted/60" : red ? "text-red-600" : "text-brand-dark"}`}
                >
                  {action.label}
                  {action.reason ? (
                    <span
                      className={`block text-[11px] ${greyed ? "text-brand-muted/70" : "text-amber-700"}`}
                    >
                      {action.reason}
                    </span>
                  ) : null}
                </button>
                {isWaive && waiveOpen ? (
                  <div className="space-y-1 pb-3 pl-4">
                    {[
                      { label: "Waive", stretch: false },
                      { label: "Waive and Stretch", stretch: true },
                    ].map((choice) => (
                      <button
                        key={choice.label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onClose();
                          onPick({ action, stretch: choice.stretch });
                        }}
                        className="block w-full py-1.5 text-left text-sm text-red-600"
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
