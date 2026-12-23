"use client";

import { useCallback, useEffect, useState } from "react";
import type { DraftKind } from "@/lib/store/api/endpoints/draftApi";
import {
  useSetDraftPreferencesMutation,
  type DraftBoard,
} from "@/lib/store/api/endpoints/draftLiveApi";

/**
 * The viewer's own queue and Auto Pick switch for a draft.
 *
 * V7 item 24 — kept on the server, per team, because Avora picks from the
 * queue: as soon as the team's pick comes up when Auto Pick is on, or when
 * its timer runs out when it is off. The page keeps a local copy so a star
 * click shows at once, and sends the whole queue with each change.
 *
 * A viewer with no team in the league (a commissioner watching) has no
 * settings to save, so the queue stays on this page only.
 */
export function useDraftQueue(
  leagueId: number | undefined,
  kind: DraftKind,
  board: DraftBoard | undefined,
) {
  const saved = board?.myPreferences ?? null;
  const [queue, setQueue] = useState<number[]>([]);
  const [save, saveState] = useSetDraftPreferencesMutation();

  // Take the server's queue when the draft (or the viewer's team) changes.
  const draftId = board?.id;
  const savedKey = saved ? saved.queue.join(",") : null;
  useEffect(() => {
    if (saved) setQueue(saved.queue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, savedKey]);

  const write = useCallback(
    (next: number[]) => {
      setQueue(next);
      if (!leagueId || !saved) return;
      void save({ leagueId, kind, queue: next });
    },
    [leagueId, kind, saved, save],
  );

  const toggle = useCallback(
    (playerId: number) =>
      write(
        queue.includes(playerId)
          ? queue.filter((id) => id !== playerId)
          : [...queue, playerId],
      ),
    [queue, write],
  );

  const remove = useCallback(
    (playerId: number) => write(queue.filter((id) => id !== playerId)),
    [queue, write],
  );

  const setAutoPick = useCallback(
    (autoPick: boolean) => {
      if (!leagueId || !saved) return;
      void save({ leagueId, kind, autoPick });
    },
    [leagueId, kind, saved, save],
  );

  return {
    queue,
    toggle,
    remove,
    /** Null for a viewer with no team: there is no switch to show. */
    autoPick: saved ? saved.autoPick : null,
    setAutoPick,
    savingPreferences: saveState.isLoading,
  };
}
