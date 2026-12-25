import { describe, expect, it } from "vitest";
import {
  beginnVorschlag,
  dauerAus,
  endeNachDauer,
  endetAmNaechstenTag,
  spanneAus,
  spanneStart,
} from "./dauer.ts";

describe("dauerAus", () => {
  it.each([
    ["2", 120],
    [" 2 ", 120],
    ["2:30", 150],
    ["0:05", 5],
    ["2,5", 150],
    ["2.5", 150],
    [",5", 30],
    ["1,33", 80],
    ["0,01", 1],
    ["1,008", 60],
    ["24", 1440],
    ["24:00", 1440],
    ["23:59", 1439],
  ])("reads %j as %i minutes", (text, minuten) => {
    expect(dauerAus(text)).toBe(minuten);
  });

  it.each([
    "",
    "0",
    "0:00",
    "0,005",
    "24:01",
    "24,1",
    "25",
    "90",
    "2:60",
    "2:5",
    "-1",
    "1h 30m",
    "2,",
    "2,5,1",
    "abc",
  ])("refuses %j", (text) => {
    expect(dauerAus(text)).toBeNull();
  });
});

/** An instant on the Berlin clock, written as UTC */
const utc = (text: string) => Date.parse(`${text}Z`);

describe("endeNachDauer", () => {
  it("adds the minutes to the begin and shows the end's clock", () => {
    expect(endeNachDauer("2026-11-20", "08:00", "2,5")).toEqual({
      beginn: utc("2026-11-20T07:00:00"),
      ende: utc("2026-11-20T09:30:00"),
      feld: "10:30",
      naechsterTag: false,
    });
  });

  it("names an end past midnight as the next day", () => {
    expect(endeNachDauer("2026-11-20", "22:00", "3")).toMatchObject({
      feld: "01:00",
      naechsterTag: true,
    });
    expect(endeNachDauer("2026-11-20", "08:00", "24")).toMatchObject({
      feld: "08:00",
      naechsterTag: true,
    });
  });

  it("counts real minutes across the change of the clock", () => {
    // autumn: 01:30 summer time plus two hours is 02:30 winter time
    const herbst = endeNachDauer("2026-10-25", "01:30", "2");
    expect(herbst?.ende).toBe((herbst?.beginn ?? 0) + 120 * 60_000);
    expect(herbst?.feld).toBe("02:30");
    // spring: 01:30 winter time plus two hours is 04:30 summer time
    const fruehling = endeNachDauer("2026-03-29", "01:30", "2");
    expect(fruehling?.ende).toBe((fruehling?.beginn ?? 0) + 120 * 60_000);
    expect(fruehling?.feld).toBe("04:30");
  });

  it("is null for a begin or a duration it cannot read", () => {
    expect(endeNachDauer("2026-11-20", "", "2")).toBeNull();
    expect(endeNachDauer("2026-11-20", "08:00", "2:75")).toBeNull();
    expect(endeNachDauer("", "08:00", "2")).toBeNull();
  });
});

describe("beginnVorschlag", () => {
  const buchung = (beginn: string, ende: string | null) => ({
    beginn: utc(beginn),
    ende: ende === null ? null : utc(ende),
  });

  it("proposes the end of the day's last finished booking", () => {
    expect(
      beginnVorschlag("2026-11-20", [
        buchung("2026-11-20T09:00:00", "2026-11-20T10:15:00"),
        buchung("2026-11-20T07:00:00", "2026-11-20T08:00:00"),
      ]),
    ).toBe("11:15");
  });

  it("proposes nothing without a finished booking ending that day", () => {
    expect(beginnVorschlag("2026-11-20", [])).toBe("");
    expect(beginnVorschlag("2026-11-20", [buchung("2026-11-20T09:00:00", null)])).toBe("");
    expect(
      beginnVorschlag("2026-11-20", [buchung("2026-11-20T21:00:00", "2026-11-20T23:30:00")]),
    ).toBe("");
  });
});

describe("spanneStart and spanneAus", () => {
  const formular = (felder: Record<string, string>) => {
    const daten = new FormData();
    for (const [name, wert] of Object.entries(felder)) daten.set(name, wert);
    return daten;
  };

  it("fills the fields with a gap, after midnight on the date it begins", () => {
    const luecke = { beginn: utc("2026-11-21T00:00:00"), ende: utc("2026-11-21T05:00:00") };
    expect(spanneStart(luecke)).toEqual({
      tag: "2026-11-21",
      beginn: "01:00",
      ende: "06:00",
      genau: luecke,
    });
  });

  it("books a gap in the hour that comes twice as it is, a time typed as the first one", () => {
    // 25.10.2026: 02:15 to 02:45 in winter time, the second time the clock shows them
    const luecke = { beginn: utc("2026-10-25T01:15:00"), ende: utc("2026-10-25T01:45:00") };
    const start = spanneStart(luecke);
    const felder = { datum: "2026-10-25", beginn: "02:15", ende: "02:45" };
    expect(spanneAus(formular(felder), false, start)).toEqual(luecke);
    expect(spanneAus(formular({ ...felder, ende: "02:40" }), false, start)).toEqual({
      beginn: utc("2026-10-25T00:15:00"),
      ende: utc("2026-10-25T00:40:00"),
    });
  });

  it("keeps a gap across the second 02:00 of October on its day, a typed end before is the next", () => {
    // 02:30 in summer time to 02:10 in winter time: 40 minutes of one night
    const start = spanneStart({
      beginn: utc("2026-10-25T00:30:00"),
      ende: utc("2026-10-25T01:10:00"),
    });
    expect(endetAmNaechstenTag(start, "2026-10-25", "02:30", "02:10")).toBe(false);
    expect(endetAmNaechstenTag(start, "2026-10-25", "02:30", "02:05")).toBe(true);
    const nacht = spanneStart({
      beginn: utc("2026-11-20T21:00:00"),
      ende: utc("2026-11-21T05:00:00"),
    });
    expect(endetAmNaechstenTag(nacht, "2026-11-20", "22:00", "06:00")).toBe(true);
  });
});
