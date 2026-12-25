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

it("owes no break for 5:49:50 of work with a break of 15:10", () => {
  expect(
    ruhepausen(
      tage([
        ["kommen", "07:00:00"],
        ["pause_beginn", "10:00:40"],
        ["pause_ende", "10:15:50"],
        ["gehen", "13:05:00"],
      ]),
    ).befunde,
  ).toEqual([]);
});

it("owes 30 minutes for 8:49:40 of work with two breaks of 15:10", () => {
  expect(
    ruhepausen(
      tage([
        ["kommen", "07:00:00"],
        ["pause_beginn", "10:00:40"],
        ["pause_ende", "10:15:50"],
        ["pause_beginn", "13:00:40"],
        ["pause_ende", "13:15:50"],
        ["gehen", "16:20:00"],
      ]),
    ).befunde,
  ).toEqual([]);
});

it("owes a young person no break for 4:19:50 of work", () => {
  expect(
    jugendBefunde(
      tage([
        ["kommen", "07:00:00"],
        ["pause_beginn", "09:00:40"],
        ["pause_ende", "09:15:50"],
        ["gehen", "11:35:00"],
      ]),
      { geburtsdatum: "2009-06-01", standort: { land: "HH" } as never },
    ).befunde.filter((b) => b.norm.includes("§ 11 ")),
  ).toEqual([]);
});

it("finds nothing for the same lengths on whole minutes", () => {
  expect(
    ruhepausen(
      tage([
        ["kommen", "07:00:00"],
        ["pause_beginn", "10:00:00"],
        ["pause_ende", "10:15:00"],
        ["gehen", "13:05:00"],
      ]),
    ).befunde,
  ).toEqual([]);
  expect(
    ruhepausen(
      tage([
        ["kommen", "07:00:00"],
        ["pause_beginn", "10:00:00"],
        ["pause_ende", "10:15:00"],
        ["pause_beginn", "13:00:00"],
        ["pause_ende", "13:15:00"],
        ["gehen", "16:20:00"],
      ]),
    ).befunde,
  ).toEqual([]);
});

it("goes on with the block over breaks under 15 minutes", () => {
  const t = tage([
    ["kommen", "06:00:00"],
    ["pause_beginn", "08:00:40"],
    ["pause_ende", "08:14:30"],
    ["pause_beginn", "10:00:00"],
    ["pause_ende", "10:10:00"],
    ["pause_beginn", "12:30:00"],
    ["pause_ende", "13:00:00"],
    ["gehen", "14:00:00"],
  ]);
  expect(ruhepausen(t).befunde.map((b) => b.art)).toEqual(["ohne_pause"]);
});
