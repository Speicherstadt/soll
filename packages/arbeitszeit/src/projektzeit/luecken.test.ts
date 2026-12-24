import { describe, expect, it } from "vitest";
import { gehen, kommen, pause, SPAETER, um, weiter } from "../arbeitstag/testhilfen.ts";
import { projektzeitLuecken } from "./luecken.ts";

// 20.11.2026, a Friday in winter time (+01:00)
const TAG = "2026-11-20";
const h = (zeit: string, tag = TAG) => um(`${tag}T${zeit}+01:00`);
const buchung = (beginn: string, ende: string | null) => ({
  beginn: h(beginn),
  ende: ende === null ? null : h(ende),
});
const schicht = [
  kommen(`${TAG}T07:00:00+01:00`),
  pause(`${TAG}T12:00:00+01:00`),
  weiter(`${TAG}T12:30:00+01:00`),
  gehen(`${TAG}T15:15:00+01:00`),
];
const luecke = (beginn: string, ende: string, minuten: number) => ({
  beginn: h(beginn),
  ende: h(ende),
  minuten,
});

describe("projektzeitLuecken", () => {
  it("names the working time no booking covers, without the break", () => {
    expect(
      projektzeitLuecken(schicht, SPAETER, TAG, [
        buchung("07:00", "10:15"),
        buchung("11:00", "12:00"),
        buchung("12:30", "13:30"),
      ]),
    ).toEqual([luecke("10:15", "11:00", 45), luecke("13:30", "15:15", 105)]);
  });

  it("is the whole working time without a booking, and nothing without a stamp", () => {
    expect(projektzeitLuecken(schicht, SPAETER, TAG, [])).toEqual([
      luecke("07:00", "12:00", 300),
      luecke("12:30", "15:15", 165),
    ]);
    expect(projektzeitLuecken([], SPAETER, TAG, [buchung("08:00", "09:00")])).toEqual([]);
    expect(projektzeitLuecken(schicht, SPAETER, "2026-11-19", [])).toEqual([]);
  });

  it("takes bookings that reach over the shift or the break, in any order", () => {
    expect(
      projektzeitLuecken(schicht, SPAETER, TAG, [
        buchung("14:00", "18:00"),
        buchung("06:00", "08:00"),
        buchung("11:00", "13:00"),
      ]),
    ).toEqual([luecke("08:00", "11:00", 180), luecke("13:00", "14:00", 60)]);
  });

  it("shows gaps from 5 minutes on", () => {
    expect(
      projektzeitLuecken(schicht, SPAETER, TAG, [
        buchung("07:04", "10:00"),
        buchung("10:05", "12:00"),
        buchung("12:30", "15:15"),
      ]),
    ).toEqual([luecke("10:00", "10:05", 5)]);
  });

  it("counts an interruption under 15 minutes as working time, as the day does (R-04)", () => {
    const kurz = [
      kommen(`${TAG}T07:00:00+01:00`),
      pause(`${TAG}T09:00:00+01:00`),
      weiter(`${TAG}T09:10:00+01:00`),
      gehen(`${TAG}T11:00:00+01:00`),
    ];
    expect(projektzeitLuecken(kurz, SPAETER, TAG, [])).toEqual([luecke("07:00", "11:00", 240)]);
  });

  it("ends with the last full minute while the shift runs, and never after now", () => {
    const laufend = [kommen(`${TAG}T07:00:00+01:00`)];
    const jetzt = h("09:30") + 40_000;
    expect(projektzeitLuecken(laufend, jetzt, TAG, [buchung("07:00", "08:00")])).toEqual([
      luecke("08:00", "09:30", 90),
    ]);
    // Gehen counts its begun minute for the person; a booking may not end in the future
    const gegangen = [...laufend, gehen(`${TAG}T09:30:20+01:00`)];
    expect(projektzeitLuecken(gegangen, jetzt, TAG, [buchung("07:00", "08:00")])).toEqual([
      luecke("08:00", "09:30", 90),
    ]);
  });

  it("does not count on a break that runs or a Gehen long overdue", () => {
    const inPause = [kommen(`${TAG}T07:00:00+01:00`), pause(`${TAG}T09:00:00+01:00`)];
    expect(projektzeitLuecken(inPause, h("10:00"), TAG, [])).toEqual([
      luecke("07:00", "09:00", 120),
    ]);
    expect(projektzeitLuecken([kommen(`${TAG}T07:00:00+01:00`)], SPAETER, TAG, [])).toEqual([]);
  });

  it("takes a running booking up to now", () => {
    const laufend = [kommen(`${TAG}T07:00:00+01:00`)];
    expect(projektzeitLuecken(laufend, h("09:30"), TAG, [buchung("08:00", null)])).toEqual([
      luecke("07:00", "08:00", 60),
    ]);
  });

  it("keeps a night shift on the day it begins, past midnight too", () => {
    const nacht = [kommen("2026-11-20T22:00:00+01:00"), gehen("2026-11-21T06:00:00+01:00")];
    const bisEins = [{ beginn: h("22:00"), ende: h("01:00", "2026-11-21") }];
    expect(projektzeitLuecken(nacht, SPAETER, TAG, bisEins)).toEqual([
      { beginn: h("01:00", "2026-11-21"), ende: h("06:00", "2026-11-21"), minuten: 300 },
    ]);
    expect(projektzeitLuecken(nacht, SPAETER, "2026-11-21", bisEins)).toEqual([]);
  });

  it("counts the real minutes of the nights the clock changes", () => {
    // 25.10.2026: 3:00 becomes 2:00, so 0:00 to 6:00 are 7 hours
    const herbst = [kommen("2026-10-25T00:00:00+02:00"), gehen("2026-10-25T06:00:00+01:00")];
    expect(projektzeitLuecken(herbst, SPAETER, "2026-10-25", [])).toMatchObject([{ minuten: 420 }]);
    // 28.03.2027: 2:00 becomes 3:00, so 0:00 to 6:00 are 5 hours
    const fruehling = [kommen("2027-03-28T00:00:00+01:00"), gehen("2027-03-28T06:00:00+02:00")];
    expect(projektzeitLuecken(fruehling, SPAETER, "2027-03-28", [])).toMatchObject([
      { minuten: 300 },
    ]);
  });

  it("has no gap once only the break deducted by the model is missing", () => {
    const ohnePause = [kommen(`${TAG}T07:00:00+01:00`), gehen(`${TAG}T15:00:00+01:00`)];
    const bisHalbDrei = [buchung("07:00", "14:30")];
    expect(projektzeitLuecken(ohnePause, SPAETER, TAG, bisHalbDrei, 30)).toEqual([]);
    expect(projektzeitLuecken(ohnePause, SPAETER, TAG, bisHalbDrei)).toEqual([
      luecke("14:30", "15:00", 30),
    ]);
    expect(projektzeitLuecken(ohnePause, SPAETER, TAG, [buchung("07:00", "13:00")], 30)).toEqual([
      luecke("13:00", "15:00", 120),
    ]);
  });

  it("does not offer the deducted break because of minutes too few to be a gap", () => {
    const ohnePause = [kommen(`${TAG}T07:00:00+01:00`), gehen(`${TAG}T15:30:00+01:00`)];
    // the stopwatch started 3 minutes after Kommen and stopped 2 before Gehen: noise, no gaps
    expect(
      projektzeitLuecken(
        ohnePause,
        SPAETER,
        TAG,
        [buchung("07:03", "12:00"), buchung("12:30", "15:28")],
        30,
      ),
    ).toEqual([]);
  });
});
