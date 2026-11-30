import { plusTage, tageZwischen } from "@soll/arbeitszeit";
import { describe, expect, it } from "vitest";
import { PETERSEN } from "./index.ts";
import { csvVerschoben, tageBisVor, togglEintraegeVerschoben } from "./verschoben.ts";

describe("the fixtures' week moved near today", () => {
  it("lies within Toggl's 89 days and not in the future, on every day of four years", () => {
    for (let i = 0; i < 4 * 366; i++) {
      const heute = plusTage("2026-11-30", i);
      const tage = tageBisVor(heute);
      expect(tage % 7).toBe(0);
      expect(tageZwischen(plusTage("2026-09-01", tage), heute)).toBeGreaterThanOrEqual(7);
      expect(tageZwischen(plusTage("2026-09-01", tage), heute)).toBeLessThanOrEqual(34);
    }
  });

  it("keeps the time of day in Berlin across the clock change, like the CSV export", () => {
    // 2026-11-30: eight weeks on, from summer time (UTC+2) into winter time (UTC+1)
    const tage = tageBisVor("2026-11-30");
    expect(tage).toBe(56);
    const [erster, , , , , laufend] = togglEintraegeVerschoben(PETERSEN.toggl.time_entries, tage);
    expect(erster).toMatchObject({
      start: "2026-10-27T08:00:00+00:00",
      stop: "2026-10-27T10:30:00+00:00",
      duration: 9000,
    });
    expect(laufend).toMatchObject({
      start: "2026-10-30T08:00:00+00:00",
      stop: null,
      duration: -Date.parse("2026-10-30T08:00:00Z") / 1000,
    });
    expect(csvVerschoben("a,2026-09-01,09:00:00,2026-09-01,11:30:00,02:30:00", tage)).toBe(
      "a,2026-10-27,09:00:00,2026-10-27,11:30:00,02:30:00",
    );
  });
});
