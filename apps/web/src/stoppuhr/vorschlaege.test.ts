import { describe, expect, it } from "vitest";
import { notizVorschlaege } from "./vorschlaege.ts";

const n = (notiz: string, projektId: string | null = "bad") => ({ notiz, projektId });

describe("notizVorschlaege", () => {
  it("proposes the notes that contain the text, whatever its case", () => {
    const notizen = [n("Vorwand montiert"), n("Fliesen gelegt"), n("Neue VORWAND geplant")];
    expect(notizVorschlaege(notizen, "bad", " vorw ")).toEqual([
      "Vorwand montiert",
      "Neue VORWAND geplant",
    ]);
  });

  it("puts the notes of the chosen order first, then the others, each once", () => {
    const notizen = [n("Abfahrt", null), n("Abnahme", "dach"), n("Abnahme"), n("Abdichtung")];
    expect(notizVorschlaege(notizen, "bad", "ab")).toEqual(["Abnahme", "Abdichtung", "Abfahrt"]);
    expect(notizVorschlaege(notizen, null, "ab")).toEqual(["Abfahrt", "Abnahme", "Abdichtung"]);
  });

  it("proposes five at most, nothing for an empty field and not the text itself", () => {
    const viele = ["A1", "A2", "A3", "A4", "A5", "A6"].map((notiz) => n(notiz));
    expect(notizVorschlaege(viele, "bad", "a")).toEqual(["A1", "A2", "A3", "A4", "A5"]);
    expect(notizVorschlaege(viele, "bad", "  ")).toEqual([]);
    expect(notizVorschlaege(viele, "bad", "A1")).toEqual([]);
  });
});
