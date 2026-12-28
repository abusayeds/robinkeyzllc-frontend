"use client";

import type {
  PickDeal,
  TradeAsset,
  TradeTeamImpact,
} from "@/lib/store/api/endpoints/tradeApi";
import { cityOf } from "./PickTerms";

/**
 * V8 item 5 — the trade review: each pick a team receives, with its full
 * chain in plain words and a status (Protected, Swap right or Pending before
 * the draft; Rolled over, Swapped, Not used or Decided after the draft order
 * is set). A pick that may never convey gets a warning.
 */
const CHIP_TONE: Record<NonNullable<PickDeal["chip"]>, string> = {
  Protected: "bg-amber-100 text-amber-800",
  "Swap right": "bg-amber-100 text-amber-800",
  Pending: "bg-amber-100 text-amber-800",
  "Rolled over": "bg-sky-100 text-sky-700",
  Swapped: "bg-brand-cta/15 text-brand-cta-dark",
  "Not used": "bg-brand-soft text-brand-muted",
  Decided: "bg-brand-cta/15 text-brand-cta-dark",
};

/** A swap or a better/worse deal names itself; a plain pick keeps its label. */
export const pickAssetName = (asset: TradeAsset) =>
  asset.kind === "pickChoice" || asset.swapWithPickId
    ? (asset.deal?.title ?? asset.pick?.label ?? "Draft pick")
    : null;

export default function PickReview({
  assets,
  sides,
}: {
  assets: TradeAsset[];
  sides: TradeTeamImpact[];
}) {
  const blocks = sides
    .map((side) => ({
      side,
      deals: assets.filter(
        (asset) => asset.toTeamId === side.teamId && asset.deal?.chip,
      ),
    }))
    .filter((block) => block.deals.length > 0);
  if (blocks.length === 0) return null;

  return (
    <div className="space-y-4">
      {blocks.map(({ side, deals }) => {
        const warnings = deals
          .map((asset) => asset.deal?.warning)
          .filter((warning): warning is string => Boolean(warning));
        return (
          <div key={side.teamId}>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.08em] text-brand-muted">
              Trade review · {cityOf(side.team.name)} receives
            </p>
            <div className="space-y-2">
              {deals.map((asset) => {
                const deal = asset.deal!;
                return (
                  <div
                    key={asset.id}
                    className="rounded-lg border border-brand-border px-3 py-2.5"
                  >
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-brand-dark">
                      {deal.title}
                      {deal.chip ? (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${CHIP_TONE[deal.chip]}`}
                        >
                          {deal.chip}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-brand-muted">
                      {deal.text}
                    </p>
                    {deal.status ? (
                      <p className="mt-0.5 text-[11px] text-brand-muted">
                        {deal.status}
                      </p>
                    ) : null}
                  </div>
                );
              })}
              {warnings.map((warning) => (
                <p
                  key={warning}
                  className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800"
                >
                  {warning}
                </p>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
