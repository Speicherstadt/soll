import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { pdfText } from "../stundenzettel/text.ts";
import { type Kundenzettel, kundenzettelPdf } from "./pdf.ts";
import type { ProjektzeitZeile } from "./typen.ts";

const ms = (text: string) => Date.parse(text);

const montage: ProjektzeitZeile = {
  tag: "2026-11-19",
  beginn: ms("2026-11-19T08:00:00+01:00"),
  ende: ms("2026-11-19T11:30:00+01:00"),
  minuten: 210,
  notiz: "Vorwand gesetzt",
  person: "Sandra Brandt",
  kunde: { name: "Elbhof", nummer: "K-1001" },
  auftrag: { name: "Bad Elbhof", nummer: "A-17" },
  taetigkeit: "Montage",
  abrechenbar: true,
  stand: "offen",
  centProStunde: 10_000,
  cent: 35_000,
};

const wartung: ProjektzeitZeile = {
  ...montage,
  tag: "2026-11-20",
  beginn: ms("2026-11-20T07:15:00+01:00"),
  ende: ms("2026-11-20T08:00:00+01:00"),
  minuten: 45,
  notiz: "",
  person: "Max Ohm",
  auftrag: { name: "Heizung Elbhof", nummer: "" },
  taetigkeit: "Wartung",
  cent: 7_777,
};

/** Weber Haustechnik for Elbhof, 1 to 30 November 2026: two orders */
const zettel = (mehr: Partial<Kundenzettel> = {}): Kundenzettel => ({
  betrieb: "Weber Haustechnik",
  kunde: { name: "Elbhof", nummer: "K-1001" },
  von: "2026-11-01",
  bis: "2026-11-30",
  zeilen: [montage, wartung],
  ...mehr,
});

describe("kundenzettelPdf", () => {
  it("writes customer, span, each order with its bookings and sum, and the total", async () => {
    const text = pdfText(await kundenzettelPdf(zettel()));
    expect(text).toContain("Stundenzettel");
    expect(text).toContain("Weber Haustechnik");
    expect(text).toContain("Elbhof · K-1001");
    expect(text).toContain("01.11.2026 bis 30.11.2026");
    expect(text).toContain("Bad Elbhof · A-17");
    expect(text).toContain("Heizung Elbhof");
    expect(text).toContain("Do 19.11.");
    expect(text).toContain("Sandra Brandt");
    expect(text).toMatch(/08:00.11:30/);
    expect(text).toContain("Vorwand gesetzt");
    expect(text).toContain("Summe Auftrag 3:30");
    expect(text).toContain("Summe Auftrag 0:45");
    expect(text).toContain("Summe 4:15");
  });

  it("holds no amount, no rate and no signature", async () => {
    const text = pdfText(await kundenzettelPdf(zettel()));
    expect(text).not.toMatch(/350|100,00|77,77|€|Euro/);
    expect(text).not.toContain("Unterschri");
    expect(text).not.toContain("Nr.");
  });

  it("gives the same file for the same selection, another for other bookings", async () => {
    const eins = await kundenzettelPdf(zettel());
    const zwei = await kundenzettelPdf(zettel());
    expect(Buffer.from(eins).equals(Buffer.from(zwei))).toBe(true);
    const anders = await kundenzettelPdf(zettel({ zeilen: [montage] }));
    expect(Buffer.from(eins).equals(Buffer.from(anders))).toBe(false);
  });

  it("goes on to a second page for many bookings and says so when there are none", async () => {
    const viele = await kundenzettelPdf(
      zettel({ zeilen: Array.from({ length: 80 }, () => montage) }),
    );
    expect((await PDFDocument.load(viele)).getPageCount()).toBe(2);
    expect(pdfText(await kundenzettelPdf(zettel({ zeilen: [] })))).toContain("Keine Buchungen");
  });
});
