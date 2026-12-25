import type { Kunde, Projekt, Taetigkeit } from "../projekte/typen.ts";
import type { Wahl } from "./typen.ts";

/** Whether an order takes new bookings: neither it nor its customer is archived, as on the server */
export const auftragOffen = (projekt: Projekt, kunden: readonly Kunde[]): boolean =>
  projekt.archiviertAm === null &&
  (kunden.find((k) => k.kundeId === projekt.kundeId)?.archiviertAm ?? null) === null;

/** Whether a choice can still be booked: its order (with its customer) and activity are open */
export const buchbar = (
  projekte: readonly Projekt[],
  kunden: readonly Kunde[],
  taetigkeiten: readonly Taetigkeit[],
  wahl: Wahl,
): boolean => {
  const projektOk =
    wahl.projektId === null ||
    projekte.some((p) => p.projektId === wahl.projektId && auftragOffen(p, kunden));
  return (
    projektOk &&
    taetigkeiten.some((t) => t.taetigkeitId === wahl.taetigkeitId && t.archiviertAm === null)
  );
};
