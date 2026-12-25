import { mitRuheBefunden, type Tagesstand, tagesstand } from "@soll/arbeitszeit";
import type { TagAnsicht } from "./typen.ts";

/**
 * A day counted on to `jetzt` with the server's own function (`tagQuelle`). The server judged the
 * rests it knew with the weeks after them; from the first stamp still waiting on this device on, it
 * did not know them, so those are judged here.
 */
export const standVon = (tag: TagAnsicht, jetzt: number): Tagesstand => {
  const zeiten = tag.umfeld.map((stempel) => stempel.zeitpunkt);
  const wartend = tag.umfeld.filter((stempel) => "wartend" in stempel);
  const neu = tagesstand(tag.umfeld, Math.max(jetzt, tag.jetzt, ...zeiten), tag.tag, {
    pausenabzug: tag.pausenabzug === true,
    ...(tag.branche ? { branche: tag.branche } : {}),
  });
  if (!neu.ok) return tag.stand;
  const ersterWartender = wartend.map((stempel) => stempel.zeitpunkt).sort((a, b) => a - b)[0];
  return mitRuheBefunden(neu.wert, tag.stand.befunde, ersterWartender);
};
