import type { Abwesenheit } from "@soll/arbeitszeit";
import { expect, it } from "vitest";
import { neutraleTage } from "./lesen.ts";

it("takes whole days of leave and sickness as neutral, no half day and no overtime taken off", () => {
  const tage = [
    { tag: "2026-11-02", art: "urlaub" },
    { tag: "2026-11-03", art: "krank" },
    { tag: "2026-11-04", art: "urlaub", halb: true },
    { tag: "2026-11-05", art: "ueberstundenabbau" },
  ] as Abwesenheit[];
  expect([...neutraleTage(tage)]).toEqual(["2026-11-02", "2026-11-03"]);
});
