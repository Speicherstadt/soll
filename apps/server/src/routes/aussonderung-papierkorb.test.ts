import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { oeffneDatenbank } from "../db/oeffnen.ts";
import { aussondern, originaldateienAufraeumen } from "../modules/arbeitszeit/index.ts";
import { sichern, wiederherstellen } from "../modules/sicherung/index.ts";
import { dateispeicher } from "../modules/umzug/index.ts";
import {
  koerper,
  uebernehmen,
  WEBER_CSV,
  weberZumUmzug,
  zuordnungFuer,
} from "./importe-testhilfen.ts";

let daten: string;
beforeEach(() => {
  daten = mkdtempSync(join(tmpdir(), "soll-papierkorb-"));
});
afterEach(() => rmSync(daten, { recursive: true, force: true }));

const speicherIn = (ordner: string) => dateispeicher({ verzeichnis: () => join(daten, ordner) });

/** What serve.ts runs at the start, on the database that lies there */
const start = async (jetzt: number) => {
  const { db, schreibDb, schliessen } = oeffneDatenbank(join(daten, "soll.db"), jetzt);
  aussondern(db, schreibDb, jetzt);
  await originaldateienAufraeumen(
    db,
    speicherIn("dateien"),
    speicherIn("dateien-papierkorb"),
    jetzt,
  );
  schliessen();
};

const dbWeg = () => {
  for (const x of ["", "-wal", "-shm"]) rmSync(join(daten, `soll.db${x}`), { force: true });
};

/** Weber's data directory: a backup, then an import, its original file two days old */
const vorbereitet = async () => {
  const speicher = speicherIn("dateien");
  const w = await weberZumUmzug();
  const quelle = (w.server.sqlite.query("PRAGMA database_list").get() as { file: string }).file;
  const vorher = join(daten, "vorher.db");
  expect(sichern(quelle, vorher).ok).toBe(true);
  await uebernehmen(w.weber, koerper(zuordnungFuer(w.sandra.nutzerId, w.max.nutzerId)));
  const sha = await speicher.speichern(new TextEncoder().encode(WEBER_CSV));
  const zeile = w.server.sqlite.query("SELECT datei_sha256 AS s FROM importe").get();
  expect(zeile).toEqual({ s: sha });
  const nachher = join(daten, "nachher.db");
  expect(sichern(quelle, nachher).ok).toBe(true);
  return { speicher, sha, vorher, nachher, jetzt: Date.now() + 48 * 3600_000 };
};

it("a start on an older backup keeps the originals for the newer database", async () => {
  const { speicher, sha, vorher, nachher, jetzt } = await vorbereitet();
  expect(wiederherstellen(vorher, daten, jetzt).ok).toBe(true);
  await start(jetzt);
  expect(await speicher.pruefen(sha)).toBe("fehlt");
  // it was the wrong backup: the operator goes back to the newer one
  dbWeg();
  expect(wiederherstellen(nachher, daten, jetzt).ok).toBe(true);
  await start(jetzt + 20 * 24 * 3600_000);
  expect(await speicher.pruefen(sha)).toBe("ok");
});

it("a start without the database (moved aside, not restored yet) keeps the originals", async () => {
  const { speicher, sha, nachher, jetzt } = await vorbereitet();
  await start(jetzt);
  dbWeg();
  expect(wiederherstellen(nachher, daten, jetzt).ok).toBe(true);
  await start(jetzt);
  expect(await speicher.pruefen(sha)).toBe("ok");
});
