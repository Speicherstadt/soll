import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import type { Kunde, Projekt, Taetigkeit } from "../projekte/typen.ts";
import { taetigkeitName } from "../projekte/werte.ts";
import type { Buchung, Wahl } from "./typen.ts";

/** The order of a booking by its name, or "ohne Auftrag" for internal time */
export const projektText = (projekte: readonly Projekt[], projektId: string | null): string =>
  projektId === null
    ? m.stoppuhr_ohne_auftrag()
    : (projekte.find((projekt) => projekt.projektId === projektId)?.name ?? "");

/** What a stop booked: the time and the order, or that the booking had no minute yet */
export const gestopptText = (name: string, beendet: Buchung | null): string =>
  beendet === null || beendet.ende === null
    ? m.stoppuhr_leiste_ohne_minute()
    : m.stoppuhr_leiste_gestoppt({
        dauer: dauerText((beendet.ende - beendet.beginn) / 60_000),
        name,
      });

/** The activity of a booking by its name */
export const taetigkeitText = (
  taetigkeiten: readonly Taetigkeit[],
  taetigkeitId: string,
): string => {
  const taetigkeit = taetigkeiten.find((t) => t.taetigkeitId === taetigkeitId);
  return taetigkeit ? taetigkeitName(taetigkeit) : "";
};

/** What a booking is on, as one line: order · activity */
export const wahlText = (
  projekte: readonly Projekt[],
  taetigkeiten: readonly Taetigkeit[],
  wahl: Wahl,
): string =>
  `${projektText(projekte, wahl.projektId)} · ${taetigkeitText(taetigkeiten, wahl.taetigkeitId)}`;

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

const FEHLER: Record<string, () => string> = {
  ueberschneidung: m.buchung_fehler_ueberschneidung,
  spanne: m.buchung_fehler_spanne,
  abgerechnet: m.buchung_fehler_abgerechnet,
  unterschrieben: m.buchung_fehler_unterschrieben,
  laeuft: m.buchung_fehler_laeuft,
  laeuft_nicht: m.buchung_fehler_laeuft_nicht,
  archiviert: m.fehler_archiviert,
  netz: m.fehler_netz,
};

/** The text of a refusal of a write to a booking */
export const buchungFehler = (fehler: string): string => (FEHLER[fehler] ?? m.fehler_speichern)();
