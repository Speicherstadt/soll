import { expect, it } from "vitest";
import { zeilenDesMonats } from "./zeilen.ts";

it("deducts the automatic break from the row as the month's sum does", () => {
  // 7:30 without a break, pausenabzug on: 30 min deducted (§ 4 ArbZG), Ist 7:00
  const [zeile] = zeilenDesMonats(
    [
      {
        tag: "2026-10-08",
        stempel: [
          ["kommen", Date.parse("2026-10-08T08:00:00+02:00")],
          ["gehen", Date.parse("2026-10-08T15:30:00+02:00")],
        ],
        modellMinuten: 480,
        pausenabzug: true,
      },
    ],
    [],
    [],
    Date.parse("2026-11-20T09:00:00+01:00"),
    [{ tag: "2026-10-08", sollMinuten: 480, feiertag: null, gutschriftMinuten: 0 }],
  );
  expect(zeile?.arbeitsMinuten).toBe(420);
});

it("adds the automatic break to the row's Pause, as the time sheet does", () => {
  // 8:00 to 16:00 with 15 min stamped, 30 needed (§ 4 ArbZG): 15 deducted
  const um = (zeit: string) => Date.parse(`2026-10-08T${zeit}:00+02:00`);
  const [zeile] = zeilenDesMonats(
    [
      {
        tag: "2026-10-08",
        stempel: [
          ["kommen", um("08:00")],
          ["pause_beginn", um("12:00")],
          ["pause_ende", um("12:15")],
          ["gehen", um("16:00")],
        ],
        modellMinuten: 480,
        pausenabzug: true,
      },
    ],
    [],
    [],
    Date.parse("2026-11-20T09:00:00+01:00"),
    [{ tag: "2026-10-08", sollMinuten: 480, feiertag: null, gutschriftMinuten: 0 }],
  );
  expect([zeile?.pauseMinuten, zeile?.arbeitsMinuten]).toEqual([30, 450]);
});
