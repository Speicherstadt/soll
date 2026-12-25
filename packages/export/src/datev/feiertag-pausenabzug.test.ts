import { expect, it } from "vitest";
import { lohnmonat } from "./lohnmonat.ts";
import { HAMBURG, monatsTage, stundenModell } from "./testdaten.ts";

// Freitag, 1.5.2026: Sandra arbeitet 8:00-16:00, Modell 8 h; die Pause gestempelt oder abgezogen
const summe = (pausenabzug: boolean, pause?: [string, string]) => {
  const modell = stundenModell(2_000, { pausenabzug });
  const e = lohnmonat({
    nutzerId: "sandra",
    monat: "2026-05",
    tage: monatsTage(
      "2026-05",
      modell.sollMinuten,
      [{ tag: "2026-05-01", von: "08:00", bis: "16:00", ...(pause ? { pause } : {}) }],
      "+02:00",
    ),
    gegeneintraege: [],
    modelle: [modell],
    standort: HAMBURG,
  });
  if (!e.ok) throw new Error(JSON.stringify(e.probleme));
  return e.wert.posten.reduce((s, p) => s + ("minuten" in p ? p.minuten : 0), 0);
};
it("bezahlt am Feiertag gleich viel, ob die Pause gestempelt oder automatisch abgezogen ist", () => {
  expect(summe(true)).toBe(summe(false, ["12:00", "12:30"]));
});

it("teilt einen Monatslohn ohne feste Stunden durch die bezahlte Zeit, ohne den Pausenabzug", () => {
  const zuschlag = (pausenabzug: boolean, pause?: [string, string]) => {
    const modell = {
      ...stundenModell(300_000, { pausenabzug }),
      lohnArt: "monat" as const,
      sollMinuten: [0, 0, 0, 0, 0, 0, 0],
      zuschlagssaetze: { sonntag: 50 },
    };
    const e = lohnmonat({
      nutzerId: "sandra",
      monat: "2026-05",
      tage: monatsTage(
        "2026-05",
        modell.sollMinuten,
        [
          { tag: "2026-05-04", von: "08:00", bis: "16:00", ...(pause ? { pause } : {}) },
          { tag: "2026-05-10", von: "08:00", bis: "12:00" },
        ],
        "+02:00",
      ),
      gegeneintraege: [],
      modelle: [modell],
      standort: HAMBURG,
    });
    if (!e.ok) throw new Error(JSON.stringify(e.probleme));
    return e.wert.posten.filter((p) => "cent" in p);
  };
  expect(zuschlag(true).length).toBeGreaterThan(0);
  expect(zuschlag(true)).toEqual(zuschlag(false, ["12:00", "12:30"]));
});
