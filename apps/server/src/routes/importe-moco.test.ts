import { describe, expect, it } from "vitest";
import { mocoErsatz, WEBER_IN_MOCO } from "../moco-ersatz.ts";
import { kettePruefen } from "../modules/audit/index.ts";
import { IMP, weberZumUmzug } from "./importe-testhilfen.ts";
import { json } from "./projektzeit-testhilfen.ts";

/*
 * The import from MOCO through its API v1: the fetch against the stand-in built after MOCO's API
 * docs, then preview and takeover of the file it became; a second fetch creates nothing; the key is
 * in no answer, file or log.
 */

const SCHLUESSEL = "moco-0123456789abcdef-geheim";

const weberMitMoco = async () => {
  const ersatz = mocoErsatz({ schluessel: SCHLUESSEL, daten: WEBER_IN_MOCO, seitengroesse: 2 });
  const log: string[] = [];
  const w = await weberZumUmzug({ mocoFetch: ersatz.fetch, log: (zeile) => log.push(zeile) });
  return { ...w, ersatz, log };
};
type W = Awaited<ReturnType<typeof weberMitMoco>>;

const abrufKoerper = (aenderung: Record<string, unknown> = {}) => ({
  quelle: "moco",
  zugang: { domain: "https://weber.mocoapp.com/", schluessel: SCHLUESSEL },
  von: "2026-09-01",
  bis: "2026-09-30",
  ...aenderung,
});

const abrufen = async (w: W) => {
  const antwort = await w.weber.anfrage(`${IMP}/abruf`, { body: abrufKoerper() });
  expect(antwort.status).toBe(200);
  return (await json(antwort)).datei as { name: string; inhalt: string };
};

const uebernahme = (w: W, datei: unknown) => ({
  quelle: "moco",
  datei,
  spalten: {},
  zuordnung: {
    personen: { "Sandra Kühn": w.sandra.nutzerId, "Max Brandt": w.max.nutzerId, "Leon Vogt": null },
    arten: { Urlaub: "urlaub", Krankheit: "krank" },
    kunden: {},
    projekte: {},
    taetigkeiten: {},
  },
  abgeschlossenBis: null,
});

describe("the import from MOCO", () => {
  it("fetches a file without the key, e-mails, IBANs or comments, page by page", async () => {
    const w = await weberMitMoco();
    const datei = await abrufen(w);
    expect(datei.name).toBe("moco-2026-09-01-2026-09-30.jsonl");
    const text = Buffer.from(datei.inhalt, "base64").toString("utf8");
    for (const verboten of [SCHLUESSEL, "@weber", "DE89", "Bandscheibe", "Feiertag"])
      expect(text).not.toContain(verboten);
    // the subdomain typed as an address; pages of two: 3 users, 5 presences of September (Sandra's morning and afternoon are two times), 3 absences
    expect(new Set(w.ersatz.anfragen.map((a) => a.host))).toEqual(new Set(["weber.moco.test"]));
    expect(w.ersatz.anfragen.map((a) => a.pfad)).toEqual([
      ...Array(2).fill("/api/v1/users"),
      ...Array(3).fill("/api/v1/users/presences"),
      ...Array(2).fill("/api/v1/schedules"),
    ]);

    const vorschau = await json(
      await w.weber.anfrage(`${IMP}/vorschau`, { body: { quelle: "moco", datei, spalten: {} } }),
    );
    expect(vorschau.anzahl).toMatchObject({ zeiten: 4, abwesenheiten: 3 });
    expect(vorschau.arten).toEqual([
      { art: "Krankheit", datensaetze: 1, vorschlag: "krank" },
      { art: "Urlaub", datensaetze: 2, vorschlag: "urlaub" },
    ]);
    const lesefehler = vorschau.lesefehler as { liste: { grund: string }[] };
    expect(lesefehler.liste.map((f) => f.grund)).toEqual(["laeuft_noch"]);
  });

  it("takes times and absences over, a half day as half; a second fetch creates nothing", async () => {
    const w = await weberMitMoco();
    const erster = await w.weber.anfrage(IMP, { body: uebernahme(w, await abrufen(w)) });
    expect(erster.status).toBe(201);
    expect((await json(erster)).zahlen).toMatchObject({
      zeiten: { neu: 4, abgelehnt: 0 },
      abwesenheiten: { neu: 3, abgelehnt: 0 },
    });
    const abwesenheiten = w.server.sqlite
      .query(
        `SELECT art, von, bis, erster_halb AS halb, grund FROM abwesenheiten
         WHERE betrieb_id = ? AND extern_quelle = 'moco' ORDER BY von`,
      )
      .all(w.weber.betriebId);
    expect(abwesenheiten).toEqual([
      { art: "urlaub", von: "2026-09-14", bis: "2026-09-14", halb: 0, grund: null },
      { art: "urlaub", von: "2026-09-15", bis: "2026-09-15", halb: 1, grund: null },
      { art: "krank", von: "2026-09-21", bis: "2026-09-21", halb: 0, grund: null },
    ]);

    const zweiter = await json(
      await w.weber.anfrage(IMP, { body: uebernahme(w, await abrufen(w)) }),
    );
    expect(zweiter.zahlen).toMatchObject({
      zeiten: { neu: 0, vorhanden: 4 },
      abwesenheiten: { neu: 0, vorhanden: 3 },
    });
    expect(kettePruefen(w.server.db, w.weber.betriebId)).toEqual([]);
    expect(w.log.join("\n")).not.toContain(SCHLUESSEL);
  });

  it("answers failures as values, without the key", async () => {
    const w = await weberMitMoco();
    const faelle: [Record<string, unknown>, number, Record<string, unknown>][] = [
      [{ zugang: { domain: "weber", schluessel: "falsch" } }, 422, { fehler: "zugang_abgelehnt" }],
      [
        { zugang: { domain: "evil.test/x?", schluessel: SCHLUESSEL } },
        422,
        { fehler: "adresse_ungueltig" },
      ],
      [{ von: "2026-11-01", bis: "2026-12-31" }, 422, { fehler: "zeitraum" }],
    ];
    for (const [aenderung, status, koerper] of faelle) {
      const antwort = await w.weber.anfrage(`${IMP}/abruf`, { body: abrufKoerper(aenderung) });
      expect(antwort.status).toBe(status);
      const text = await antwort.text();
      expect(JSON.parse(text)).toEqual(koerper);
      expect(text).not.toContain(SCHLUESSEL);
    }
    expect(w.log.join("\n")).not.toContain(SCHLUESSEL);
  });

  it("refuses a next link elsewhere, a redirect, a broken body and MOCO's refusals", async () => {
    const w = await weberMitMoco();
    const faelle: [Parameters<W["ersatz"]["stoeren"]>[0], number, Record<string, unknown>][] = [
      ["fremd", 502, { fehler: "antwort_ungueltig" }],
      ["weiter", 502, { fehler: "weiterleitung" }],
      ["kaputt", 502, { fehler: "antwort_ungueltig" }],
      [500, 502, { fehler: "nicht_erreichbar" }],
      [429, 429, { fehler: "zu_viele_anfragen", wiederholenNach: null }],
      [403, 422, { fehler: "rechte_fehlen" }],
    ];
    for (const [stoerung, status, koerper] of faelle) {
      w.ersatz.stoeren(stoerung);
      const antwort = await w.weber.anfrage(`${IMP}/abruf`, { body: abrufKoerper() });
      expect(antwort.status).toBe(status);
      expect(await json(antwort)).toEqual(koerper);
    }
    expect(w.ersatz.anfragen.filter((a) => a.host !== "weber.moco.test")).toEqual([]);
  });

  it("lets only the owner fetch", async () => {
    const w = await weberMitMoco();
    for (const person of [w.sandra, w.anna])
      expect((await person.anfrage(`${IMP}/abruf`, { body: abrufKoerper() })).status).toBe(403);
    expect(w.ersatz.anfragen).toEqual([]);
  });
});
