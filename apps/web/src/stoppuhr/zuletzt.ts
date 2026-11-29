import type { Wahl } from "./typen.ts";

/** One order of the recent quick-start list with the activities booked on it, newest first */
export type ZuletztGruppe = { projektId: string | null; taetigkeitIds: string[] };

/**
 * Groups recent choices by order, keeping the order of first appearance (newest first), so each
 * order shows once with its activities beside it. Capped so the list keeps a predictable height.
 */
export const zuletztGruppen = (
  zuletzt: readonly Wahl[],
  maxProjekte = 3,
  maxTaetigkeiten = 3,
): ZuletztGruppe[] => {
  const gruppen: ZuletztGruppe[] = [];
  for (const wahl of zuletzt) {
    const gruppe = gruppen.find((g) => g.projektId === wahl.projektId);
    if (gruppe) {
      if (
        gruppe.taetigkeitIds.length < maxTaetigkeiten &&
        !gruppe.taetigkeitIds.includes(wahl.taetigkeitId)
      )
        gruppe.taetigkeitIds.push(wahl.taetigkeitId);
    } else if (gruppen.length < maxProjekte) {
      gruppen.push({ projektId: wahl.projektId, taetigkeitIds: [wahl.taetigkeitId] });
    }
  }
  return gruppen;
};
