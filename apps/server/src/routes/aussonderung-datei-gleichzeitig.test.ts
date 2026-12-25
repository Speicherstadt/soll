import { mkdtempSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { mitOriginaldateien, originaldateienAufraeumen } from "../modules/arbeitszeit/index.ts";
import { schreiben } from "../modules/audit/index.ts";
import { dateispeicher } from "../modules/umzug/index.ts";
import { testServer } from "../test-server.ts";

it("deletes no file a takeover at the same moment is about to name", async () => {
  const { db, schreibDb } = testServer();
  const verloren: number[] = [];
  for (let i = 0; i < 60; i++) {
    const ordner = mkdtempSync(join(tmpdir(), "rv-race-"));
    const speicher = dateispeicher({ verzeichnis: () => ordner });
    const papierkorb = dateispeicher({ verzeichnis: () => join(ordner, "papierkorb") });
    const bytes = new Uint8Array(3_000_000).fill(i + 1);
    const sha = await speicher.speichern(bytes);
    const alt = new Date(Date.now() - 48 * 3600_000);
    utimesSync(speicher.pfad(sha), alt, alt);
    // as uebernehmen(): kept, then named without an await between
    const uebernahme = () =>
      mitOriginaldateien(async () => {
        const dateiSha256 = await speicher.speichern(bytes);
        schreiben(schreibDb, { betriebId: "w", akteur: "a", jetzt: 1 }, (s) => {
          s.einfuegen("importe", {
            betriebId: "w",
            importId: `i${i}`,
            quelle: "soll-csv",
            dateiSha256,
            dateiName: "x.csv",
            dateiBytes: 1,
            zuordnung: "{}",
            abgeschlossenBis: null,
            zahlen: "{}",
            erstelltVon: "a",
            erstelltAm: 1,
          });
        });
      });
    await Promise.all([
      uebernahme(),
      originaldateienAufraeumen(db, speicher, papierkorb, Date.now()),
    ]);
    if ((await speicher.pruefen(sha)) !== "ok") verloren.push(i);
    rmSync(ordner, { recursive: true, force: true });
  }
  expect(verloren).toEqual([]);
});
