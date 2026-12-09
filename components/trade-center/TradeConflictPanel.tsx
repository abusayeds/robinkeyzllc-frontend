"use client";

import { useEffect, useState } from "react";
import {
  useDfaResolveConflictsMutation,
  useDfaTradeConflictsMutation,
  type ConflictPanel,
  type TradeAssetInput,
} from "@/lib/store/api/endpoints/dfaApi";
import { ErrorBanner, Modal, btn, errorText } from "@/components/free-agency/dynamic/shared";

/**
 * Dynamic FA §11: before a trade goes through, any live free agency offer it
 * would break is listed; the owner picks which to withdraw (no penalty) and
 * the trade goes ahead. Agreed deals it would make impossible to sign block
 * the trade outright.
 */
export default function TradeConflictPanel({
  leagueId,
  teamId,
  request,
  onClose,
  onResolved,
}: {
  leagueId: number;
  teamId: number;
  /** A trade on file (accepting) or the assets being proposed. */
  request: { tradeId?: number; assets?: TradeAssetInput[] } | null;
  onClose: () => void;
  /** Called after the offers are withdrawn: retry the trade action. */
  onResolved: () => void;
}) {
  const [load, { isLoading }] = useDfaTradeConflictsMutation();
  const [resolve, { isLoading: resolving }] = useDfaResolveConflictsMutation();
  const [panel, setPanel] = useState<ConflictPanel | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) {
      setPanel(null);
      return;
    }
    setError(null);
    load({ leagueId, teamId, assets: request.assets ?? [], tradeId: request.tradeId })
      .unwrap()
      .then((p) => {
        setPanel(p);
        setPicked(p.conflicts.map((c) => c.offerId));
      })
      .catch((e) => setError(errorText(e, "Couldn’t check your free agency offers.")));
  }, [request, leagueId, teamId, load]);

  const go = async () => {
    setError(null);
    try {
      if (picked.length) await resolve({ leagueId, teamId, offerIds: picked }).unwrap();
      onResolved();
    } catch (e) {
      setError(errorText(e, "Couldn’t withdraw those offers."));
    }
  };

  const allPicked = !!panel && panel.conflicts.every((c) => picked.includes(c.offerId));

  return (
    <Modal
      open={!!request}
      onClose={onClose}
      title="This trade conflicts with your free agency offers"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.ghost} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={isLoading || resolving || !panel || panel.blocking.length > 0 || !allPicked}
            onClick={() => void go()}
          >
            Withdraw selected (no penalty) and continue
          </button>
        </div>
      }
    >
      <ErrorBanner message={error} />
      {isLoading ? <p className="text-sm text-brand-muted">Checking…</p> : null}
      {panel ? (
        <div className="space-y-3 text-sm">
          {panel.blocking.length ? (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">
              <p className="font-semibold">This trade can’t go through:</p>
              <ul className="list-disc pl-5">
                {panel.blocking.map((b) => (
                  <li key={b.offerId}>
                    It would make your agreed deal with {b.player} impossible to sign ({b.reason}).
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {panel.conflicts.length ? (
            <>
              <p className="text-brand-muted">
                These live offers would no longer be legal after the trade. Withdraw them to continue; withdrawing here
                doesn’t count against you.
              </p>
              {panel.conflicts.map((c) => (
                <label key={c.offerId} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={picked.includes(c.offerId)}
                    onChange={(e) =>
                      setPicked((cur) => (e.target.checked ? [...cur, c.offerId] : cur.filter((x) => x !== c.offerId)))
                    }
                  />
                  <span>
                    <span className="font-medium text-brand-dark">{c.player}</span>
                    <span className="block text-xs text-brand-muted">{c.reason}</span>
                  </span>
                </label>
              ))}
            </>
          ) : panel.blocking.length === 0 ? (
            <p className="text-brand-muted">No conflicts any more. You can continue.</p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
