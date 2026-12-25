import { describe, expect, it } from "vitest";
import { arbeitstage } from "../arbeitstag/arbeitstag.ts";
import type { Stempelart } from "../arbeitstag/stempelungen.ts";
import { ruhepausen } from "./ruhepausen.ts";
import { ruhezeit } from "./ruhezeit.ts";

const JETZT = Date.parse("2026-12-01T00:00:00Z");

/** Working days from stamps on 10 and 11 November 2026, given with seconds (UTC) */
const tageAus = (stempel: [Stempelart, string][]) => {
  const ergebnis = arbeitstage(
    stempel.map(([art, zeit]) => ({ art, zeitpunkt: Date.parse(`2026-11-${zeit}Z`) })),
    JETZT,
  );
  if (!ergebnis.ok) throw new Error("invalid stamps");
  return ergebnis.wert;
};

/** 07:00 to 15:30 with a break that begins at 11:00:40 */
const mitPauseBis = (ende: string) =>
  tageAus([
    ["kommen", "10T07:00:00"],
    ["pause_beginn", "10T11:00:40"],
    ["pause_ende", ende],
    ["gehen", "10T15:30:00"],
  ]);

/** A shift that ends at 19:00:40 and the next from `kommen` on */
const mitRuheBis = (kommen: string) =>
  tageAus([
    ["kommen", "10T14:00:00"],
    ["gehen", "10T19:00:40"],
    ["kommen", kommen],
    ["gehen", "11T11:00:00"],
  ]);

describe("breaks and rests are measured to the second", () => {
  it("R-04: a break of 30:10 is enough, one of 29:50 is not", () => {
    expect(ruhepausen(mitPauseBis("10T11:30:50")).befunde).toEqual([]);
    expect(ruhepausen(mitPauseBis("10T11:30:30")).befunde).toMatchObject([
      { art: "pause_fehlt", fehlt: 1 },
    ]);
  });

  it("R-05: a rest of 11:00:10 is enough, one of 10:59:50 is not", () => {
    expect(ruhezeit(mitRuheBis("11T06:00:50"), { jetzt: JETZT }).befunde).toEqual([]);
    expect(ruhezeit(mitRuheBis("11T06:00:30"), { jetzt: JETZT }).befunde).toHaveLength(1);
  });
});
