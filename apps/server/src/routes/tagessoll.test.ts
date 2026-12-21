import { pdfText } from "@soll/export";
import { describe, expect, it } from "vitest";
import {
  monatStatus,
  stundenzettelAus,
  tageswerteDesInhalts,
} from "../modules/arbeitszeit/index.ts";
import { genehmigt, weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import { abschliessen, bestaetigen, type Json, json, pruefen, um } from "./monat-testhilfen.ts";

type Tageswert = {
  tag: string;
  sollMinuten: number | null;
  feiertag: string | null;
  gutschriftMinuten: number;
};

/*
 * The Soll of each day by R-33 (#183), case „Feiertag“: Hamburg, Sandra on Mo–Fr 8:00 from May 2026
 * (1.5., 14.5. Christi Himmelfahrt and 25.5. holidays). She works 8:00 on Thursday 14 May and
 * Wednesday 13 May and takes leave on Friday 15 May.
 */
const mai = async () => {
  const w = await weberMitAbwesenheiten();
  await w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${w.sandra.nutzerId}/modell`, {
    method: "PUT",
    body: { modellId: w.modell.modellId, gueltigAb: "2026-05-01" },
  });
  for (const tag of ["2026-05-13", "2026-05-14"])
    await w.tag(w.sandra, [
      ["kommen", `${tag}T08:00:00+02:00`],
      ["pause_beginn", `${tag}T12:00:00+02:00`],
      ["pause_ende", `${tag}T12:30:00+02:00`],
      ["gehen", `${tag}T16:30:00+02:00`],
    ]);
  await genehmigt(w, w.sandra, { von: "2026-05-15", bis: "2026-05-15" });
  return w;
};

const monat = async (wer: { anfrage: (pfad: string) => Promise<Response> }) =>
  json(await wer.anfrage("/api/v1/arbeitszeit/monat?monat=2026-05"));

const am = (tage: Tageswert[], tag: string) => tage.find((t) => t.tag === tag);

describe("the Soll of each day by R-33 (#183)", () => {
  it("gives the month each day's Soll, holiday and credit, adding up to its sums", async () => {
    const w = await mai();
    const daten = await monat(w.sandra);
    const tage = daten.tageswerte as Tageswert[];
    expect(am(tage, "2026-05-14")).toEqual({
      tag: "2026-05-14",
      sollMinuten: 0,
      feiertag: "Christi Himmelfahrt",
      gutschriftMinuten: 0,
    });
    expect(am(tage, "2026-05-15")).toMatchObject({ sollMinuten: 480, gutschriftMinuten: 480 });
    const summen = (daten.inhalt as Json).summen as Json;
    expect(summen).toMatchObject({ sollMinuten: 144 * 60, gutschriftMinuten: 480 });
    expect(tage.reduce((s, t) => s + (t.sollMinuten ?? 0), 0)).toBe(summen.sollMinuten);
    expect(tage.reduce((s, t) => s + t.gutschriftMinuten, 0)).toBe(summen.gutschriftMinuten);
  });

  it("shows a holiday in the day with Soll 0 and its name, leave with its credit", async () => {
    const w = await mai();
    const tag = async (datum: string) =>
      json(await w.sandra.anfrage(`/api/v1/arbeitszeit/tag?datum=${datum}`));
    expect(await tag("2026-05-14")).toMatchObject({
      sollMinuten: 0,
      feiertag: "Christi Himmelfahrt",
      gutschriftMinuten: 0,
      stand: { istMinuten: 480 },
    });
    expect(await tag("2026-05-15")).toMatchObject({
      sollMinuten: 480,
      feiertag: null,
      gutschriftMinuten: 480,
    });
  });

  it("makes the rows of the time sheet add up to its sums", async () => {
    const w = await mai();
    const db = w.server.db;
    const status = monatStatus(
      db,
      w.jonas.betriebId,
      w.sandra.nutzerId,
      "2026-05",
      um("2026-11-20T09:00:00+01:00"),
    );
    const zettel = stundenzettelAus(status, {
      betrieb: "Weber",
      person: "Sandra",
      name: () => "",
      pruefseite: "",
      jetzt: um("2026-11-20T09:00:00+01:00"),
      tageswerte: tageswerteDesInhalts(db, w.jonas.betriebId, status.inhalt),
    });
    const soll = zettel.tage.reduce((s, t) => s + (t.sollMinuten ?? 0), 0);
    const ist = zettel.tage.reduce((s, t) => s + t.arbeitsMinuten + (t.gutschriftMinuten ?? 0), 0);
    expect(soll).toBe(zettel.summen?.sollMinuten);
    expect(ist).toBe(zettel.summen?.istMinuten);
    const himmelfahrt = zettel.tage.find((t) => t.tag === "2026-05-14");
    expect(himmelfahrt).toMatchObject({ sollMinuten: 0, arbeitsMinuten: 480 });
    expect(himmelfahrt?.hinweise).toContain("Christi Himmelfahrt");
    expect(zettel.tage.find((t) => t.tag === "2026-05-15")).toMatchObject({
      sollMinuten: 480,
      gutschriftMinuten: 480,
      hinweise: ["Gutschrift 8:00"],
    });
    const pdf = await w.sandra.anfrage("/api/v1/arbeitszeit/monat/stundenzettel?monat=2026-05");
    const text = pdfText(new Uint8Array(await pdf.arrayBuffer()));
    expect(text).toContain("Christi Himmelfahrt");
    expect(text).toContain("Gutschrift 8:00");
  });

  it("keeps the Prüfwert of a closed month and shows its days by R-33", async () => {
    const w = await mai();
    expect((await bestaetigen(w.sandra, "2026-05")).status).toBe(201);
    const antwort = await abschliessen(w.jonas, w.sandra.nutzerId, { monat: "2026-05" });
    expect(antwort.status).toBe(201);
    const pruefwert = ((await json(antwort)).abschluss as Json).pruefwert as string;
    const daten = await monat(w.sandra);
    expect(am(daten.tageswerte as Tageswert[], "2026-05-14")).toMatchObject({ sollMinuten: 0 });
    expect((await pruefen(w.server, w.jonas.betriebId, pruefwert)).ergebnis).toBe(
      "uebereinstimmend",
    );
  });
});
