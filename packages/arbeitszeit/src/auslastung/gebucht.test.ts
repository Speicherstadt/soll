import { describe, expect, it } from "vitest";
import { gebuchtImMonat } from "./gebucht.ts";

const um = (zeit: string, tag: string) => Date.parse(`${tag}T${zeit}+01:00`);
const buchung = (tag: string, beginn: number, ende: number | null, abrechenbar = true) => ({
  nutzerId: "mara",
  tag,
  beginn,
  ende,
  abrechenbar,
});

describe("gebuchtImMonat (#146)", () => {
  it("splits the booked time into billable and internal, the share of what is booked", () => {
    expect(
      gebuchtImMonat({
        monat: "2026-11",
        jetzt: um("12:00", "2026-11-20"),
        buchungen: [
          buchung("2026-11-19", um("08:00", "2026-11-19"), um("10:00", "2026-11-19")),
          buchung("2026-11-19", um("10:00", "2026-11-19"), um("11:00", "2026-11-19"), false),
        ],
      }),
    ).toEqual({
      gebuchtMinuten: 180,
      abrechenbarMinuten: 120,
      internMinuten: 60,
      abrechenbarProzent: 67,
    });
  });

  it("has no share without a booking", () => {
    expect(
      gebuchtImMonat({ monat: "2026-11", jetzt: um("12:00", "2026-11-20"), buchungen: [] }),
    ).toEqual({
      gebuchtMinuten: 0,
      abrechenbarMinuten: 0,
      internMinuten: 0,
      abrechenbarProzent: null,
    });
  });

  it("counts a booking past the month's end whole, in the month of its working day", () => {
    const nacht = [buchung("2026-11-30", um("23:00", "2026-11-30"), um("01:30", "2026-12-01"))];
    const minutenIn = (monat: string) =>
      gebuchtImMonat({ monat, jetzt: um("12:00", "2026-12-02"), buchungen: nacht }).gebuchtMinuten;
    expect(minutenIn("2026-11")).toBe(150);
    expect(minutenIn("2026-12")).toBe(0);
  });

  it("counts a running booking up to now in whole minutes, only while its month runs", () => {
    const laeuft = [buchung("2026-11-30", um("22:00", "2026-11-30"), null)];
    const minutenUm = (jetzt: number) =>
      gebuchtImMonat({ monat: "2026-11", jetzt, buchungen: laeuft }).gebuchtMinuten;
    expect(minutenUm(um("23:30", "2026-11-30") + 59_000)).toBe(90);
    expect(minutenUm(um("00:30", "2026-12-01"))).toBe(0);
  });
});
