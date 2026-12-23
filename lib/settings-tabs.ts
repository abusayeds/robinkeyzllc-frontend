import { LEAGUE_CONTENT_TYPES } from "@/lib/store/api";

// The Settings screen's tabs. The sidebar renders them as a dropdown and each
// one is its own route, so this list is what both sides agree on.
// V7 item 9 — Help & Support is gone; Submit a Ticket covers it.
export const SETTINGS_TAB_IDS = [
  "profile",
  ...LEAGUE_CONTENT_TYPES.filter(
    (t): t is Exclude<(typeof LEAGUE_CONTENT_TYPES)[number], "help"> =>
      t !== "help",
  ),
] as const;

export type SettingsTab = (typeof SETTINGS_TAB_IDS)[number];
