import { describe, expect, it } from "vitest";
import {
  monatStatus,
  stundenzettelAus,
  tageswerteDesInhalts,
} from "../modules/arbeitszeit/index.ts";
import { krank, weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import { abschliessen, bestaetigen, JETZT, type Json, json, um } from "./monat-testhilfen.ts";

type Wert = { tag: string; sollMinuten: number | null; gutschriftMinuten: number };
type W = Awaited<ReturnType<typeof weberMitAbwesenheiten>>;

const modellAb = (w: W, modellId: unknown, gueltigAb: string) =>
  w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${w.sandra.nutzerId}/modell`, {
    method: "PUT",
    body: { modellId, gueltigAb },
  });
const monat = async (w: W, m: string) =>
  json(await w.sandra.anfrage(`/api/v1/arbeitszeit/monat?monat=${m}`));
const soll = (tage: Wert[]) => tage.reduce((s, t) => s + (t.sollMinuten ?? 0), 0);
const zettel = (w: W, m: string) => {
  const status = monatStatus(w.server.db, w.jonas.betriebId, w.sandra.nutzerId, m as never, JETZT);
  return stundenzettelAus(status, {
    betrieb: "Weber",
    person: "Sandra",
    name: () => "",
    pruefseite: "",
    jetzt: JETZT,
    tageswerte: tageswerteDesInhalts(w.server.db, w.jonas.betriebId, status.inhalt),
  });
};

/** June 2026 in Hamburg: 22 weekdays of 8:00, no holiday = 176:00; closed */
const juniAbgeschlossen = async () => {
  const w = await weberMitAbwesenheiten();
  expect((await modellAb(w, w.modell.modellId, "2026-06-01")).status).toBe(200);
  expect((await bestaetigen(w.sandra, "2026-06")).status).toBe(201);
  expect((await abschliessen(w.jonas, w.sandra.nutzerId, { monat: "2026-06" })).status).toBe(201);
  const { standorte } = await json(await w.jonas.anfrage("/api/v1/standorte"));
  const [{ standortId }] = standorte as [{ standortId: string }];
  return { w, weg: () => w.jonas.anfrage(`/api/v1/standorte/${standortId}`, { method: "DELETE" }) };
};

describe("review #189", () => {
  it("keeps the rows of a closed month when the business moves to another Land", async () => {
    const { w, weg } = await juniAbgeschlossen();
    expect(soll((await monat(w, "2026-06")).tageswerte as Wert[])).toBe(176 * 60);
    // Fronleichnam, Thu 4 June 2026, is a holiday in NW and none in HH
    expect((await weg()).status).toBe(204);
    await w.jonas.anfrage("/api/v1/standorte", { body: { name: "Köln", land: "NW" } });
    const z = zettel(w, "2026-06");
    expect(z.summen?.sollMinuten).toBe(176 * 60);
    expect(soll(z.tage as unknown as Wert[])).toBe(176 * 60);
  });

  it("keeps the rows of a closed month when the only site is removed", async () => {
    const { w, weg } = await juniAbgeschlossen();
    expect((await weg()).status).toBe(204);
    const z = zettel(w, "2026-06");
    expect(z.summen?.sollMinuten).toBe(176 * 60);
    expect(z.tage.find((t) => t.tag === "2026-06-04")?.sollMinuten).toBe(480);
  });

  it("keeps the rows of a closed month when an earlier stamp moves the start of employment", async () => {
    const w = await weberMitAbwesenheiten();
    const modell = await w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${w.max.nutzerId}/modell`, {
      method: "PUT",
      body: { modellId: w.modell.modellId, gueltigAb: "2026-06-15" },
    });
    expect(modell.status).toBe(200);
    expect((await bestaetigen(w.max, "2026-06")).status).toBe(201);
    expect((await abschliessen(w.jonas, w.max.nutzerId, { monat: "2026-06" })).status).toBe(201);
    const am3 = async () => {
      const daten = await json(await w.max.anfrage("/api/v1/arbeitszeit/monat?monat=2026-06"));
      return (daten.tageswerte as Wert[]).find((t) => t.tag === "2026-06-03")?.sollMinuten;
    };
    expect(await am3()).toBe(0);
    await w.tag(w.max, [
      ["kommen", "2026-05-05T08:00:00+02:00"],
      ["gehen", "2026-05-05T12:00:00+02:00"],
    ]);
    expect(await am3()).toBe(0);
  });

  it("never shows the former model's Soll while the assigned model does not hold yet", async () => {
    const w = await weberMitAbwesenheiten();
    const teilzeit = await json(
      await w.jonas.anfrage("/api/v1/arbeitszeit/modelle", {
        body: {
          name: "Teilzeit",
          sollMinuten: [240, 240, 240, 240, 240, 0, 0],
          lohnArt: "monat",
          lohnCent: null,
          minijob: false,
          gueltigAb: "2026-11-16",
        },
      }),
    );
    expect((await modellAb(w, teilzeit.modellId, "2026-11-02")).status).toBe(200);
    const daten = await monat(w, "2026-11");
    expect((daten.inhalt as Json).nichtHinterlegt).toContain("2026-11-04");
    const tag = await json(await w.sandra.anfrage("/api/v1/arbeitszeit/tag?datum=2026-11-04"));
    const zeile = (daten.tageswerte as Wert[]).find((t) => t.tag === "2026-11-04");
    expect([zeile?.sollMinuten, tag.sollMinuten]).toEqual([null, null]);
    // the week of that Wednesday says the same and has no sum
    const woche = await json(await w.sandra.anfrage("/api/v1/arbeitszeit/woche?tag=2026-11-04"));
    expect((woche.tage as Wert[]).find((t) => t.tag === "2026-11-04")?.sollMinuten).toBeNull();
    expect(woche.summen).toBeNull();
    expect(woche.nichtHinterlegt).toContain("2026-11-04");
  });

  it("counts an open sickness in the day up to today and not after", async () => {
    const w = await weberMitAbwesenheiten();
    // reported on Thursday 19 November with an open end; today is Friday the 20th
    w.server.stelleUhr(um("2026-11-19T08:00:00+01:00"));
    expect((await krank(w.sandra)).status).toBe(201);
    w.server.stelleUhr(JETZT);
    const g = async (d: string) =>
      (await json(await w.sandra.anfrage(`/api/v1/arbeitszeit/tag?datum=${d}`))).gutschriftMinuten;
    expect([await g("2026-11-19"), await g("2026-11-20"), await g("2026-11-23")]).toEqual([
      480, 480, 0,
    ]);
  });

  it("takes the month's rows from the published plan, not the model", async () => {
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
    // Saturday 10 October, 10 to 16: 6:00 of the plan where the model has 0
    const schicht = await w.jonas.anfrage("/api/v1/dienstplan/schichten", {
      body: {
        standortId,
        rolle: "Service",
        tag: "2026-10-10",
        beginnMinute: 600,
        endeMinute: 960,
        pauseMinuten: 0,
        nutzerId: w.sandra.nutzerId,
      },
    });
    expect(schicht.status).toBe(201);
    await w.jonas.anfrage("/api/v1/dienstplan/veroeffentlichen", {
      body: { standortId, tag: "2026-10-10" },
    });
    const tage = (await monat(w, "2026-10")).tageswerte as Wert[];
    const am = (tag: string) => tage.find((t) => t.tag === tag)?.sollMinuten;
    // Monday 12 October has no shift: 0 by the plan, 480 in the model
    expect([am("2026-10-10"), am("2026-10-12")]).toEqual([360, 0]);
  });
});
