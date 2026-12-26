import { describe, expect, it } from "vitest";
import { gutschrift, gutschriften } from "./abwesenheit.ts";

const tag = "2026-10-09";

describe("gutschriften", () => {
  it("credits each absence with the Soll it covers, together never more than the Soll", () => {
    const liste = [
      { tag, art: "urlaub", halb: true },
      { tag, art: "krank", halb: true },
    ] as const;
    expect(gutschriften(liste, 485)).toEqual([
      { art: "urlaub", minuten: 243 },
      { art: "krank", minuten: 242 },
    ]);
    expect(gutschrift(liste, 485)).toBe(485);
  });

  it("credits nothing for taking off overtime or on a day without Soll", () => {
    expect(gutschriften([{ tag, art: "ueberstundenabbau" }], 480)).toEqual([]);
    expect(gutschriften([{ tag, art: "urlaub" }], 0)).toEqual([]);
  });
});
