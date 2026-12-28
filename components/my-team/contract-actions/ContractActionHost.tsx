"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RosterPlayer } from "@/lib/store/api/endpoints/rosterApi";
import ExtensionModal from "../ExtensionModal";
import DynamicExtensionModal from "@/components/free-agency/dynamic/DynamicExtensionModal";
import { useDfaStatusQuery } from "@/lib/store/api/endpoints/dfaApi";
import { useListOnTradeBlockMutation } from "@/lib/store/api/endpoints/tradeApi";
import { getApiErrorMessage } from "@/lib/store/api";
import WaiveModal from "../WaiveModal";
import DpeRequestModal from "../DpeRequestModal";
import type { ActionChoice } from "./ContractActionMenu";
import {
  ConvertModal,
  EndTenDayModal,
  OfferSheetMatchModal,
  QualifyingOfferModal,
  RenounceModal,
  SignDraftPickModal,
  TeamOptionModal,
  type CapRoomBySeason,
} from "./ActionModals";

/**
 * V6 Part 3 — opens what the owner picked from a row's menu: a dialog, or a
 * page (Trade Center, Free Agency) with the player already chosen.
 */
export default function ContractActionHost({
  leagueId,
  teamId,
  player,
  choice,
  seasonStartYear,
  capRoomFor,
  roster,
  onClose,
  onDone,
}: {
  leagueId: number;
  teamId: number;
  player: RosterPlayer;
  choice: ActionChoice;
  seasonStartYear: number;
  capRoomFor: CapRoomBySeason;
  roster: { standard: number; minRosterSize: number };
  onClose: () => void;
  /** `ok` false: an extension declined on the spot. */
  onDone: (message: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  // Dynamic Free Agency: extensions go to the player agent.
  const { data: dfaStatus } = useDfaStatusQuery(leagueId);
  const { action } = choice;
  const detail = action.detail ?? {};
  const [listOnBlock] = useListOnTradeBlockMutation();

  // The two that leave the page.
  useEffect(() => {
    if (action.key === "trade") {
      router.push(`/my-team/trade-center?offer=${player.id}`);
      onClose();
    } else if (action.key === "resign") {
      router.push(`/league/free-agency?player=${player.id}`);
      onClose();
    } else if (action.key === "tradeBlock") {
      // V6 (client notes page 40) — listed straight from the menu.
      listOnBlock({ leagueId, leaguePlayerId: player.id })
        .unwrap()
        .then(() => onDone(`${player.name} is on the trade block.`))
        .catch((error) => onDone(getApiErrorMessage(error)))
        .finally(onClose);
    }
  }, [
    action.key,
    player.id,
    player.name,
    leagueId,
    router,
    onClose,
    onDone,
    listOnBlock,
  ]);

  const base = {
    leagueId,
    teamId,
    leaguePlayerId: player.id,
    playerName: player.name,
    onClose,
    onDone,
  };

  switch (action.key) {
    case "waive": {
      const thisSeason = player.contract?.seasons.find(
        (s) => s.seasonStartYear === seasonStartYear,
      );
      const after = roster.standard - (player.slotType === "twoWay" ? 0 : 1);
      return (
        <WaiveModal
          {...base}
          initialStretch={choice.stretch === true}
          rosterWarning={
            player.slotType !== "twoWay" && after < roster.minRosterSize
              ? `Waiving him leaves ${after} standard players, below the league minimum of ${roster.minRosterSize}. Sign a replacement soon.`
              : null
          }
          capRoom={{
            seasonStartYear,
            before: capRoomFor(seasonStartYear),
            capHit: thisSeason?.capHit ?? 0,
          }}
        />
      );
    }
    case "endTenDay":
      return (
        <EndTenDayModal
          {...base}
          contractId={Number(detail.contractId)}
          endsAt={typeof detail.endsAt === "string" ? detail.endsAt : null}
        />
      );
    case "extension":
      if (!dfaStatus) return null;
      return dfaStatus.style === "dynamic" ? (
        <DynamicExtensionModal {...base} />
      ) : (
        <ExtensionModal {...base} />
      );
    case "teamOption":
      return <TeamOptionModal {...base} detail={detail} capRoomFor={capRoomFor} />;
    case "qualifyingOffer":
      return <QualifyingOfferModal {...base} detail={detail} />;
    case "convert":
      return <ConvertModal {...base} />;
    case "dpe":
      return (
        <DpeRequestModal
          leagueId={leagueId}
          teamId={teamId}
          player={{
            leaguePlayerId: player.id,
            name: player.name,
            injury: player.injury
              ? { status: player.injury.status, description: null }
              : null,
          }}
          onClose={onClose}
        />
      );
    case "renounce":
      return (
        <RenounceModal
          {...base}
          holdAmount={
            typeof detail.holdAmount === "number" ? detail.holdAmount : null
          }
          seasonStartYear={seasonStartYear}
          capRoomFor={capRoomFor}
          isDraftPick={detail.draftPick === true}
        />
      );
    case "offerSheet":
      return (
        <OfferSheetMatchModal {...base} offerId={Number(detail.offerId)} />
      );
    case "signDraftPick":
      return <SignDraftPickModal {...base} />;
    default:
      return null;
  }
}
