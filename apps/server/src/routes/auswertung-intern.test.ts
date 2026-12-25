import { describe, expect, it } from "vitest";
import { auswerten, auswertung, NOVEMBER } from "./auswertung-testhilfen.ts";
import { anlegen, json, PZ } from "./projektzeit-testhilfen.ts";
import { buchen, um, werkstatt } from "./stoppuhr-testhilfen.ts";

/** Two hours of Montage, a billable activity, without an order; the business's rate is 55 € */
const interneZeit = async () => {
  const w = await werkstatt();
  w.server.stelleUhr(um("18:00"));
  await anlegen(w.weber, "/saetze", { gueltigAb: "2026-11-01", centProStunde: 5_500 });
  const buchung = await buchen(w.sandra, {
    projektId: null,
    taetigkeitId: w.montage.taetigkeitId,
    beginn: um("08:00"),
    ende: um("10:00"),
  });
  return { ...w, buchungId: buchung.buchungId as string };
};

describe("internal time, a booking without an order", () => {
  it("has no amount and is not open", async () => {
    const w = await interneZeit();
    const { summe, buchungen } = await auswertung(w.weber);
    expect(summe).toEqual({ minuten: 120, cent: 0, offenCent: 0 });
    expect(buchungen[0]).toMatchObject({ centProStunde: null, cent: null });
  });

  it("is not billable in the CSV, with empty cells for rate and amount", async () => {
    const w = await interneZeit();
    const csv = await (await auswerten(w.weber, NOVEMBER, "/csv")).text();
    expect(csv.split("\r\n")[1]).toMatch(/;Montage;nein;sandra;120;;offen;;$/);
  });

  it("keeps no rate when it is marked as billed", async () => {
    const w = await interneZeit();
    const antwort = await w.weber.anfrage(`${PZ}/buchungen/abrechnen`, {
      body: { buchungIds: [w.buchungId] },
    });
    expect((await json(antwort)).buchungen).toEqual([
      { buchungId: w.buchungId, centProStunde: null, betragCent: 0 },
    ]);
  });
});
