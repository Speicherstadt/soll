import type { Monat } from "@soll/arbeitszeit";
import { createSignal } from "solid-js";
import type { monatRouten } from "../../../server/src/routes/monat.ts";
import { abfrage, aenderung } from "../abfragen/abfrage.ts";
import { alle, type Daten, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { type Antwort, anfrage, route } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { MAIL } from "./stand.tsx";
import { FEHLER } from "./text.ts";
import { vormonat } from "./zeilen.ts";

const BESTAETIGEN = route<typeof monatRouten, "/bestaetigen", "$post">(`${PFAD.monat}/bestaetigen`);
export const ABSCHLIESSEN = route<typeof monatRouten, "/abschliessen", "$post">(
  `${PFAD.monat}/abschliessen`,
);

/** A step on the month: confirming it or closing it */
type Schritt =
  | { art: "bestaetigen"; body: { monat: string } }
  | { art: "abschliessen"; body: { monat: string; nutzerId: string } };

/** What a step answers: the month as it is now, after closing with what became of the mail */
export type Gemeldet = Daten<typeof BESTAETIGEN> | Daten<typeof ABSCHLIESSEN>;

/** What a step changes: the month, the days it closes or counters, and the overtime (S-402) */
export const MONAT_AENDERT = [alle(PFAD.monat), alle(PFAD.tag), alle(PFAD.konten)];

/** Which person and month the page shows, kept in its address so a day's link leads back to it */
export type Ort = {
  monat: () => Monat | undefined;
  nutzerId: () => string | undefined;
  setze: (teil: { monat?: Monat; person?: string }) => void;
};

/**
 * The state of the month page: which person and month, the month as the server answers (a query per
 * person and month), and the steps (confirm, close) with what they report
 */
export const monatQuelle = (ort: Ort) => {
  const monat = () => ort.monat() ?? vormonat(Date.now());
  const nutzerId = ort.nutzerId;
  const setMonat = (wert: Monat) => ort.setze({ monat: wert });
  const setNutzerId = (wert: string) => ort.setze({ person: wert });
  const [fehler, setFehler] = createSignal("");
  const [meldung, setMeldung] = createSignal("");
  const personen = abfrage(ressourcen.personen);
  const ansicht = abfrage(() => ressourcen.monat({ monat: monat(), nutzerId: nutzerId() }));
  /** another person or month: what a step reported belongs to the one before */
  const waehlen =
    <T>(setzen: (wert: T) => void) =>
    (wert: T) => {
      setMeldung("");
      setFehler("");
      setzen(wert);
    };
  const nachSchritt = (daten: Gemeldet) => {
    setFehler("");
    setMeldung("mail" in daten ? (MAIL[daten.mail] ?? (() => ""))() : "");
  };
  const senden = aenderung(
    (schritt: Schritt): Promise<Antwort<Gemeldet>> =>
      schritt.art === "bestaetigen"
        ? anfrage(BESTAETIGEN, { body: schritt.body })
        : anfrage(ABSCHLIESSEN, { body: schritt.body }),
    () => MONAT_AENDERT,
  );
  const schritt = async (auftrag: Schritt) => {
    const antwort = await senden.mutate(auftrag);
    if (!antwort.ok) return setFehler((FEHLER[antwort.fehler] ?? (() => m.fehler_speichern()))());
    nachSchritt(antwort.daten);
  };
  return {
    monat,
    setMonat: waehlen(setMonat),
    nutzerId,
    setNutzerId: waehlen(setNutzerId),
    personen,
    ansicht,
    fehler,
    meldung,
    setMeldung,
    /** the query of the time sheet's link: the month and person shown */
    abfrage: () =>
      ressourcen.monat({ monat: monat(), nutzerId: nutzerId() }).pfad.split("?")[1] ?? "",
    schritt,
    nachSchritt,
  };
};
