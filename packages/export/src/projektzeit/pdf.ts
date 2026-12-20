import { PDFDocument } from "pdf-lib";
import { druckbar, metadaten, type Schreiber, schreiber, schriften } from "../pdf/schreiber.ts";
import { kopf, mitNummer, reihe, spaltenKopf, zeitraumText } from "../stundennachweis/pdf.ts";
import { dauerText } from "../stundenzettel/format.ts";
import type { ProjektzeitZeile } from "./typen.ts";

/** A time sheet for one customer from the evaluation (#140): the filtered bookings of a span */
export type Kundenzettel = {
  betrieb: string;
  kunde: { name: string; nummer: string };
  von: string;
  bis: string;
  zeilen: readonly ProjektzeitZeile[];
};

const summe = (zeilen: readonly ProjektzeitZeile[]) =>
  zeilen.reduce((minuten, zeile) => minuten + zeile.minuten, 0);

/** The bookings per order, the orders in the order of their first booking */
const jeAuftrag = (zeilen: readonly ProjektzeitZeile[]) => {
  const gruppen = new Map<string, ProjektzeitZeile[]>();
  for (const zeile of zeilen) {
    const name = zeile.auftrag ? mitNummer(zeile.auftrag) : "";
    gruppen.set(name, [...(gruppen.get(name) ?? []), zeile]);
  }
  return [...gruppen];
};

const auftrag = (s: Schreiber, name: string, zeilen: readonly ProjektzeitZeile[]) => {
  // the order's name, the head of the table and a first booking stay on one page
  s.platz(4);
  s.text(`Auftrag ${name}`, 0, { fett: true, groesse: 10 });
  s.zeile(16);
  spaltenKopf(s);
  for (const zeile of zeilen) reihe(s, zeile);
  s.zeile(4);
  s.platz(1);
  s.text(`Summe Auftrag ${dauerText(summe(zeilen))}`, 0, { fett: true });
  s.zeile(18);
};

/**
 * The time sheet for the customer as a PDF (#140), A4 and German like the Stundennachweis, but
 * without number, signature or money: rates and amounts are for owner and planner only, the bill is
 * written by Haben. Fixed metadata from the span, so the same selection gives the same file.
 */
export const kundenzettelPdf = async (zettel: Kundenzettel): Promise<Uint8Array> => {
  const doc = await PDFDocument.create();
  const schrift = await schriften(doc);
  metadaten(doc, {
    titel: druckbar(schrift.normal, `Stundenzettel · ${zettel.kunde.name}`),
    betreff: zeitraumText(zettel.von, zettel.bis),
    stand: Date.parse(`${zettel.bis}T00:00:00Z`),
  });
  const s = schreiber(doc, schrift);
  kopf(s, "Stundenzettel", zettel.betrieb, [
    ["Kunde", mitNummer(zettel.kunde)],
    ["Zeitraum", zeitraumText(zettel.von, zettel.bis)],
  ]);
  if (zettel.zeilen.length === 0) s.text("Keine Buchungen im Zeitraum.", 0);
  for (const [name, zeilen] of jeAuftrag(zettel.zeilen)) auftrag(s, name, zeilen);
  if (zettel.zeilen.length > 0) {
    s.platz(1);
    s.text(`Summe ${dauerText(summe(zettel.zeilen))}`, 0, { fett: true, groesse: 10 });
    s.zeile();
  }
  return doc.save();
};
