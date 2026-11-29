import type { Wahl } from "./typen.ts";

/**
 * The orders booked last, newest first, each once (null for internal time without an order), and
 * the activity booked last on each: the top of the order select and what it preselects.
 */
export const zuletztAuftraege = (
  zuletzt: readonly Wahl[],
  anzahl = 3,
): { projektId: string | null; taetigkeitId: string }[] => {
  const auftraege: { projektId: string | null; taetigkeitId: string }[] = [];
  for (const wahl of zuletzt) {
    if (auftraege.length >= anzahl) break;
    if (!auftraege.some((a) => a.projektId === wahl.projektId)) auftraege.push({ ...wahl });
  }
  return auftraege;
};
