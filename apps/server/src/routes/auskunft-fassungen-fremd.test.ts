import { expect, it } from "vitest";
import { schreiben } from "../modules/audit/index.ts";
import { JETZT, type Json, json, weber } from "./monat-testhilfen.ts";

it("shows nothing of the person's rows in another business", async () => {
  const w = await weber();
  const zeile = (betriebId: string, sprache: string) =>
    schreiben(w.server.schreibDb, { betriebId, akteur: "x", jetzt: JETZT }, (s) => {
      s.einfuegen("kalenderAbos", {
        betriebId,
        nutzerId: w.sandra.nutzerId,
        tokenHash: `h${sprache}`,
        sprache,
        angelegtAm: JETZT,
      });
      s.loeschen("kalenderAbos", { nutzerId: w.sandra.nutzerId });
    });
  zeile(w.jonas.betriebId, "tr");
  zeile("betrieb-2", "pl");
  const daten = await json(await w.sandra.anfrage("/api/v1/auskunft"));
  expect((daten.fruehereFassungen as Json[]).map((f) => (f.inhalt as Json).sprache)).toEqual([
    "tr",
  ]);
});

it("keeps the deleted swap and a changed invitation of whoever took part", async () => {
  const w = await weber();
  const betriebId = w.jonas.betriebId;
  schreiben(w.server.schreibDb, { betriebId, akteur: "x", jetzt: JETZT }, (s) => {
    for (const [tauschId, wer] of [
      ["an", { anNutzerId: w.anna.nutzerId }],
      ["ueber", { uebernehmerId: w.anna.nutzerId }],
    ] as const) {
      s.einfuegen("schichttausche", {
        betriebId,
        tauschId,
        schichtId: "s",
        anbieterId: w.sandra.nutzerId,
        status: "offen",
        angebotenAm: JETZT,
        ...wer,
      });
      s.loeschen("schichttausche", { tauschId });
    }
    s.einfuegen("einladungen", {
      betriebId,
      einladungId: "e1",
      tokenHash: "geheimer-hash",
      rolle: "mitarbeiter",
      name: "Anna",
      erstelltVon: "x",
      gueltigBis: JETZT,
      angenommenVon: w.anna.nutzerId,
    });
    s.loeschen("einladungen", { einladungId: "e1" });
  });
  const daten = await json(await w.anna.anfrage("/api/v1/auskunft"));
  const inhalte = (daten.fruehereFassungen as Json[]).map((f) => f.inhalt as Json);
  expect(inhalte.map((i) => i.tauschId ?? i.einladungId)).toEqual(["an", "ueber", "e1"]);
  expect(JSON.stringify(daten)).not.toContain("geheimer-hash");
});
