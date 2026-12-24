import type { Kunde, Projekt, Taetigkeit } from "../projekte/typen.ts";
import { buchbar } from "./text.ts";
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

/**
 * The choice booked last, offered to start with one tap. Nothing when it can no longer be booked (the
 * order, its customer or the activity archived or gone): an older one would not be "booked last".
 */
export const angebotAus = (
  zuletzt: readonly Wahl[],
  projekte: readonly Projekt[],
  kunden: readonly Kunde[],
  taetigkeiten: readonly Taetigkeit[],
): Wahl | null => {
  const wahl = zuletzt[0];
  if (!wahl || !buchbar(projekte, taetigkeiten, wahl)) return null;
  const kundeId = projekte.find((p) => p.projektId === wahl.projektId)?.kundeId;
  const kunde = kunden.find((k) => k.kundeId === kundeId);
  return kunde && kunde.archiviertAm !== null ? null : wahl;
};
