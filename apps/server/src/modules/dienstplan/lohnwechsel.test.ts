import type { Lohnmodell } from "@soll/export";
import { expect, it } from "vitest";
import { lohnWechseltIm } from "./pruefung.ts";

const ab = (tag: string, wechsel: Partial<Lohnmodell> = {}) =>
  ({ ab: tag, lohnArt: "stunde", lohnCent: 1_500, minijob: false, ...wechsel }) as Lohnmodell;

it.each([{ lohnArt: "monat" }, { lohnCent: 1_600 }, { minijob: true }] as const)(
  "sees a wage that changes within the month: %o",
  (wechsel) => {
    const modelle = [ab("2026-01-01"), ab("2026-11-23", wechsel)];
    expect(lohnWechseltIm(modelle, "2026-11")).toBe(true);
    expect(lohnWechseltIm(modelle, "2026-10")).toBe(false);
    expect(lohnWechseltIm(modelle, "2026-12")).toBe(false);
    expect(lohnWechseltIm(modelle.slice(1), "2026-11")).toBe(false);
  },
);
