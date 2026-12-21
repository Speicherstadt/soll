import { describe, expect, it } from "vitest";
import { saldoText, saldoTon, vormonat, zeilenDesMonats } from "./zeilen.ts";

const ms = (text: string) => Date.parse(text);

describe("zeilenDesMonats", () => {
  it("reads first and last stamp, break and work of each day, with its findings", () => {
    const befund = {
      regel: "R-04",
      norm: "§ 4 ArbZG",
      schwere: "verstoss" as const,
      art: "ohne_pause",
      tage: ["2026-10-31"],
    };
    const zeilen = zeilenDesMonats(
      [
        {
          tag: "2026-10-06",
          stempel: [
            ["kommen", ms("2026-10-06T08:00:00+02:00")],
            ["pause_beginn", ms("2026-10-06T12:00:00+02:00")],
            ["pause_ende", ms("2026-10-06T12:30:00+02:00")],
            ["gehen", ms("2026-10-06T16:30:00+02:00")],
          ],
          modellMinuten: 480,
        },
        {
          tag: "2026-10-07",
          stempel: [],
          modellMinuten: null,
          abwesenheiten: [{ art: "urlaub", halb: true }],
        },
        {
          tag: "2026-10-31",
          stempel: [
            ["kommen", ms("2026-10-31T20:00:00+01:00")],
            ["gehen", ms("2026-11-01T04:00:00+01:00")],
          ],
          modellMinuten: 0,
        },
      ],
      [befund],
      ["2026-10-06"],
      ms("2026-11-20T09:00:00+01:00"),
      [
        { tag: "2026-10-06", sollMinuten: 480, feiertag: null, gutschriftMinuten: 0 },
        { tag: "2026-10-07", sollMinuten: null, feiertag: null, gutschriftMinuten: 0 },
        { tag: "2026-10-31", sollMinuten: 0, feiertag: null, gutschriftMinuten: 0 },
      ],
    );
    expect(zeilen[0]).toEqual({
      tag: "2026-10-06",
      beginn: ms("2026-10-06T08:00:00+02:00"),
      ende: ms("2026-10-06T16:30:00+02:00"),
      pauseMinuten: 30,
      arbeitsMinuten: 480,
      sollMinuten: 480,
      sollAusPlan: false,
      feiertag: null,
      gutschriftMinuten: 0,
      befunde: [],
      geaendert: true,
      abwesenheiten: [],
    });
    expect(zeilen[1]).toMatchObject({
      beginn: null,
      ende: null,
      sollMinuten: null,
      sollAusPlan: false,
      geaendert: false,
      abwesenheiten: [{ art: "urlaub", halb: true }],
    });
    expect(zeilen[2]).toMatchObject({ arbeitsMinuten: 480, befunde: [befund] });
  });

  it("marks sollAusPlan on a day of the plan, with the Soll the server counts", () => {
    const [zeile] = zeilenDesMonats(
      [{ tag: "2026-10-10", stempel: [], modellMinuten: 0, planMinuten: 360 }],
      [],
      [],
      ms("2026-11-20T09:00:00+01:00"),
      [{ tag: "2026-10-10", sollMinuten: 360, feiertag: null, gutschriftMinuten: 0 }],
    );
    expect(zeile).toMatchObject({ sollMinuten: 360, sollAusPlan: true });
  });

  it("takes Soll, holiday and credit of each day by R-33, not the model's minutes (#183)", () => {
    const [himmelfahrt, urlaub] = zeilenDesMonats(
      [
        { tag: "2026-05-14", stempel: [], modellMinuten: 480 },
        { tag: "2026-05-15", stempel: [], modellMinuten: 480, abwesenheiten: [{ art: "urlaub" }] },
      ],
      [],
      [],
      ms("2026-06-01T09:00:00+02:00"),
      [
        {
          tag: "2026-05-14",
          sollMinuten: 0,
          feiertag: "Christi Himmelfahrt",
          gutschriftMinuten: 0,
        },
        { tag: "2026-05-15", sollMinuten: 480, feiertag: null, gutschriftMinuten: 480 },
      ],
    );
    expect(himmelfahrt).toMatchObject({ sollMinuten: 0, feiertag: "Christi Himmelfahrt" });
    expect(urlaub).toMatchObject({ sollMinuten: 480, gutschriftMinuten: 480 });
  });
});

describe("vormonat and saldoText", () => {
  it("takes the month before the running one in Berlin, also over the new year", () => {
    expect(vormonat(ms("2026-11-20T09:00:00+01:00"))).toBe("2026-10");
    expect(vormonat(ms("2026-12-31T23:30:00Z"))).toBe("2026-12");
    expect(vormonat(ms("2026-01-15T12:00:00Z"))).toBe("2025-12");
  });

  it("writes the balance with its sign", () => {
    expect(saldoText(208)).toBe("+3:28");
    expect(saldoText(-15)).toBe("-0:15");
    expect(saldoText(0)).toBe("+0:00");
  });

  it("keeps negative and zero flextime balances neutral instead of danger", () => {
    expect(saldoTon(45)).toBe("success");
    expect(saldoTon(0)).toBe("default");
    expect(saldoTon(-30)).toBe("default");
  });
});
