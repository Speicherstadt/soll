import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { oeffneDatenbank } from "../db/oeffnen.ts";
import { aussondern, originaldateienAufraeumen } from "../modules/arbeitszeit/index.ts";
import { sichern, wiederherstellen } from "../modules/sicherung/index.ts";
import { dateispeicher } from "../modules/umzug/index.ts";
import { testServer } from "../test-server.ts";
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
    speicherIn(join("dateien", "papierkorb")),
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

const TAG = 24 * 3600_000;
const beschaedigen = (pfad: string) => {
  mkdirSync(dirname(pfad), { recursive: true });
  writeFileSync(pfad, "beschaedigt");
};

/** The two places without any import, and a clean-up at a time */
const ohneImport = () => {
  const { db } = testServer();
  const speicher = speicherIn("dateien");
  const papierkorb = speicherIn(join("dateien", "papierkorb"));
  const lauf = (jetzt: number) => originaldateienAufraeumen(db, speicher, papierkorb, jetzt);
  return { speicher, papierkorb, lauf };
};
const INHALT = new TextEncoder().encode("Sandra;01.09.2026");

it("a file binned while the clock ran years ahead goes 30 days after it is right again", async () => {
  const { papierkorb, lauf } = ohneImport();
  const sha = await papierkorb.speichern(INHALT);
  const voraus = new Date(Date.now() + 3650 * TAG);
  utimesSync(papierkorb.pfad(sha), voraus, voraus);
  const jetzt = Date.now();
  expect(await lauf(jetzt)).toEqual({ geloescht: 0 });
  expect(await lauf(jetzt + 29 * TAG)).toEqual({ geloescht: 0 });
  expect(await lauf(jetzt + 31 * TAG)).toEqual({ geloescht: 1 });
});

it("a damaged file does not replace the good one that waits in the bin", async () => {
  const { speicher, papierkorb, lauf } = ohneImport();
  const sha = await papierkorb.speichern(INHALT);
  beschaedigen(speicher.pfad(sha));
  await lauf(Date.now() + 2 * TAG);
  expect(await papierkorb.pruefen(sha)).toBe("ok");
  expect(await speicher.pruefen(sha)).toBe("fehlt");
});
