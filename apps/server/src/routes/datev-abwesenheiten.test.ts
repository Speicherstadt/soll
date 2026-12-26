import { describe, expect, it } from "vitest";
import { angelegt, antrag, krank, schritt } from "./abwesenheit-testhilfen.ts";
import { dateiText, exportPfad, PFAD, weberMitOktober, ZUORDNUNG } from "./datev-testhilfen.ts";
import { anpassen } from "./konten-testhilfen.ts";
import { JETZT, type Json, json, nachtrag, type Person, um } from "./monat-testhilfen.ts";

/* Absences and overtime paid out in the DATEV file (docs/datev.md) */

const LOHNARTEN = {
  ...ZUORDNUNG.lohnarten,
  urlaub: "1020",
  krank: "1030",
  ueberstunden: "1040",
};

/** Weber with Anna (number 102) on a model of 8 h Mo–Fr, on a monthly or an hourly wage */
const mitAnna = async (lohnArt: "monat" | "stunde" = "stunde", ab = "2026-10-01") => {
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
    body: { modellId: modell.modellId, gueltigAb: ab },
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
  /** What the file names as left out, by header */
  const kopf = async (name: string, monat = "2026-10") => {
    const antwort = await lohn.anfrage(exportPfad(monat, "lodas"));
    expect(antwort.status).toBe(200);
    return JSON.parse(decodeURIComponent(antwort.headers.get(`x-soll-${name}`) ?? "[]"));
  };
  return { ...w, schliessen, zeilen, kopf };
};
type W = Awaited<ReturnType<typeof mitAnna>>;

const stempeln = async (wer: Person, von: string, bis: string) => {
  for (const [art, zeit] of [
    ["kommen", von],
    ["gehen", bis],
  ] as const) {
    const body = { art, zeitpunkt: um(zeit), grund: "Zettel" };
    expect((await nachtrag(wer, body)).status).toBe(201);
  }
};

/** The owner closes another month of a person */
const zu = async (w: W, wer: Person, monat: string) => {
  const body = { monat, nutzerId: wer.nutzerId, grund: "geprüft" };
  const antwort = await w.jonas.anfrage("/api/v1/arbeitszeit/monat/abschliessen", { body });
  expect(antwort.status).toBe(201);
};

/** Employed since 1.10., with the model only from 5.10. */
const mitSpaetemModell = async () => {
  const w = await mitAnna("stunde", "2026-10-05");
  w.server.sqlite.run("UPDATE mitgliedschaften SET seit = ? WHERE nutzer_id = ?", [
    um("2026-10-01T08:00:00+02:00"),
    w.anna.nutzerId,
  ]);
  return w;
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
    // Thu 1.10. to Sun 4.10. leave, the weekend without Soll, closed with a sum that no days give now
    await genehmigt(w.jonas, w.anna, { von: "2026-10-01", bis: "2026-10-04" });
    await w.schliessen();
    w.server.sqlite.run(
      "UPDATE monatsabschluesse SET inhalt = json_set(inhalt, '$.summen.gutschriftMinuten', 481) WHERE nutzer_id = ? AND schritt = 'abgeschlossen'",
      [w.anna.nutzerId],
    );
    expect(await w.zeilen()).toEqual([]);
    expect(await w.kopf("ohne-abwesenheit")).toEqual([
      { name: "anna", zeitraeume: [{ von: "2026-10-01", bis: "2026-10-02" }] },
    ]);
  });

  it("pays the day once when someone falls sick at noon", async () => {
    const w = await mitAnna();
    await stempeln(w.anna, "2026-10-12T08:00:00+02:00", "2026-10-12T12:00:00+02:00");
    w.server.stelleUhr(um("2026-10-12T12:05:00+02:00"));
    await angelegt(krank(w.anna, { art: "krank", bis: "2026-10-12" }));
    w.server.stelleUhr(JETZT);
    await w.schliessen();
    expect(await w.zeilen()).toEqual(["1000;1;4,00", "1030;1;4,00"]);
  });

  it("names a day of sickness whose hours are corrected later, in the file of the correction", async () => {
    const w = await mitAnna();
    w.server.stelleUhr(um("2026-10-12T07:00:00+02:00"));
    await angelegt(krank(w.anna, { art: "krank", bis: "2026-10-12" }));
    w.server.stelleUhr(JETZT);
    await w.schliessen();
    for (const tag of ["2026-10-12", "2026-10-13"]) {
      const body = { nutzerId: w.anna.nutzerId, tag, minuten: 240, grund: "Vormittag vergessen" };
      const pfad = "/api/v1/arbeitszeit/monat/gegeneintrag";
      expect((await w.jonas.anfrage(pfad, { body })).status).toBe(201);
    }
    w.server.stelleUhr(um("2026-12-10T09:00:00+01:00"));
    for (const wer of [w.anna, w.sandra]) await zu(w, wer, "2026-11");
    expect(await w.zeilen("2026-11")).toEqual(["1000;1;8,00"]);
    expect(await w.kopf("krank-korrigiert", "2026-11")).toEqual([
      { name: "anna", zeitraeume: [{ von: "2026-10-12", bis: "2026-10-12" }] },
    ]);
  });

  it("names the leave a later last day makes doubtful when the month was closed without sums", async () => {
    const w = await mitSpaetemModell();
    await genehmigt(w.jonas, w.anna, { von: "2026-10-08", bis: "2026-10-08" });
    await w.schliessen();
    expect(await w.zeilen()).toEqual(["1020;1;8,00"]);
    expect(await w.kopf("ohne-abwesenheit")).toEqual([]);
    await w.server.ausscheiden(w.jonas, w.anna.nutzerId, "2026-10-07");
    expect(await w.zeilen()).toEqual([]);
    expect(await w.kopf("ohne-abwesenheit")).toEqual([
      { name: "anna", zeitraeume: [{ von: "2026-10-08", bis: "2026-10-08" }] },
    ]);
  });

  it("still comes when the last day is taken back or moved after the closing", async () => {
    const w = await mitAnna();
    await genehmigt(w.jonas, w.anna, { von: "2026-10-12", bis: "2026-10-23" });
    await w.server.ausscheiden(w.jonas, w.anna.nutzerId, "2026-10-16");
    await w.schliessen();
    expect(await w.zeilen()).toEqual(["1020;1;40,09"]);
    const zurueck = await w.jonas.anfrage(`/api/v1/mitglieder/${w.anna.nutzerId}/austritt`, {
      method: "DELETE",
    });
    expect(zurueck.ok).toBe(true);
    expect(await w.zeilen()).toEqual(["1020;1;40,09"]);
    await w.server.ausscheiden(w.jonas, w.anna.nutzerId, "2026-10-13");
    expect(await w.zeilen()).toEqual(["1020;1;40,09"]);
  });

  it("names a removed person without a model instead of holding the file up", async () => {
    const w = await weberMitOktober();
    await w.zuordnung({ lohnarten: LOHNARTEN });
    await genehmigt(w.jonas, w.anna, { von: "2026-10-08", bis: "2026-10-08" });
    w.server.sqlite.run("DELETE FROM mitgliedschaften WHERE nutzer_id = ?", [w.anna.nutzerId]);
    const body = { monat: "2026-10", nutzerId: w.anna.nutzerId, grund: "weg" };
    const zugemacht = await w.jonas.anfrage("/api/v1/arbeitszeit/monat/abschliessen", { body });
    expect(zugemacht.status).toBe(201);
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(antwort.status).toBe(200);
    expect(antwort.headers.get("x-soll-ohne-modell")).toBe("%5B%22anna%22%5D");
    expect(antwort.headers.get("x-soll-ohne-abwesenheit")).toBeNull();
  });

  it("names leave before the first model, also of someone who left", async () => {
    const w = await mitSpaetemModell();
    await genehmigt(w.jonas, w.anna, { von: "2026-10-01", bis: "2026-10-02" });
    await w.schliessen();
    await w.server.ausscheiden(w.jonas, w.anna.nutzerId, "2026-10-31");
    expect(await w.zeilen()).toEqual([]);
    expect(await w.kopf("ohne-abwesenheit")).toEqual([
      { name: "anna", zeitraeume: [{ von: "2026-10-01", bis: "2026-10-02" }] },
    ]);
  });

  it("pays no holiday after the last day", async () => {
    const w = await mitAnna();
    await w.schliessen();
    await w.server.ausscheiden(w.jonas, w.anna.nutzerId, "2026-12-15");
    w.server.stelleUhr(um("2027-01-10T09:00:00+01:00"));
    for (const wer of [w.anna, w.sandra]) await zu(w, wer, "2026-12");
    expect(await w.zeilen("2026-12")).toEqual([]);
  });
});

describe("overtime paid out in the DATEV file", { timeout: 30_000 }, () => {
  const auszahlen = async (w: W, monat: string, minuten = 300) =>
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
    expect(await w.kopf("ohne-auszahlung")).toEqual(["anna"]);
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

  it("is only named after a change from an hourly to a monthly wage: it may be paid already", async () => {
    const w = await mitAnna("stunde");
    await stempeln(w.anna, "2026-10-10T08:00:00+02:00", "2026-10-10T13:00:00+02:00");
    await w.schliessen();
    expect(await w.zeilen()).toEqual(["1000;1;5,00"]);
    const modell = await json(
      await w.jonas.anfrage("/api/v1/arbeitszeit/modelle", {
        body: {
          name: "Gehalt",
          sollMinuten: [480, 480, 480, 480, 480, 0, 0],
          lohnArt: "monat",
          lohnCent: 300_000,
          minijob: false,
          gueltigAb: "2026-01-01",
        },
      }),
    );
    const pfad = `/api/v1/arbeitszeit/personen/${w.anna.nutzerId}/modell`;
    const body = { modellId: modell.modellId, gueltigAb: "2026-11-01" };
    expect((await w.jonas.anfrage(pfad, { method: "PUT", body })).ok).toBe(true);
    await auszahlen(w, "2026-11");
    w.server.stelleUhr(um("2026-12-10T09:00:00+01:00"));
    for (const wer of [w.anna, w.sandra]) await zu(w, wer, "2026-11");
    expect(await w.zeilen("2026-11")).toEqual([]);
    expect(await w.kopf("ohne-auszahlung", "2026-11")).toEqual(["anna"]);
  });

  it("can take back a payout typed wrong, but no more than was paid out in the month", async () => {
    const w = await mitAnna("monat");
    await w.schliessen();
    await auszahlen(w, "2026-10", 3000);
    await auszahlen(w, "2026-10", -2700);
    expect(await w.zeilen()).toEqual(["1040;1;5,00"]);
    const zuViel = { art: "auszahlung", monat: "2026-10", minuten: -301 };
    expect((await anpassen(w.jonas, w.anna, zuViel)).status).toBe(409);
    await auszahlen(w, "2026-10", -300);
    expect(await w.zeilen()).toEqual([]);
  });

  it("takes a personnel number for everyone it lists, also removed with only a payout", async () => {
    const w = await mitAnna("monat");
    for (const wer of [w.anna, w.sandra])
      await w.server.ausscheiden(w.jonas, wer.nutzerId, "2026-10-31");
    await auszahlen(w, "2026-11");
    const { personen } = await json(await w.lohn.anfrage(PFAD));
    const liste = personen as { nutzerId: string; personalnummer: string | null }[];
    // whoever is listed can be given a number, also once removed from the business
    w.server.sqlite.run("DELETE FROM mitgliedschaften WHERE nutzer_id = ?", [w.anna.nutzerId]);
    const personalnummern = Object.fromEntries(liste.map((p) => [p.nutzerId, p.personalnummer]));
    expect((await w.zuordnung({ lohnarten: LOHNARTEN, personalnummern })).status).toBe(200);
  });
});
