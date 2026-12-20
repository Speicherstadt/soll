import { type CsvWert, csvDatei } from "../csv.ts";
import { datumText, uhrzeitText } from "../stundenzettel/format.ts";
import type { ProjektzeitZeile } from "./typen.ts";

const SPALTEN = [
  "Datum",
  "Beginn",
  "Ende",
  "Kunde",
  "Kundennummer",
  "Auftrag",
  "Auftragsnummer",
  "Tätigkeit",
  "Abrechenbar",
  "Person",
  "Dauer (Minuten)",
  "Notiz",
  "Stand",
] as const;

const GELD = ["Satz (Euro je Stunde)", "Betrag (Euro)"] as const;

const STAND: Record<ProjektzeitZeile["stand"], string> = {
  offen: "offen",
  im_nachweis: "im Nachweis",
  abgerechnet: "abgerechnet",
};

/** Whole cents as euros with a decimal comma, from integers only: 8500 → "85,00" */
export const euroText = (cent: number): string =>
  `${Math.floor(cent / 100)},${String(cent % 100).padStart(2, "0")}`;

const euroOderLeer = (cent: number | null | undefined) =>
  cent === null || cent === undefined ? "" : euroText(cent);

const zeile = (z: ProjektzeitZeile, mitGeld: boolean): CsvWert[] => [
  datumText(z.tag),
  uhrzeitText(z.beginn),
  uhrzeitText(z.ende),
  z.kunde?.name ?? "",
  z.kunde?.nummer ?? "",
  z.auftrag?.name ?? "",
  z.auftrag?.nummer ?? "",
  z.taetigkeit,
  z.abrechenbar ? "ja" : "nein",
  z.person,
  z.minuten,
  z.notiz,
  STAND[z.stand],
  ...(mitGeld ? [euroOderLeer(z.centProStunde), euroOderLeer(z.cent)] : []),
];

/**
 * The evaluation of project time as CSV (#140): one row per booking, no sum row, in the format of the
 * other exports (semicolons, UTF-8 with BOM, CRLF); rate and amount in euros only `mitGeld`, empty
 * where there is none
 */
export const projektzeitCsv = (zeilen: readonly ProjektzeitZeile[], mitGeld: boolean): string =>
  csvDatei([mitGeld ? [...SPALTEN, ...GELD] : SPALTEN, ...zeilen.map((z) => zeile(z, mitGeld))]);
