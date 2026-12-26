import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/*
 * The Verfahrensdokumentation as GET /api/v1/verfahrensdoku returns it: the document made
 * from the business's state and the statements only the business can make.
 */

/** The fields the owner fills in, in the order of the form (packages/export, ANGABEN_FELDER) */
export const FELDER = [
  "rechtsform",
  "anschrift",
  "verantwortlich",
  "aufbewahrungsort",
  "serverbetrieb",
  "datensicherung",
  "schluesselablage",
] as const;

export type Feld = (typeof FELDER)[number];

/** The longest text each field takes, as the server checks it */
export const LAENGE: Record<Feld, number> = {
  rechtsform: 100,
  anschrift: 1000,
  verantwortlich: 1000,
  aufbewahrungsort: 2000,
  serverbetrieb: 5000,
  datensicherung: 5000,
  schluesselablage: 2000,
};

export const EIGENE = { anzahl: 20, titel: 200, text: 20000 } as const;

/** The document and the statements as GET /api/v1/verfahrensdoku returns them */
export type VerfahrensdokuAnsicht = Daten<typeof ressourcen.verfahrensdoku>;

export type Angaben = VerfahrensdokuAnsicht["angaben"];

export type EigenerAbschnitt = Angaben["eigene"][number];

export type Dokument = VerfahrensdokuAnsicht["dokument"];

export type Abschnitt = Dokument["abschnitte"][number];
