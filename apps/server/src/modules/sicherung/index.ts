import { accessSync, constants, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { bestandPruefen, datenbankKopieren, oeffneDatenbank } from "../../db/oeffnen.ts";
import { auditGlieder, betriebe } from "../../db/schema.ts";
import { kettePruefen } from "../audit/index.ts";

/** The database file in a data directory (src/main.ts opens the same) */
export const DATENBANK = "soll.db";

export type Sicherung =
  | { ok: true; ziel: string; bytes: number }
  | { ok: false; grund: "quelle_fehlt" | "ziel_vorhanden" | "nicht_schreibbar" | "kaputt" };

export type Wiederherstellung =
  | { ok: true; ziel: string; betriebe: { betriebId: string; befunde: number }[] }
  | {
      ok: false;
      grund:
        | "quelle_fehlt"
        | "ziel_vorhanden"
        | "nicht_lesbar"
        | "nicht_schreibbar"
        | "neuere_version"
        | "kaputt"
        | "keine_soll_datenbank";
    };

/** `backups/soll-2026-11-20T03-15-07Z.db` in the data directory: sorts by time, no colons */
export const standardZiel = (datenVerzeichnis: string, jetzt: number, name = "soll"): string =>
  join(
    datenVerzeichnis,
    "backups",
    `${name}-${new Date(jetzt).toISOString().slice(0, 19).replaceAll(":", "-")}Z.db`,
  );

/** The codes with which SQLite could not write the copy; any other error is about the source */
const SCHREIBFEHLER =
  /^SQLITE_(FULL|CANTOPEN|READONLY|PERM|IOERR_(WRITE|FSYNC|DIR_FSYNC|TRUNCATE|DELETE|CLOSE))/;

const kopierGrund = (fehler: unknown): "nicht_schreibbar" | "kaputt" =>
  SCHREIBFEHLER.test(String((fehler as { code?: unknown }).code)) ? "nicht_schreibbar" : "kaputt";

/** Creates a directory with its parents, or says that it cannot */
export const ordnerAnlegen = (ordner: string): boolean => {
  try {
    mkdirSync(ordner, { recursive: true });
    return true;
  } catch {
    return false;
  }
};

/**
 * Writes a consistent copy of the live database to `ziel` (VACUUM INTO, also while the server
 * writes) and checks it; an existing file is never overwritten, a missing database never created
 */
export const sichern = (quelle: string, ziel: string): Sicherung => {
  if (!existsSync(quelle)) return { ok: false, grund: "quelle_fehlt" };
  if (existsSync(ziel)) return { ok: false, grund: "ziel_vorhanden" };
  if (!ordnerAnlegen(dirname(ziel))) return { ok: false, grund: "nicht_schreibbar" };
  try {
    datenbankKopieren(quelle, ziel);
  } catch (fehler) {
    rmSync(ziel, { force: true });
    return { ok: false, grund: kopierGrund(fehler) };
  }
  if (!["soll", "neuer"].includes(bestandPruefen(ziel))) {
    rmSync(ziel, { force: true });
    return { ok: false, grund: "kaputt" };
  }
  return { ok: true, ziel, bytes: statSync(ziel).size };
};

/** Whether this user may read the file: a backup root brought back is intact, only closed to Soll */
const lesbar = (pfad: string): boolean => {
  try {
    accessSync(pfad, constants.R_OK);
    return true;
  } catch {
    return false;
  }
};

/** The database and the files SQLite keeps beside it; any of them makes a directory taken */
const belegt = (ziel: string): boolean =>
  [ziel, `${ziel}-wal`, `${ziel}-shm`, `${ziel}-journal`].some((pfad) => existsSync(pfad));

/** Every business with a chain or a row, so a business whose row was removed is still checked */
const kettenPruefen = (ziel: string, jetzt: number) => {
  const offen = oeffneDatenbank(ziel, jetzt);
  try {
    const ids = new Set(
      [
        ...offen.db.selectDistinct({ id: auditGlieder.betriebId }).from(auditGlieder).all(),
        ...offen.db.select({ id: betriebe.betriebId }).from(betriebe).all(),
      ].map((zeile) => zeile.id),
    );
    return [...ids]
      .sort()
      .map((betriebId) => ({ betriebId, befunde: kettePruefen(offen.db, betriebId).length }));
  } finally {
    offen.schliessen();
  }
};

/**
 * Puts a backup into an empty data directory: refuses one that holds a database (the running
 * server's, or a restore half done), a file that is not intact, another app's database and one of a
 * newer version, and says when it cannot write there, so nobody throws a good backup away; then
 * opens it as the server would (newer migrations applied) and checks every business's chain
 */
export const wiederherstellen = (
  quelle: string,
  datenVerzeichnis: string,
  jetzt: number,
): Wiederherstellung => {
  if (!existsSync(quelle)) return { ok: false, grund: "quelle_fehlt" };
  const ziel = join(datenVerzeichnis, DATENBANK);
  if (belegt(ziel)) return { ok: false, grund: "ziel_vorhanden" };
  if (!lesbar(quelle)) return { ok: false, grund: "nicht_lesbar" };
  const bestand = bestandPruefen(quelle);
  if (bestand === "kaputt") return { ok: false, grund: "kaputt" };
  if (bestand === "fremd") return { ok: false, grund: "keine_soll_datenbank" };
  if (bestand === "neuer") return { ok: false, grund: "neuere_version" };
  if (!ordnerAnlegen(datenVerzeichnis)) return { ok: false, grund: "nicht_schreibbar" };
  try {
    datenbankKopieren(quelle, ziel);
    return { ok: true, ziel, betriebe: kettenPruefen(ziel, jetzt) };
  } catch (fehler) {
    for (const pfad of [ziel, `${ziel}-wal`, `${ziel}-shm`]) rmSync(pfad, { force: true });
    return { ok: false, grund: kopierGrund(fehler) };
  }
};
