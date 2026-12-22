"use client";

import { useTradeQuery } from "@/lib/store/api/endpoints/tradeApi";
import TradeDetailsModal from "./TradeDetailsModal";

/**
 * V6 5.3 — tapping a traded player exception opens the trade it came from.
 * Read-only: answering a trade happens on the Pending Trades tab.
 */
export default function SourceTradeModal({
  leagueId,
  tradeId,
  myTeamId,
  onClose,
}: {
  leagueId: number;
  tradeId: number | null;
  myTeamId: number | null;
  onClose: () => void;
}) {
  const { data } = useTradeQuery(
    { leagueId, tradeId: tradeId ?? 0 },
    { skip: tradeId === null },
  );
  const trade = tradeId === null ? null : (data ?? null);

  return (
    <TradeDetailsModal
      trade={trade}
      evaluation={trade?.evaluation ?? null}
      leagueId={leagueId}
      myTeamId={myTeamId}
      busy={false}
      canRespond={false}
      canWithdraw={false}
      onClose={onClose}
      onAccept={() => {}}
      onDecline={() => {}}
      onWithdraw={() => {}}
    />
  );
}
