import type { BudgetZeile } from "@soll/arbeitszeit";
import { describe, expect, it } from "vitest";
import type { Kunde, Projekt, Taetigkeit } from "./typen.ts";
import { budgetProzent, projekteUebersichtDaten } from "./uebersichtDaten.ts";

const extern = { externId: null, externQuelle: null, importId: null };

const projekt = (
  teil: Pick<Projekt, "projektId" | "name" | "archiviertAm" | "budget">,
): Projekt => ({
  ...extern,
  betriebId: "b1",
  kundeId: "k1",
  nummer: "",
  budgetMinuten: 600,
  warnungProzent: 80,
  farbe: null,
  farbwert: null,
  angelegtAm: 0,
  ...teil,
});

const kunde = (teil: Pick<Kunde, "kundeId" | "name" | "archiviertAm">): Kunde => ({
  ...extern,
  betriebId: "b1",
  nummer: "",
  angelegtAm: 0,
  ...teil,
});

const taetigkeit = (
  teil: Pick<Taetigkeit, "taetigkeitId" | "name" | "abrechenbar" | "fest" | "archiviertAm">,
): Taetigkeit => ({ ...extern, ...teil });

describe("projekteUebersichtDaten", () => {
  it("zaehlt aktive Auftraege, Budget-Summen, Top-Kunden und Taetigkeiten", () => {
    const daten = projekteUebersichtDaten({
      projekte: [
        projekt({
          projektId: "p1",
          name: "Elbhof",
          archiviertAm: null,
          budget: [{ art: "minuten", verbraucht: 500, budget: 600, rest: 100, stufe: "warnung" }],
        }),
        projekt({
          projektId: "p2",
          name: "Alt",
          archiviertAm: 12345,
          budget: [
            { art: "minuten", verbraucht: 700, budget: 600, rest: -100, stufe: "aufgebraucht" },
          ],
        }),
      ],
      kunden: [
        kunde({ kundeId: "k1", name: "K1", archiviertAm: null }),
        kunde({ kundeId: "k2", name: "K2", archiviertAm: 999 }),
      ],
      taetigkeiten: [
        taetigkeit({
          taetigkeitId: "t1",
          name: "Montage",
          abrechenbar: true,
          fest: false,
          archiviertAm: null,
        }),
        taetigkeit({
          taetigkeitId: "t2",
          name: "Intern",
          abrechenbar: false,
          fest: true,
          archiviertAm: null,
        }),
        taetigkeit({
          taetigkeitId: "t3",
          name: "Alt",
          abrechenbar: true,
          fest: false,
          archiviertAm: 555,
        }),
      ],
    });

    expect(daten).toEqual({
      aktiveAuftraege: 1,
      budgetWarnungen: 1,
      budgetVerbrauchtMinuten: 500,
      budgetGesamtMinuten: 600,
      budgetAnteilProzent: 83,
      budgetStufe: "warnung",
      aktiveKunden: 1,
      topKunden: [{ kundeId: "k1", name: "K1", auftraege: 1 }],
      aktiveTaetigkeiten: 2,
      abrechenbareTaetigkeiten: 1,
      abrechenbarProzent: 50,
      ersteTaetigkeiten: [
        expect.objectContaining({ taetigkeitId: "t1", name: "Montage" }),
        expect.objectContaining({ taetigkeitId: "t2", fest: true }),
      ],
    });
  });
});

describe("the budget ring", () => {
  const stand = (
    ...budgets: [verbraucht: number, budget: number, stufe: BudgetZeile["stufe"]][]
  ) => {
    const daten = projekteUebersichtDaten({
      projekte: budgets.map(([verbraucht, budget, stufe], i) =>
        projekt({
          projektId: `p${i}`,
          name: "Elbhof",
          archiviertAm: null,
          budget: [{ art: "minuten", verbraucht, budget, rest: budget - verbraucht, stufe }],
        }),
      ),
      kunden: [],
      taetigkeiten: [],
    });
    return [daten.budgetAnteilProzent, daten.budgetStufe];
  };

  it("tells the share above 100 % as it is, used up (#216)", () => {
    expect(stand([789 * 60, 500 * 60, "aufgebraucht"])).toEqual([158, "aufgebraucht"]);
    expect(stand([600, 600, "aufgebraucht"])).toEqual([100, "aufgebraucht"]);
  });

  it("is a warning while one order warns or is used up and hours are left in total", () => {
    expect(stand([700, 600, "aufgebraucht"], [0, 600, "ok"])).toEqual([58, "warnung"]);
    expect(stand([500, 600, "warnung"])).toEqual([83, "warnung"]);
    expect(stand([60, 600, "ok"])).toEqual([10, "ok"]);
  });
});

describe("budgetProzent", () => {
  it("klemmt Werte sauber zwischen 0 und 100 und behandelt budget=0 ohne NaN", () => {
    expect(
      budgetProzent({ art: "minuten", verbraucht: 480, budget: 600, rest: 120, stufe: "warnung" }),
    ).toBe(80);
    expect(
      budgetProzent({
        art: "minuten",
        verbraucht: 900,
        budget: 600,
        rest: -300,
        stufe: "aufgebraucht",
      }),
    ).toBe(100);
    expect(
      budgetProzent({ art: "minuten", verbraucht: 100, budget: 0, rest: -100, stufe: "ok" }),
    ).toBe(0);
  });
});
