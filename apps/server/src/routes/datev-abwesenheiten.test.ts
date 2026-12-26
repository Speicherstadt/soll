import { describe, expect, it } from "vitest";
import { angelegt, antrag, krank, schritt } from "./abwesenheit-testhilfen.ts";
import { dateiText, exportPfad, PFAD, weberMitOktober, ZUORDNUNG } from "./datev-testhilfen.ts";
import { anpassen } from "./konten-testhilfen.ts";
import { JETZT, type Json, json, type Person, um } from "./monat-testhilfen.ts";

/* Absences and overtime paid out in the DATEV file (docs/datev.md) */

const LOHNARTEN = {
  ...ZUORDNUNG.lohnarten,
  urlaub: "1020",
  krank: "1030",
  ueberstunden: "1040",
};

/** Weber with Anna (number 102) on a model of 8 h Mo–Fr, on a monthly or an hourly wage */
const mitAnna = async (lohnArt: "monat" | "stunde" = "stunde") => {
  const w = await weberMitOktober();
  const { jonas, anna, lohn, sandra } = w;
  const modell = await json(
    await jonas.anfrage("/api/v1/arbeitszeit/modelle", {
      body: {
        name: "Annas Modell",
        sollMinuten: [480, 480, 480, 480, 485, 0, 0],
        lohnArt,
        lohnCent: lohnArt === "stunde" ? 2000 : 320_000,
        minijob: false,
        gueltigAb: "2026-01-01",
      },
    }),
  );
  const zugeordnet = await jonas.anfrage(`/api/v1/arbeitszeit/personen/${anna.nutzerId}/modell`, {
    method: "PUT",
    body: { modellId: modell.modellId, gueltigAb: "2026-10-01" },
  });
  expect(zugeordnet.ok).toBe(true);
  const personalnummern = { [sandra.nutzerId]: "101", [anna.nutzerId]: "102" };
  const gesetzt = await w.zuordnung({ lohnarten: LOHNARTEN, personalnummern });
  expect(gesetzt.status).toBe(200);
  const schliessen = async () => {
    const antwort = await jonas.anfrage("/api/v1/arbeitszeit/monat/abschliessen", {
      body: { monat: "2026-10", nutzerId: anna.nutzerId, grund: "geprüft" },
    });
    expect(antwort.status, JSON.stringify(await json(antwort))).toBe(201);
  };
  /** Anna's lines of a month's file as "wage type;key;value" */
  const zeilen = async (monat = "2026-10") => {
    const antwort = await lohn.anfrage(exportPfad(monat, "lodas"));
    if (!antwort.ok) throw new Error(JSON.stringify((await json(antwort)).fehlend));
    return (await dateiText(antwort))
      .split("\r\n")
      .flatMap((zeile) => /^1;[0-9.]+;102;(.*);$/.exec(zeile)?.[1] ?? []);
  };
  return { ...w, schliessen, zeilen };
};

const genehmigt = async (jonas: Person, wer: Person, body: Json) => {
  const id = await angelegt(antrag(wer, { art: "urlaub", ...body }));
  expect((await schritt(jonas, id, "freigeben")).status).toBe(200);
};

describe("absences in the DATEV file", { timeout: 30_000 }, () => {
  it("has the hours of leave and sickness of the closed month, each with its wage type", async () => {
    const w = await mitAnna();
    // Thu 8 h and Fri 8:05 h of leave, the weekend has no Soll; Mon to Tue sick
    await genehmigt(w.jonas, w.anna, { von: "2026-10-08", bis: "2026-10-11" });
    w.server.stelleUhr(um("2026-10-12T07:00:00+02:00"));
    await angelegt(krank(w.anna, { art: "krank", bis: "2026-10-13" }));
    w.server.stelleUhr(JETZT);
    await w.schliessen();
    expect(await w.zeilen()).toEqual(["1020;1;16,09", "1030;1;16,00"]);
  });

  it("asks for the wage type instead of leaving the absence out", async () => {
    const w = await mitAnna("monat");
    await genehmigt(w.jonas, w.anna, { von: "2026-10-08", bis: "2026-10-08" });
    await w.schliessen();
    expect(await w.zeilen()).toEqual(["1020;1;8,00"]);
    const { urlaub: _, ...ohne } = LOHNARTEN;
    await w.zuordnung({
      lohnarten: ohne,
      personalnummern: { [w.sandra.nutzerId]: "101", [w.anna.nutzerId]: "102" },
    });
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(antwort.status).toBe(409);
    expect((await json(antwort)).fehlend).toEqual([{ art: "lohnart", posten: "urlaub" }]);
  });

  it("keeps the hours when a last day before them is entered after the closing", async () => {
    const w = await mitAnna();
    await genehmigt(w.jonas, w.anna, { von: "2026-10-08", bis: "2026-10-08" });
    await w.schliessen();
    expect((await w.server.ausscheiden(w.jonas, w.anna.nutzerId, "2026-10-07")).ok).toBe(true);
    expect(await w.zeilen()).toEqual(["1020;1;8,00"]);
  });

  it("names the days when the holidays changed since and the hours no longer add up", async () => {
    const w = await mitAnna();
    // Thu 1.10. to Fri 2.10. leave, closed when only one of them had Soll
    await genehmigt(w.jonas, w.anna, { von: "2026-10-01", bis: "2026-10-02" });
    await w.schliessen();
    w.server.sqlite.run(
      "UPDATE monatsabschluesse SET inhalt = json_set(inhalt, '$.summen.gutschriftMinuten', 480) WHERE nutzer_id = ? AND schritt = 'abgeschlossen'",
      [w.anna.nutzerId],
    );
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(antwort.status).toBe(409);
    expect((await json(antwort)).fehlend).toEqual([
      {
        art: "abwesenheit",
        nutzerId: w.anna.nutzerId,
        name: "anna",
        tage: ["2026-10-01", "2026-10-02"],
      },
    ]);
  });
});

describe("overtime paid out in the DATEV file", { timeout: 30_000 }, () => {
  const auszahlen = async (w: Awaited<ReturnType<typeof mitAnna>>, monat: string, minuten = 300) =>
    expect((await anpassen(w.jonas, w.anna, { art: "auszahlung", monat, minuten })).status).toBe(
      201,
    );

  it("is in the file of its month with a monthly wage, several added up", async () => {
    const w = await mitAnna("monat");
    await w.schliessen();
    expect(await w.zeilen()).toEqual([]);
    await auszahlen(w, "2026-10");
    await auszahlen(w, "2026-10", 60);
    expect(await w.zeilen()).toEqual(["1040;1;6,00"]);
  });

  it("is named but not in the file with an hourly wage, whose hours are paid as worked", async () => {
    const w = await mitAnna("stunde");
    await w.schliessen();
    await auszahlen(w, "2026-10");
    expect(await w.zeilen()).toEqual([]);
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(decodeURIComponent(antwort.headers.get("x-soll-ohne-auszahlung") ?? "")).toBe(
      '["anna"]',
    );
  });

  it("is in the file of a month after the last day, which nobody closes", async () => {
    const w = await mitAnna("monat");
    await w.schliessen();
    for (const [wer, tag] of [
      [w.anna, "2026-10-31"],
      [w.sandra, "2026-10-31"],
    ] as const)
      await w.server.ausscheiden(w.jonas, wer.nutzerId, tag);
    await auszahlen(w, "2026-11");
    expect(await w.zeilen("2026-11")).toEqual(["1040;1;5,00"]);
    const ansicht = await json(await w.lohn.anfrage(PFAD));
    expect(ansicht.personen).toContainEqual({
      nutzerId: w.anna.nutzerId,
      name: "anna",
      personalnummer: "102",
    });
  });
});
