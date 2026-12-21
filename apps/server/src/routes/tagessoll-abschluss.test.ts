import { describe, expect, it } from "vitest";
import { weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import { abschliessen, bestaetigen, type Json, json } from "./monat-testhilfen.ts";

type Wert = {
  tag: string;
  sollMinuten: number | null;
  feiertag: string | null;
  gutschriftMinuten: number;
};
type W = Awaited<ReturnType<typeof weberMitAbwesenheiten>>;

const holen = async (w: W, pfad: string) =>
  json(await w.sandra.anfrage(`/api/v1/arbeitszeit/${pfad}`));
const werte = async (w: W, m: string) => (await holen(w, `monat?monat=${m}`)).tageswerte as Wert[];
const am = (tage: Wert[], tag: string) => tage.find((t) => t.tag === tag);
const modellAb = async (w: W, gueltigAb: string) =>
  expect(
    (
      await w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${w.sandra.nutzerId}/modell`, {
        method: "PUT",
        body: { modellId: w.modell.modellId, gueltigAb },
      })
    ).status,
  ).toBe(200);
const standorteWeg = async (w: W) => {
  const { standorte } = await json(await w.jonas.anfrage("/api/v1/standorte"));
  for (const { standortId } of standorte as { standortId: string }[])
    expect(
      (await w.jonas.anfrage(`/api/v1/standorte/${standortId}`, { method: "DELETE" })).status,
    ).toBe(204);
};
const standort = async (w: W, land: string) =>
  expect((await w.jonas.anfrage("/api/v1/standorte", { body: { name: land, land } })).status).toBe(
    201,
  );
const schliessen = async (w: W, monat: string) => {
  expect((await bestaetigen(w.sandra, monat)).status).toBe(201);
  expect((await abschliessen(w.jonas, w.sandra.nutzerId, { monat })).status).toBe(201);
};

describe("the days of a closed month and of the plan (#183)", () => {
  it("shows a day of a closed month in Zeiten as the closed month shows it", async () => {
    const w = await weberMitAbwesenheiten();
    await modellAb(w, "2026-06-01");
    await schliessen(w, "2026-06");
    await standorteWeg(w);
    await standort(w, "NW");
    // Hamburg had no holiday on Thu 4 June 2026; the month was closed with 8:00 for it
    const monat = am(await werte(w, "2026-06"), "2026-06-04");
    expect([monat?.sollMinuten, monat?.feiertag]).toEqual([480, null]);
    const tag = await holen(w, "tag?datum=2026-06-04");
    expect([tag.sollMinuten, tag.feiertag]).toEqual([480, null]);
  });

  it("keeps the rows of a month closed as nicht hinterlegt when a site is entered later", async () => {
    const w = await weberMitAbwesenheiten();
    await modellAb(w, "2026-05-01");
    await standorteWeg(w);
    await schliessen(w, "2026-05");
    const inhalt = (await holen(w, "monat?monat=2026-05")).inhalt as Json;
    expect(inhalt.summen).toBeNull();
    expect(inhalt.nichtHinterlegt).toContain("2026-05-14");
    const vorher = am(await werte(w, "2026-05"), "2026-05-14");
    await standort(w, "HH");
    expect(am(await werte(w, "2026-05"), "2026-05-14")).toEqual(vorher);
  });

  it("falls back to the plan's minutes of a closed month, not to 0", async () => {
    const w = await weberMitAbwesenheiten();
    await w.jonas.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { dienstplan: true },
    });
    const { standorte } = await json(await w.jonas.anfrage("/api/v1/standorte"));
    const [{ standortId }] = standorte as [{ standortId: string }];
    // Max has no model; the plan gives the Soll from Monday 8 June, his first shift is on the 10th
    await w.jonas.anfrage("/api/v1/arbeitszeit/sollquellen", {
      method: "PUT",
      body: { ab: "2026-06-08", quelle: "plan" },
    });
    const schicht = await w.jonas.anfrage("/api/v1/dienstplan/schichten", {
      body: {
        standortId,
        rolle: "Service",
        tag: "2026-06-10",
        beginnMinute: 600,
        endeMinute: 960,
        pauseMinuten: 0,
        nutzerId: w.max.nutzerId,
      },
    });
    expect(schicht.status).toBe(201);
    await w.jonas.anfrage("/api/v1/dienstplan/veroeffentlichen", {
      body: { standortId, tag: "2026-06-10" },
    });
    expect((await bestaetigen(w.max, "2026-06")).status).toBe(201);
    expect((await abschliessen(w.jonas, w.max.nutzerId, { monat: "2026-06" })).status).toBe(201);
    const soll = async () => {
      const daten = await json(await w.max.anfrage("/api/v1/arbeitszeit/monat?monat=2026-06"));
      const tage = daten.tageswerte as Wert[];
      return ["2026-06-03", "2026-06-10", "2026-06-11"].map((t) => am(tage, t)?.sollMinuten);
    };
    expect(await soll()).toEqual([0, 360, 0]);
    // a stamp in May moves the start of the employment before June
    await w.tag(w.max, [
      ["kommen", "2026-05-05T08:00:00+02:00"],
      ["gehen", "2026-05-05T12:00:00+02:00"],
    ]);
    expect(await soll()).toEqual([0, 360, 0]);
  });

  it("takes the plan's Soll in the day of a person without a model", async () => {
    const w = await weberMitAbwesenheiten();
    await w.jonas.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { dienstplan: true },
    });
    const { standorte } = await json(await w.jonas.anfrage("/api/v1/standorte"));
    const [{ standortId }] = standorte as [{ standortId: string }];
    await w.jonas.anfrage("/api/v1/arbeitszeit/sollquellen", {
      method: "PUT",
      body: { ab: "2026-10-01", quelle: "plan" },
    });
    const schicht = await w.jonas.anfrage("/api/v1/dienstplan/schichten", {
      body: {
        standortId,
        rolle: "Service",
        tag: "2026-10-10",
        beginnMinute: 600,
        endeMinute: 960,
        pauseMinuten: 0,
        nutzerId: w.max.nutzerId,
      },
    });
    expect(schicht.status).toBe(201);
    await w.jonas.anfrage("/api/v1/dienstplan/veroeffentlichen", {
      body: { standortId, tag: "2026-10-10" },
    });
    const tag = await json(await w.max.anfrage("/api/v1/arbeitszeit/tag?datum=2026-10-10"));
    expect(tag.sollMinuten).toBe(360);
  });
});
