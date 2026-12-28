import type { habenRouten } from "../../../server/src/routes/haben.ts";
import { abfrage, aenderung, daten } from "../abfragen/abfrage.ts";
import { alle, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { anfrage, api, route } from "../api.ts";
import type { UebergabeWahl } from "./typen.ts";

/** At most this many bookings per transfer (the server's limit: Haben takes 120 calls a minute) */
export const HOECHSTENS = 100;

/** The access (a query) */
export const habenQuelle = () => {
  const zugang = abfrage(ressourcen.habenZugang);
  return {
    zugang: () => daten(zugang.data)?.zugang ?? null,
    zugangFehler: () => !zugang.data.ok,
  };
};

/** The contacts in Haben; each load asks Haben, so only asked while the access is shown kept */
export const kontakteQuelle = () => {
  const kontakte = abfrage(ressourcen.habenKontakte);
  return {
    kontakte: () => daten(kontakte.data)?.kontakte ?? [],
    /** why the contacts could not be read: Soll's code for Haben's failure, or "" */
    fehler: () => (kontakte.data.ok ? "" : kontakte.data.fehler),
  };
};

/** The bookings of the chosen order and span with their state towards Haben */
export const uebergabeQuelle = (wahl: () => UebergabeWahl | null) => {
  const liste = abfrage(() => {
    const gewaehlt = wahl();
    return gewaehlt ? ressourcen.habenBuchungen(gewaehlt) : null;
  });
  return {
    liste: () => (wahl() ? (daten(liste.data) ?? null) : null),
    fehler: () => wahl() !== null && !liste.data.ok,
  };
};

const ZUGANG_AENDERT = [alle(PFAD.habenZugang), alle(PFAD.habenKontakte)];

export const zugangSpeichern = () =>
  aenderung(
    (body: { adresse: string; token?: string }) =>
      anfrage(route<typeof habenRouten, "/zugang", "$put">(PFAD.habenZugang), {
        method: "PUT",
        body,
      }),
    () => ZUGANG_AENDERT,
  );

export const zugangEntfernen = () =>
  aenderung(
    () => api(PFAD.habenZugang, { method: "DELETE" }),
    () => ZUGANG_AENDERT,
  );

/** The customers load again after a sync, and with it the access that tells how it went */
const ABGLEICH_AENDERT = [
  alle(PFAD.habenZugang),
  alle(PFAD.habenKontakte),
  alle(PFAD.kunden),
  alle(PFAD.habenBuchungen),
];

/** The owner's switch "Kunden abgleichen"; switched on, the server syncs at once */
export const abgleichSchalten = () =>
  aenderung(
    (aktiv: boolean) =>
      anfrage(route<typeof habenRouten, "/abgleich", "$put">(PFAD.habenAbgleich), {
        method: "PUT",
        body: { aktiv },
      }),
    () => ABGLEICH_AENDERT,
    { immer: true },
  );

/** "Jetzt abgleichen" */
export const abgleichen = () =>
  aenderung(
    () =>
      anfrage(route<typeof habenRouten, "/abgleich", "$post">(PFAD.habenAbgleich), {
        method: "POST",
      }),
    () => ABGLEICH_AENDERT,
    { immer: true },
  );

/** Links a contact with a customer, or takes it over as a new one; the customers load again */
export const kontaktVerbinden = () =>
  aenderung(
    ({ kontaktId, kundeId }: { kontaktId: string; kundeId: string }) =>
      api(`${PFAD.habenKontakte}/${kontaktId}`, { body: kundeId ? { kundeId } : {} }),
    () => [alle(PFAD.habenKontakte), alle(PFAD.kunden), alle(PFAD.habenBuchungen)],
  );

/**
 * Hands bookings over: they are billed then, so the lists, the orders' budgets and the stopwatch's
 * days load again, also after a refusal (some may have been billed and wait for Haben)
 */
export const uebergeben = () =>
  aenderung(
    (buchungIds: string[]) =>
      anfrage(route<typeof habenRouten, "/uebergabe", "$post">(PFAD.habenUebergabe), {
        body: { buchungIds },
      }),
    () => [
      alle(PFAD.habenBuchungen),
      alle(PFAD.projekte),
      alle(PFAD.stoppuhr),
      alle(PFAD.auswertung),
    ],
    { immer: true },
  );
