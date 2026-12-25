import {
  abwesenheiten,
  apiZugaenge,
  arbeitszeitmodelle,
  aussonderungen,
  austritte,
  ausweise,
  bedarfe,
  betriebe,
  datevEinstellungen,
  datevPersonalnummern,
  einladungen,
  erinnerungen,
  erinnerungseinstellungen,
  erinnerungsregeln,
  geraete,
  habenUebergaben,
  habenZugaenge,
  importe,
  instanzschluessel,
  kalenderAbos,
  karten,
  kontoAnpassungen,
  korrekturen,
  kunden,
  mitgliedschaften,
  modellzuordnungen,
  monatsabschluesse,
  passwortVorgaenge,
  personenangaben,
  pins,
  projekte,
  projektzeiten,
  pushAbos,
  schichten,
  schichttausche,
  schichtvorlagen,
  sollquellen,
  standorte,
  stempelausnahmen,
  stempelungen,
  stundennachweisBuchungen,
  stundennachweise,
  stundensaetze,
  taetigkeiten,
  tauschregeln,
  terminalEintraege,
  terminals,
  urlaubshinweise,
  verfahrensdokuAngaben,
} from "../../db/schema.ts";

import type { Wert } from "./hash.ts";

/**
 * The tables whose rows go through the audit chain, with the columns that name a row. A new table of
 * Soll is added here; a test fails for a table with `betrieb_id` that is missing.
 */
export const kettenTabellen = {
  betriebe: { tabelle: betriebe, schluessel: ["betriebId"] },
  mitgliedschaften: { tabelle: mitgliedschaften, schluessel: ["nutzerId"] },
  austritte: { tabelle: austritte, schluessel: ["nutzerId"] },
  stempelausnahmen: { tabelle: stempelausnahmen, schluessel: ["nutzerId", "ab"] },
  einladungen: { tabelle: einladungen, schluessel: ["einladungId"] },
  pins: { tabelle: pins, schluessel: ["nutzerId"] },
  standorte: { tabelle: standorte, schluessel: ["standortId"] },
  arbeitszeitmodelle: { tabelle: arbeitszeitmodelle, schluessel: ["modellId"] },
  modellzuordnungen: { tabelle: modellzuordnungen, schluessel: ["nutzerId", "gueltigAb"] },
  stempelungen: { tabelle: stempelungen, schluessel: ["stempelId"] },
  geraete: { tabelle: geraete, schluessel: ["geraetId"] },
  monatsabschluesse: { tabelle: monatsabschluesse, schluessel: ["abschlussId"] },
  korrekturen: { tabelle: korrekturen, schluessel: ["korrekturId"] },
  abwesenheiten: { tabelle: abwesenheiten, schluessel: ["abwesenheitId"] },
  kunden: { tabelle: kunden, schluessel: ["kundeId"] },
  projekte: { tabelle: projekte, schluessel: ["projektId"] },
  taetigkeiten: { tabelle: taetigkeiten, schluessel: ["taetigkeitId"] },
  stundensaetze: { tabelle: stundensaetze, schluessel: ["satzId"] },
  projektzeiten: { tabelle: projektzeiten, schluessel: ["buchungId"] },
  stundennachweise: { tabelle: stundennachweise, schluessel: ["nachweisId"] },
  stundennachweisBuchungen: { tabelle: stundennachweisBuchungen, schluessel: ["buchungId"] },
  instanzschluessel: { tabelle: instanzschluessel, schluessel: ["name"] },
  pushAbos: { tabelle: pushAbos, schluessel: ["aboId"] },
  erinnerungen: { tabelle: erinnerungen, schluessel: ["erinnerungId"] },
  erinnerungseinstellungen: { tabelle: erinnerungseinstellungen, schluessel: ["nutzerId"] },
  erinnerungsregeln: { tabelle: erinnerungsregeln, schluessel: ["betriebId"] },
  schichtvorlagen: { tabelle: schichtvorlagen, schluessel: ["vorlageId"] },
  schichten: { tabelle: schichten, schluessel: ["schichtId"] },
  bedarfe: { tabelle: bedarfe, schluessel: ["bedarfId"] },
  personenangaben: { tabelle: personenangaben, schluessel: ["nutzerId"] },
  terminals: { tabelle: terminals, schluessel: ["terminalId"] },
  terminalEintraege: { tabelle: terminalEintraege, schluessel: ["terminalId", "nummer"] },
  ausweise: { tabelle: ausweise, schluessel: ["nutzerId"] },
  karten: { tabelle: karten, schluessel: ["karteId"] },
  datevEinstellungen: { tabelle: datevEinstellungen, schluessel: ["betriebId"] },
  datevPersonalnummern: { tabelle: datevPersonalnummern, schluessel: ["nutzerId"] },
  passwortVorgaenge: { tabelle: passwortVorgaenge, schluessel: ["vorgangId"] },
  apiZugaenge: { tabelle: apiZugaenge, schluessel: ["zugangId"] },
  kalenderAbos: { tabelle: kalenderAbos, schluessel: ["nutzerId"] },
  aussonderungen: { tabelle: aussonderungen, schluessel: ["aussonderungId"] },
  habenZugaenge: { tabelle: habenZugaenge, schluessel: ["betriebId"] },
  habenUebergaben: { tabelle: habenUebergaben, schluessel: ["buchungId"] },
  kontoAnpassungen: { tabelle: kontoAnpassungen, schluessel: ["anpassungId"] },
  urlaubshinweise: { tabelle: urlaubshinweise, schluessel: ["hinweisId"] },
  verfahrensdokuAngaben: { tabelle: verfahrensdokuAngaben, schluessel: ["betriebId"] },
  schichttausche: { tabelle: schichttausche, schluessel: ["tauschId"] },
  tauschregeln: { tabelle: tauschregeln, schluessel: ["betriebId"] },
  sollquellen: { tabelle: sollquellen, schluessel: ["ab"] },
  importe: { tabelle: importe, schluessel: ["importId"] },
} as const;

export type TabellenName = keyof typeof kettenTabellen;
export type KettenTabelle<N extends TabellenName> = (typeof kettenTabellen)[N]["tabelle"];

/** The id of a row in a link: its key values, in the order of `schluessel` */
export const zeilenId = (name: TabellenName, zeile: Record<string, unknown>): string =>
  JSON.stringify(kettenTabellen[name].schluessel.map((spalte) => zeile[spalte]));

/**
 * Columns added to a table of the chain since the first release, with the value the migration gives
 * the rows already there. The link of such a row was made without the column, so the check also
 * accepts the row without it, as long as it still holds that value.
 */
export const NEUE_SPALTEN: { readonly [N in TabellenName]?: Readonly<Record<string, Wert>> } = {
  arbeitszeitmodelle: { urlaubHalbtage: null },
};
