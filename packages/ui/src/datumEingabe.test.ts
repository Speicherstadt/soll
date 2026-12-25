import { describe, expect, test } from "vitest";
import { datumLesen, datumPlatzhalter } from "./datumEingabe.ts";
import { datumAnzeigen } from "./pickerDaten.ts";

const SPRACHEN = ["de", "en", "tr", "pl", "uk", "ar"];

describe("the placeholder of a date field", () => {
  test("names the order of the language in its own letters", () => {
    expect(datumPlatzhalter("de")).toBe("TT.MM.JJJJ");
    expect(datumPlatzhalter("en")).toBe("MM/DD/YYYY");
    expect(datumPlatzhalter("tr")).toBe("GG.AA.YYYY");
    expect(datumPlatzhalter("pl")).toBe("DD.MM.RRRR");
    expect(datumPlatzhalter("uk")).toBe("ДД.ММ.РРРР");
  });

  test("spells the parts out in a script without capitals, day first from the left as typed", () => {
    expect(datumPlatzhalter("ar").replaceAll("\u200e", "")).toBe("يوم/الشهر/السنة");
  });
});

describe("a typed date", () => {
  test.each(SPRACHEN)("in the form the field shows and promises (%s)", (sprache) => {
    expect(datumLesen(datumAnzeigen("2026-12-24", sprache), sprache)).toBe("2026-12-24");
    expect(datumLesen(datumAnzeigen("2026-03-04", sprache), sprache)).toBe("2026-03-04");
  });

  test("ISO in every language, German with dots too, single digits and spaces", () => {
    for (const sprache of SPRACHEN) {
      expect(datumLesen("2026-12-24", sprache)).toBe("2026-12-24");
      expect(datumLesen("4.3.2026", sprache)).toBe("2026-03-04");
      expect(datumLesen(" 04. 03. 2026 ", sprache)).toBe("2026-03-04");
    }
  });

  test("eight digits in the order of the language: number pads have no separator", () => {
    expect(datumLesen("24122026", "de")).toBe("2026-12-24");
    expect(datumLesen("12242026", "en")).toBe("2026-12-24");
  });

  test("Arabic digits", () => {
    expect(datumLesen("٢٤/١٢/٢٠٢٦", "ar")).toBe("2026-12-24");
  });

  test("nothing half typed, no short year and no day that does not exist", () => {
    for (const text of ["", "2", "24.12.", "24.12.26", "31.02.2026", "24.13.2026", "2026-02-30"])
      expect(datumLesen(text, "de"), text).toBeNull();
    // month first in English: there is no month 24
    expect(datumLesen("24/12/2026", "en")).toBeNull();
  });
});
