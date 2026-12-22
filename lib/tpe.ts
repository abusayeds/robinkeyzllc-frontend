import { shortMoney } from "@/lib/money";

/**
 * V6 5.3 — a traded player exception as the NBA labels it:
 * "Jae Crowder TPE · $10.2M · expires Jan 15".
 */
export const tpeExpires = (expiresAt: string) =>
  new Date(expiresAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export const tpeLine = (label: string, amount: number, expiresAt: string) =>
  `${label} · ${shortMoney(amount)} · expires ${tpeExpires(expiresAt)}`;

/** The other players it came from, for its details. */
export const tpeAlsoFrom = (alsoFrom: string[] | undefined) =>
  alsoFrom && alsoFrom.length > 0 ? `Also from ${alsoFrom.join(", ")}` : null;
