import { describe, expect, it } from "vitest";
import {
  angelegt,
  antrag,
  genehmigt,
  type Json,
  krank,
  liste,
  um,
  weberMitAbwesenheiten,
} from "./abwesenheit-testhilfen.ts";

/*
 * „Meine Abwesenheiten“ lists what comes after the current year, the sums count only the year
 * (docs/abwesenheiten.md, review of the list across the turn of the year)
 */

const ids = async (wer: Parameters<typeof liste>[0], abfrage = "") =>
  ((await liste(wer, abfrage)).abwesenheiten as Json[]).map((a) => a.abwesenheitId);

describe("Meine Abwesenheiten über den Jahreswechsel", () => {
  it("counts only the days of the year of leave across the turn of the year and later leave", async () => {
    const w = await weberMitAbwesenheiten();
    // Monday 28 December 2026 to Sunday 3 January 2027: 28. to 31.12. are four working days,
    // 1 January a holiday, then the weekend
    const wechsel = await genehmigt(w, w.sandra, { von: "2026-12-28", bis: "2027-01-03" });
    // Monday 1 to Friday 5 February 2027: five days, approved
    const februar = await genehmigt(w, w.sandra, { von: "2027-02-01", bis: "2027-02-05" });
    // Monday 1 and Tuesday 2 March 2027: two days, asked for
    const maerz = await angelegt(
      antrag(w.sandra, { art: "urlaub", von: "2027-03-01", bis: "2027-03-02" }),
    );
    const jetzt = await liste(w.sandra);
    expect((jetzt.abwesenheiten as Json[]).map((a) => a.abwesenheitId)).toEqual([
      wechsel,
      februar,
      maerz,
    ]);
    // 5 days of leave from October, less the four days of December
    expect(jetzt.urlaub).toEqual({
      jahr: 2026,
      anspruchHalbtage: 10,
      genommenHalbtage: 8,
      beantragtHalbtage: 0,
      restHalbtage: 2,
    });
    const naechstes = await liste(w.sandra, "jahr=2027");
    expect((naechstes.abwesenheiten as Json[]).map((a) => a.abwesenheitId)).toEqual([
      wechsel,
      februar,
      maerz,
    ]);
    expect(naechstes.urlaub).toMatchObject({
      jahr: 2027,
      genommenHalbtage: 10,
      beantragtHalbtage: 4,
    });
  });

  it("keeps the leave left of the year with leave far in the future", async () => {
    const w = await weberMitAbwesenheiten();
    await genehmigt(w, w.sandra, { von: "2026-12-21", bis: "2026-12-22" });
    const spaet = await angelegt(
      antrag(w.sandra, { art: "urlaub", von: "2040-06-04", bis: "2040-06-05" }),
    );
    const jetzt = await liste(w.sandra);
    expect((jetzt.abwesenheiten as Json[]).map((a) => a.abwesenheitId)).toContain(spaet);
    expect(jetzt.urlaub).toEqual({
      jahr: 2026,
      anspruchHalbtage: 10,
      genommenHalbtage: 4,
      beantragtHalbtage: 0,
      restHalbtage: 6,
    });
    expect(jetzt.kinderkrank).toMatchObject({ ok: true, wert: { jahr: 2026, gesamt: 0 } });
  });

  it("counts Kind krank across the turn of the year only in its year", async () => {
    const w = await weberMitAbwesenheiten();
    w.server.stelleUhr(um("2026-12-30T09:00:00+01:00"));
    // Wednesday 30 December 2026 to Tuesday 5 January 2027: 30. and 31.12., 4. and 5.1.
    await angelegt(krank(w.sandra, { art: "kind_krank", kind: "1", bis: "2027-01-05" }));
    expect((await liste(w.sandra)).kinderkrank).toMatchObject({
      ok: true,
      wert: { jahr: 2026, jeKind: { "1": 2 }, gesamt: 2 },
    });
    expect((await liste(w.sandra, "jahr=2027")).kinderkrank).toMatchObject({
      ok: true,
      wert: { jahr: 2027, jeKind: { "1": 2 }, gesamt: 2 },
    });
  });

  it("ends the list of an earlier year on its 31 December", async () => {
    const w = await weberMitAbwesenheiten();
    const silvester = await genehmigt(w, w.sandra, { von: "2026-12-31", bis: "2026-12-31" });
    const neujahr = await angelegt(
      antrag(w.sandra, { art: "urlaub", von: "2027-01-04", bis: "2027-01-04" }),
    );
    // Monday 4 January 2027: the current year is 2027, 2026 is asked for
    w.server.stelleUhr(um("2027-01-04T09:00:00+01:00"));
    expect(await ids(w.sandra, "jahr=2026")).toEqual([silvester]);
    // without a year: from 1 January of the current year, the request of January included
    const jetzt = await liste(w.sandra);
    expect(jetzt.jahr).toBe(2027);
    expect((jetzt.abwesenheiten as Json[]).map((a) => a.abwesenheitId)).toEqual([neujahr]);
    expect(jetzt.urlaub).toMatchObject({ jahr: 2027, genommenHalbtage: 0, beantragtHalbtage: 2 });
  });

  it("takes the current year in Berlin, around midnight of 31 December", async () => {
    const w = await weberMitAbwesenheiten();
    const januar = await angelegt(
      antrag(w.sandra, { art: "urlaub", von: "2028-01-10", bis: "2028-01-10" }),
    );
    // 23:30 on 31 December 2026 in Berlin, already 2027 nowhere east of it but still 2026 here
    w.server.stelleUhr(um("2026-12-31T23:30:00+01:00"));
    expect((await liste(w.sandra)).jahr).toBe(2026);
    expect(await ids(w.sandra)).toEqual([januar]);
    // 00:30 on 1 January 2027 in Berlin, still 31 December in UTC
    w.server.stelleUhr(um("2027-01-01T00:30:00+01:00"));
    expect((await liste(w.sandra)).jahr).toBe(2027);
    expect(await ids(w.sandra)).toEqual([januar]);
  });
});
