import { describe, expect, it } from "vitest";
import { euroText, projektzeitCsv } from "./csv.ts";
import type { ProjektzeitZeile } from "./typen.ts";

const ms = (text: string) => Date.parse(text);

const montage: ProjektzeitZeile = {
  tag: "2026-11-20",
  beginn: ms("2026-11-20T08:00:00+01:00"),
  ende: ms("2026-11-20T11:30:00+01:00"),
  minuten: 210,
  notiz: "Vorwand gesetzt",
  person: "Sandra Brandt",
  kunde: { name: "Elbhof", nummer: "K-1001" },
  auftrag: { name: "Bad Elbhof", nummer: "A-17" },
  taetigkeit: "Montage",
  abrechenbar: true,
  stand: "im_nachweis",
  centProStunde: 10_000,
  cent: 35_000,
};

const werkstatt: ProjektzeitZeile = {
  ...montage,
  beginn: ms("2026-11-20T13:00:00+01:00"),
  ende: ms("2026-11-20T14:00:00+01:00"),
  minuten: 60,
  notiz: "",
  kunde: null,
  auftrag: null,
  taetigkeit: "Werkstatt",
  abrechenbar: false,
  stand: "offen",
  centProStunde: null,
  cent: null,
};

const zeilen = (csv: string) => csv.replace(/^\uFEFF/, "").split("\r\n");

describe("euroText", () => {
  it("writes whole cents as euros with a decimal comma, no thousands separator", () => {
    expect(euroText(8_500)).toBe("85,00");
    expect(euroText(35_005)).toBe("350,05");
    expect(euroText(7)).toBe("0,07");
    expect(euroText(123_456_789)).toBe("1234567,89");
  });
});

describe("projektzeitCsv", () => {
  it("writes one row per booking with rate and amount for whoever keeps the orders", () => {
    expect(zeilen(projektzeitCsv([montage, werkstatt], true))).toEqual([
      "Datum;Beginn;Ende;Kunde;Kundennummer;Auftrag;Auftragsnummer;Tätigkeit;Abrechenbar;Person;Dauer (Minuten);Notiz;Stand;Satz (Euro je Stunde);Betrag (Euro)",
      "20.11.2026;08:00;11:30;Elbhof;K-1001;Bad Elbhof;A-17;Montage;ja;Sandra Brandt;210;Vorwand gesetzt;im Nachweis;100,00;350,00",
      "20.11.2026;13:00;14:00;;;;;Werkstatt;nein;Sandra Brandt;60;;offen;;",
      "",
    ]);
  });

  it("leaves rate and amount out for everyone else", () => {
    const [kopf, zeile] = zeilen(projektzeitCsv([montage], false));
    expect(kopf).toBe(
      "Datum;Beginn;Ende;Kunde;Kundennummer;Auftrag;Auftragsnummer;Tätigkeit;Abrechenbar;Person;Dauer (Minuten);Notiz;Stand",
    );
    expect(zeile).not.toContain("350");
  });

  it("is UTF-8 with BOM, semicolons and CRLF, and guards a note against formulas", () => {
    const csv = projektzeitCsv([{ ...montage, notiz: "=HYPERLINK(1)" }], true);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(";'=HYPERLINK(1);");
  });
});
