import { expect, it } from "vitest";
import { arbeitstage } from "../arbeitstag/arbeitstag.ts";
import type { Stempelart } from "../arbeitstag/stempelungen.ts";
import { jugendBefunde } from "../pruefung-jugend/index.ts";
import { ruhepausen } from "./ruhepausen.ts";

const JETZT = Date.parse("2026-12-01T00:00:00Z");
const tage = (st: [Stempelart, string][]) => {
  const e = arbeitstage(
    st.map(([art, z]) => ({ art, zeitpunkt: Date.parse(`2026-11-10T${z}Z`) })),
    JETZT,
  );
  if (!e.ok) throw new Error(e.grund);
  return e.wert;
};

it("counts two breaks of 15:10 as the 30 minutes owed (§ 4 Satz 2 ArbZG)", () => {
  const t = tage([
    ["kommen", "07:00:00"],
    ["pause_beginn", "10:00:40"],
    ["pause_ende", "10:15:50"],
    ["pause_beginn", "13:00:40"],
    ["pause_ende", "13:15:50"],
    ["gehen", "15:00:00"],
  ]);
  expect(ruhepausen(t).befunde).toEqual([]);
});

it("ends a block of work with a break of 15:10 (§ 4 Satz 3 ArbZG)", () => {
  const t = tage([
    ["kommen", "07:00:00"],
    ["pause_beginn", "11:00:40"],
    ["pause_ende", "11:15:50"],
    ["pause_beginn", "14:00:00"],
    ["pause_ende", "14:30:00"],
    ["gehen", "15:00:00"],
  ]);
  expect(ruhepausen(t).befunde).toEqual([]);
});

it("takes 60:10 as the hour a young person is owed (§ 11 JArbSchG)", () => {
  const t = tage([
    ["kommen", "07:00:00"],
    ["pause_beginn", "11:00:40"],
    ["pause_ende", "12:00:50"],
    ["gehen", "15:30:00"],
  ]);
  expect(
    jugendBefunde(t, {
      geburtsdatum: "2009-06-01",
      standort: { land: "HH" } as never,
    }).befunde.filter((b) => b.norm.includes("11")),
  ).toEqual([]);
});

it("measures a break after work merged within a minute from the last stamp", () => {
  const t = tage([
    ["kommen", "07:00:00"],
    ["pause_beginn", "10:00:10"],
    ["pause_ende", "10:00:40"],
    ["pause_beginn", "12:30:30"],
    ["pause_ende", "13:00:00"],
    ["gehen", "15:00:00"],
  ]);
  expect(ruhepausen(t).befunde).toMatchObject([{ art: "pause_fehlt", pausenMinuten: 29 }]);
});
