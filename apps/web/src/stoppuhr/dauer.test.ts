import { describe, expect, it } from "vitest";
import { beginnVorschlag, dauerAus, endeNachDauer } from "./dauer.ts";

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
