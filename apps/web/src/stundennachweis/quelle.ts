import type { stundennachweisRouten } from "../../../server/src/routes/stundennachweise.ts";
import { abfrage, aenderung, daten } from "../abfragen/abfrage.ts";
import { alle, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { anfrage, route } from "../api.ts";
import type { NachweisWahl, Unterzeichnet } from "./typen.ts";

const UNTERSCHREIBEN = route<typeof stundennachweisRouten, "/", "$post">(PFAD.nachweise);

/** Signing locks bookings: the stopwatch's days and the reports load again, the preview empties */
const UNTERSCHREIBEN_AENDERT = [
  alle(PFAD.nachweise),
  alle(PFAD.nachweisVorschau),
  alle(PFAD.stoppuhr),
  alle(PFAD.auswertung),
];

/**
 * The reports (a query) and the preview of the one chosen (a query per choice; none while no order
 * is chosen). Read under `<Loading>`.
 */
export const nachweisQuelle = (wahl: () => NachweisWahl | null) => {
  const liste = abfrage(ressourcen.nachweise);
  const vorschau = abfrage(() => {
    const gewaehlt = wahl();
    return gewaehlt ? ressourcen.nachweisVorschau(gewaehlt) : null;
  });
  return {
    nachweise: () => daten(liste.data)?.nachweise ?? [],
    vorschau: () => (wahl() ? (daten(vorschau.data) ?? null) : null),
    fehler: () => !liste.data.ok || (wahl() !== null && !vorschau.data.ok),
  };
};

export type NachweisQuelle = ReturnType<typeof nachweisQuelle>;

/** Signing a report: the preview's `stand` with what the customer gave; resolves with the answer */
export const nachweisUnterschreiben = () => {
  const senden = aenderung(
    (body: NachweisWahl & Unterzeichnet & { stand: string }) => anfrage(UNTERSCHREIBEN, { body }),
    () => UNTERSCHREIBEN_AENDERT,
    { immer: true },
  );
  return { arbeitet: () => senden.isPending, unterschreiben: senden.mutate };
};

/** Where the PDF of a report is downloaded */
export const pdfPfad = (nachweisId: string) => `${PFAD.nachweise}/${nachweisId}/pdf`;
