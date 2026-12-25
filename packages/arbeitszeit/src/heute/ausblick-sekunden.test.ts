import { expect, it } from "vitest";
import type { Stempelart } from "../arbeitstag/stempelungen.ts";
import { naechstePause } from "./index.ts";

const um = (zeit: string) => Date.parse(`2026-11-10T${zeit}+01:00`);

/** Kommen at 7:00 and two breaks from 9:00 and 11:00, starting and ending on these seconds */
const naechste = (beginn: string, ende: string) => {
  const stempel: [Stempelart, string][] = [
    ["kommen", "07:00:00"],
    ["pause_beginn", `09:00:${beginn}`],
    ["pause_ende", `09:15:${ende}`],
    ["pause_beginn", `11:00:${beginn}`],
    ["pause_ende", `11:15:${ende}`],
  ];
  return naechstePause(
    stempel.map(([art, zeit]) => ({ art, zeitpunkt: um(zeit) })),
    um("12:30:00"),
  );
};

// 30 minutes are taken: what is owed next are 15 more, before nine hours
it("announces the same break after two of 15:10 as after two of 15:00", () => {
  const voll = naechste("00", "00");
  const sekunden = naechste("40", "50");
  expect(voll?.minuten).toBe(15);
  expect(sekunden?.minuten).toBe(15);
  expect(Number.isInteger(sekunden?.inMinuten)).toBe(true);
  expect(Math.abs((sekunden?.inMinuten ?? 0) - (voll?.inMinuten ?? 0))).toBeLessThan(5);
});
