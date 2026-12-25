import { describe, expect, it } from "vitest";
import {
  type AuswertungBuchung,
  abfrageAus,
  frageText,
  gruppieren,
  jePerson,
  monatsSpanne,
  ohneSatz,
  spanneVon,
  zuruecksetzen,
} from "./auswertungDaten.ts";

const elbhof = { kundeId: "k1", name: "Elbhof", nummer: "K-1001" };
const bad = { projektId: "p1", name: "Bad Elbhof", nummer: "" };
const heizung = { projektId: "p2", name: "Heizung Elbhof", nummer: "A-2" };
const adler = { kundeId: "k2", name: "Adler", nummer: "" };
const dach = { projektId: "p3", name: "Dach", nummer: "" };

const buchung = (mehr: Partial<AuswertungBuchung>): AuswertungBuchung => ({
  buchungId: "b",
  tag: "2026-11-20",
  beginn: 0,
  ende: 0,
  minuten: 60,
  notiz: "",
  person: { nutzerId: "u1", name: "Sandra" },
  kunde: elbhof,
  auftrag: bad,
  taetigkeit: { taetigkeitId: "t1", name: "Montage", abrechenbar: true },
  stand: "offen",
  ...mehr,
});

describe("jePerson (#140, only with the evaluation per person switched on)", () => {
  it("sums hours and amount per person by name, marking a missing rate", () => {
    const max = { nutzerId: "u2", name: "Max" };
    expect(
      jePerson([
        buchung({ buchungId: "1", minuten: 30, cent: 3_000 }),
        buchung({ buchungId: "2", person: max, minuten: 45, cent: null }),
        buchung({ buchungId: "3", minuten: 60, cent: 6_000 }),
      ]),
    ).toEqual([
      { nutzerId: "u2", name: "Max", minuten: 45, cent: 0, ohneSatz: true },
      { nutzerId: "u1", name: "Sandra", minuten: 90, cent: 9_000, ohneSatz: false },
    ]);
    expect(jePerson([])).toEqual([]);
  });
});

describe("zuruecksetzen", () => {
  it("drops every filter and keeps the span, nothing when nothing is set", () => {
    const suche = { von: "2026-11-01", bis: "2026-11-30", kunde: "k1", stand: "offen" as const };
    expect(zuruecksetzen(suche)).toEqual({
      von: "2026-11-01",
      bis: "2026-11-30",
      kunde: undefined,
      auftrag: undefined,
      taetigkeit: undefined,
      person: undefined,
      stand: undefined,
    });
    expect(zuruecksetzen({ von: "2026-11-01", bis: "2026-11-30" })).toBeNull();
  });
});

describe("gruppieren", () => {
  it("groups by customer and order, customers by name, bookings without order last", () => {
    const gruppen = gruppieren([
      buchung({ buchungId: "1", minuten: 30, cent: 3_000 }),
      buchung({ buchungId: "2", kunde: null, auftrag: null, cent: null }),
      buchung({ buchungId: "3", auftrag: heizung, minuten: 45, cent: 7_777, stand: "abgerechnet" }),
      buchung({ buchungId: "4", kunde: adler, auftrag: dach, minuten: 15, cent: null }),
      buchung({ buchungId: "5", minuten: 90, cent: 9_000, stand: "im_nachweis" }),
    ]);
    expect(gruppen.map((g) => [g.kunde?.name ?? null, g.minuten, g.cent])).toEqual([
      ["Adler", 15, 0],
      ["Elbhof", 165, 19_777],
      [null, 60, 0],
    ]);
    const elbhofs = gruppen[1]?.auftraege ?? [];
    expect(
      elbhofs.map((a) => [a.auftrag?.name, a.minuten, a.buchungen.map((b) => b.buchungId)]),
    ).toEqual([
      ["Bad Elbhof", 120, ["1", "5"]],
      ["Heizung Elbhof", 45, ["3"]],
    ]);
  });

  it("marks a group with a billable booking without a rate (nicht hinterlegt)", () => {
    const gruppen = gruppieren([
      buchung({ buchungId: "1", cent: 3_000 }),
      buchung({ buchungId: "2", auftrag: heizung, cent: null }),
      buchung({
        buchungId: "3",
        kunde: adler,
        auftrag: dach,
        cent: null,
        taetigkeit: { taetigkeitId: "fahrt", name: "Fahrt", abrechenbar: false },
      }),
      buchung({ buchungId: "4", kunde: null, auftrag: null }),
    ]);
    expect(gruppen.map((g) => g.ohneSatz)).toEqual([false, true, false]);
    expect(gruppen[1]?.auftraege.map((a) => a.ohneSatz)).toEqual([false, true]);
    expect(ohneSatz([buchung({ cent: null })])).toBe(true);
    // internal time has no customer to bill, so no rate is missing
    expect(ohneSatz([buchung({ kunde: null, auftrag: null, cent: null })])).toBe(false);
    // without money (anyone but owner and planner) nothing is marked
    expect(ohneSatz([buchung({})])).toBe(false);
  });

  it("gives no group for no bookings", () => {
    expect(gruppieren([])).toEqual([]);
  });
});

describe("monatsSpanne and spanneVon", () => {
  it("spans a whole month, also in February of a leap year", () => {
    expect(monatsSpanne("2026-11")).toEqual({ von: "2026-11-01", bis: "2026-11-30" });
    expect(monatsSpanne("2028-02")).toEqual({ von: "2028-02-01", bis: "2028-02-29" });
  });

  it("takes the span from the address, else the month of today", () => {
    expect(spanneVon({ von: "2026-10-05", bis: "2026-10-09" }, "2026-12-20")).toEqual({
      von: "2026-10-05",
      bis: "2026-10-09",
    });
    expect(spanneVon({}, "2026-12-20")).toEqual({ von: "2026-12-01", bis: "2026-12-31" });
    expect(spanneVon({ von: "2026-10-05" }, "2026-12-20")).toEqual({
      von: "2026-12-01",
      bis: "2026-12-31",
    });
  });
});

describe("abfrageAus", () => {
  it("turns the address into the query, the person only where it may be asked for", () => {
    const suche = {
      von: "2026-11-01",
      bis: "2026-11-30",
      kunde: "k1",
      auftrag: "p1",
      taetigkeit: "t1",
      person: "u1",
      stand: "offen" as const,
    };
    expect(abfrageAus(suche, "2026-12-20", true)).toEqual({
      von: "2026-11-01",
      bis: "2026-11-30",
      kundeId: "k1",
      projektId: "p1",
      taetigkeitId: "t1",
      nutzerId: "u1",
      stand: "offen",
    });
    expect(abfrageAus(suche, "2026-12-20", false).nutzerId).toBeUndefined();
  });
});

describe("frageText", () => {
  it("names only what is set", () => {
    expect(frageText(abfrageAus({ kunde: "k1" }, "2026-12-20", true))).toBe(
      "von=2026-12-01&bis=2026-12-31&kundeId=k1",
    );
  });
});
