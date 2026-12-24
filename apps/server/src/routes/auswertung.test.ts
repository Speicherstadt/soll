import { pdfText } from "@soll/export";
import { describe, expect, it } from "vitest";
import { einstellen } from "./auslastung-testhilfen.ts";
import {
  abgerechneteBaustelle,
  auswerten,
  auswertung,
  json,
  NOVEMBER,
  um,
} from "./auswertung-testhilfen.ts";
import { anlegen } from "./projektzeit-testhilfen.ts";
import { buchen, starten } from "./stoppuhr-testhilfen.ts";

/*
 * The evaluation of project time (#140). Amounts by hand from docs/projektzeit.md, "Stundensätze":
 * 18.11. Montage 60 min billed at 85.00 € → 8,500 ct (the rate it was billed with stays);
 * 20.11. Montage 210 min at Sandra's 100.00 € → 210 × 10,000 / 60 = 35,000 ct;
 * Fahrt and Werkstatt are not billable → no amount. Open: everything not billed → 35,000 ct.
 */

describe("GET /projektzeit/auswertung for owner and planner (#140)", () => {
  it("lists every finished booking of the span by working day, with amount and state", async () => {
    const b = await abgerechneteBaustelle();
    const { buchungen, summe } = await auswertung(b.weber);
    const kunde = { kundeId: b.kunde.kundeId, name: "Elbhof", nummer: "K-1001" };
    const auftrag = { projektId: b.projekt.projektId, name: "Bad Elbhof", nummer: "" };
    expect(buchungen).toEqual([
      expect.objectContaining({
        tag: "2026-11-18",
        beginn: um("08:00", "2026-11-18"),
        ende: um("09:00", "2026-11-18"),
        minuten: 60,
        person: { nutzerId: b.sandra.nutzerId, name: expect.any(String) },
        kunde,
        auftrag,
        taetigkeit: { taetigkeitId: b.montage.taetigkeitId, name: "Montage", abrechenbar: true },
        stand: "abgerechnet",
        centProStunde: 8_500,
        cent: 8_500,
      }),
      expect.objectContaining({
        tag: "2026-11-20",
        minuten: 210,
        notiz: "Vorwand gesetzt",
        stand: "im_nachweis",
        centProStunde: 10_000,
        cent: 35_000,
      }),
      expect.objectContaining({
        minuten: 45,
        person: { nutzerId: b.weber.nutzerId, name: expect.any(String) },
        taetigkeit: { taetigkeitId: "fahrt", name: "Fahrt", abrechenbar: false },
        stand: "im_nachweis",
        centProStunde: null,
        cent: null,
      }),
      expect.objectContaining({
        minuten: 60,
        kunde: null,
        auftrag: null,
        taetigkeit: { taetigkeitId: "werkstatt", name: "Werkstatt", abrechenbar: false },
        stand: "offen",
        cent: null,
      }),
    ]);
    expect(summe).toEqual({ minuten: 375, cent: 43_500, offenCent: 35_000 });
  });

  it("names a billable booking without a fitting rate with no amount (nicht hinterlegt)", async () => {
    const b = await abgerechneteBaustelle();
    const wartung = await anlegen(b.weber, "/taetigkeiten", { name: "Wartung" });
    await buchen(b.weber, {
      projektId: b.projekt.projektId,
      taetigkeitId: wartung.taetigkeitId,
      beginn: um("14:00"),
      ende: um("15:00"),
    });
    const { buchungen, summe } = await auswertung(b.weber, {
      ...NOVEMBER,
      taetigkeitId: String(wartung.taetigkeitId),
    });
    expect(buchungen).toEqual([
      expect.objectContaining({
        minuten: 60,
        taetigkeit: expect.objectContaining({ abrechenbar: true }),
        stand: "offen",
        centProStunde: null,
        cent: null,
      }),
    ]);
    expect(summe).toEqual({ minuten: 60, cent: 0, offenCent: 0 });
  });

  it("counts a running booking only once it is stopped", async () => {
    const b = await abgerechneteBaustelle();
    expect(
      (await starten(b.sandra, { projektId: null, taetigkeitId: "lager" })).status,
    ).toBeLessThan(300);
    expect((await auswertung(b.weber)).summe.minuten).toBe(375);
  });

  // the week of Heute (#143) asks for Monday to Sunday; 25.10.2026 is a Sunday and its hour 2:00 to
  // 3:00 comes twice: from 23:00 (21:00Z) on 24.10. to 4:00 (3:00Z) are six real hours
  it("counts a booking over midnight on the day it begins, with the real minutes of the night", async () => {
    const b = await abgerechneteBaustelle();
    const lager = { projektId: null, taetigkeitId: "lager" };
    await buchen(b.weber, {
      ...lager,
      beginn: Date.UTC(2026, 9, 24, 21),
      ende: Date.UTC(2026, 9, 25, 3),
    });
    // Sunday 23:00 to Monday 1:00, in winter time: all of it in the week that ends
    await buchen(b.weber, {
      ...lager,
      beginn: Date.UTC(2026, 9, 25, 22),
      ende: Date.UTC(2026, 9, 26, 0),
    });
    const woche = await auswertung(b.weber, { von: "2026-10-19", bis: "2026-10-25" });
    expect(woche.buchungen).toMatchObject([
      { tag: "2026-10-24", minuten: 360 },
      { tag: "2026-10-25", minuten: 120 },
    ]);
    const naechste = await auswertung(b.weber, { von: "2026-10-26", bis: "2026-11-01" });
    expect(naechste.summe.minuten).toBe(0);
  });

  it("filters by customer, order, activity and state", async () => {
    const b = await abgerechneteBaustelle();
    const minuten = async (filter: Record<string, string>) =>
      (await auswertung(b.weber, { ...NOVEMBER, ...filter })).buchungen.map((x) => x.minuten);
    expect(await minuten({ kundeId: b.kunde.kundeId })).toEqual([60, 210, 45]);
    expect(await minuten({ projektId: b.projekt.projektId })).toEqual([60, 210, 45]);
    expect(await minuten({ taetigkeitId: "fahrt" })).toEqual([45]);
    expect(await minuten({ stand: "offen" })).toEqual([60]);
    expect(await minuten({ stand: "im_nachweis" })).toEqual([210, 45]);
    expect(await minuten({ stand: "abgerechnet" })).toEqual([60]);
    expect(await minuten({ von: "2026-11-19", bis: "2026-11-20" })).toEqual([210, 45, 60]);
  });

  it("gives the planner what the owner sees", async () => {
    const b = await abgerechneteBaustelle();
    const pia = await b.server.eingeladen(b.weber, "planer", "pia");
    expect(await auswertung(pia)).toEqual(await auswertung(b.weber));
  });

  it("filters by person only while the business shows numbers per person (§ 87 BetrVG)", async () => {
    const b = await abgerechneteBaustelle();
    const frage = { ...NOVEMBER, nutzerId: b.sandra.nutzerId };
    const aus = await auswerten(b.weber, frage);
    expect(aus.status).toBe(403);
    expect(await json(aus)).toEqual({ fehler: "auswertung_aus" });
    await einstellen(b.weber, true);
    const { buchungen } = await auswertung(b.weber, frage);
    expect(buchungen.map((x) => x.minuten)).toEqual([60, 210, 60]);
  });

  it("refuses a span longer than a year, one that ends before it begins, an unknown state", async () => {
    const b = await abgerechneteBaustelle();
    for (const frage of [
      { von: "2026-01-01", bis: "2027-01-02" },
      { von: "2026-11-30", bis: "2026-11-01" },
      { ...NOVEMBER, stand: "bezahlt" },
      { von: "2026-11-01" },
    ])
      expect((await auswerten(b.weber, frage)).status).toBe(400);
    expect((await auswerten(b.weber, { von: "2026-01-01", bis: "2027-01-01" })).status).toBe(200);
  });
});

describe("GET /projektzeit/auswertung for everyone else (#140)", () => {
  it("shows a fitter only her own bookings, without money", async () => {
    const b = await abgerechneteBaustelle();
    const { buchungen, summe } = await auswertung(b.sandra);
    expect(buchungen.map((x) => x.minuten)).toEqual([60, 210, 60]);
    for (const buchung of buchungen) {
      expect(buchung).not.toHaveProperty("cent");
      expect(buchung).not.toHaveProperty("centProStunde");
      expect(buchung).toHaveProperty("stand");
    }
    expect(summe).toEqual({ minuten: 330 });
  });

  it("refuses a fitter the bookings of another person, even with numbers per person on", async () => {
    const b = await abgerechneteBaustelle();
    await einstellen(b.weber, true);
    const fremd = await auswerten(b.sandra, { ...NOVEMBER, nutzerId: b.weber.nutzerId });
    expect(fremd.status).toBe(403);
    expect(await json(fremd)).toEqual({ fehler: "keine_berechtigung" });
  });

  it.each(["lohnbuero", "betriebsrat", "extern"])(
    "shows %s only their own, without money",
    async (rolle) => {
      const b = await abgerechneteBaustelle();
      const person = await b.server.eingeladen(b.weber, rolle, rolle);
      expect(await auswertung(person)).toEqual({
        ...NOVEMBER,
        buchungen: [],
        summe: { minuten: 0 },
      });
    },
  );
});

describe("GET /projektzeit/auswertung/csv and /pdf (#140)", () => {
  it("exports exactly the filtered bookings as CSV, the same file for the same selection", async () => {
    const b = await abgerechneteBaustelle();
    const antwort = await auswerten(b.weber, NOVEMBER, "/csv");
    expect(antwort.status).toBe(200);
    expect(antwort.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(antwort.headers.get("content-disposition")).toBe(
      'attachment; filename="projektzeit-2026-11-01-bis-2026-11-30.csv"',
    );
    const text = await antwort.text();
    const zeilen = text.split("\r\n");
    expect(zeilen).toHaveLength(6);
    expect(zeilen[0]).toContain("Betrag (Euro)");
    expect(zeilen[1]).toMatch(
      /^18\.11\.2026;08:00;09:00;Elbhof;K-1001;Bad Elbhof;;Montage;ja;.*;60;;abgerechnet;85,00;85,00$/,
    );
    expect(zeilen[2]).toMatch(/;210;Vorwand gesetzt;im Nachweis;100,00;350,00$/);
    expect(await (await auswerten(b.weber, NOVEMBER, "/csv")).text()).toBe(text);
    const offen = await (await auswerten(b.weber, { ...NOVEMBER, stand: "offen" }, "/csv")).text();
    expect(offen.split("\r\n")).toHaveLength(3);
  });

  it("gives a fitter her own bookings as CSV, without money", async () => {
    const b = await abgerechneteBaustelle();
    const text = await (await auswerten(b.sandra, NOVEMBER, "/csv")).text();
    expect(text.split("\r\n")).toHaveLength(5);
    expect(text).not.toContain("Betrag");
    expect(text).not.toContain("85,00");
  });

  it("exports a time sheet for one customer as PDF, without money, the same file each time", async () => {
    const b = await abgerechneteBaustelle();
    const frage = { ...NOVEMBER, kundeId: b.kunde.kundeId };
    const antwort = await auswerten(b.weber, frage, "/pdf");
    expect(antwort.status).toBe(200);
    expect(antwort.headers.get("content-type")).toBe("application/pdf");
    expect(antwort.headers.get("content-disposition")).toBe(
      'attachment; filename="stundenzettel-2026-11-01-bis-2026-11-30.pdf"',
    );
    const pdf = new Uint8Array(await antwort.arrayBuffer());
    const text = pdfText(pdf);
    expect(text).toContain("Stundenzettel");
    expect(text).toContain("Weber Haustechnik");
    expect(text).toContain("Elbhof · K-1001");
    expect(text).toContain("Summe 5:15");
    expect(text).not.toContain("Werkstatt");
    expect(text).not.toMatch(/350|85,00/);
    const nochmal = new Uint8Array(await (await auswerten(b.weber, frage, "/pdf")).arrayBuffer());
    expect(Buffer.from(nochmal).equals(Buffer.from(pdf))).toBe(true);
    const sandras = pdfText(
      new Uint8Array(await (await auswerten(b.sandra, frage, "/pdf")).arrayBuffer()),
    );
    expect(sandras).toContain("Summe 4:30");
    expect(sandras).not.toContain("Fahrt");
  });

  it("refuses the PDF without exactly one customer, and for an unknown one", async () => {
    const b = await abgerechneteBaustelle();
    const ohne = await auswerten(b.weber, NOVEMBER, "/pdf");
    expect(ohne.status).toBe(422);
    expect(await json(ohne)).toEqual({ fehler: "kunde_fehlt" });
    expect(
      (await auswerten(b.weber, { ...NOVEMBER, kundeId: "gibt-es-nicht" }, "/pdf")).status,
    ).toBe(404);
  });

  it("applies the same rights to the exports as to the list", async () => {
    const b = await abgerechneteBaustelle();
    const fremd = { ...NOVEMBER, nutzerId: b.weber.nutzerId };
    expect((await auswerten(b.sandra, fremd, "/csv")).status).toBe(403);
    expect(
      (await auswerten(b.weber, { ...NOVEMBER, nutzerId: b.sandra.nutzerId }, "/csv")).status,
    ).toBe(403);
    expect((await auswerten(b.weber, { von: "2026-11-01" }, "/csv")).status).toBe(400);
  });
});
