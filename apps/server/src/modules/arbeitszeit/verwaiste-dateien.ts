import { mkdir, rename, utimes } from "node:fs/promises";
import { dirname } from "node:path";
import type { AuflistbarerDateispeicher } from "@speicherstadt/gobd-kern/dateispeicher";
import { eq } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { importe } from "../../db/schema.ts";
import { mitOriginaldateien } from "./originaldateien.ts";

/*
 * Original files no import names (any more): those of imports removed, and those left when a
 * takeover was refused, the server stopped in between or a deletion failed. Read from the storage
 * itself, so what one run misses the next one finds.
 *
 * They wait in a bin before they go: a server started with an empty database, or on an older backup,
 * does not know the files of later imports, and no backup of the database holds them. Once the
 * database names one again, it comes back by itself.
 */

const TAG_MS = 24 * 60 * 60_000;

/** How long a file may lie without its import: it is stored first, the rows follow */
const SCHONFRIST_MS = TAG_MS;

/** How long a file waits in the bin, for an operator to notice a wrong or missing database */
const PAPIERKORB_MS = 30 * TAG_MS;

type Ablage = Pick<
  AuflistbarerDateispeicher,
  "auflisten" | "entfernen" | "restEntfernen" | "pfad" | "pruefen"
>;

const genannt = (db: Db, sha256: string): boolean =>
  db
    .select({ id: importe.importId })
    .from(importe)
    .where(eq(importe.dateiSha256, sha256))
    .limit(1)
    .get() !== undefined;

/** A file from a time when the clock was ahead counts from now, or it would stay for years */
const zeitRichten = async (ablage: Ablage, sha256: string, geaendert: Date, jetzt: number) => {
  const ab = new Date(jetzt);
  if (geaendert > ab) await utimes(ablage.pfad(sha256), ab, ab);
};

const verschieben = async (von: Ablage, nach: Ablage, sha256: string) => {
  await mkdir(dirname(nach.pfad(sha256)), { recursive: true, mode: 0o750 });
  await rename(von.pfad(sha256), nach.pfad(sha256));
};

/** Brings back what the database names again and deletes what waited long enough; how many it deleted */
const papierkorbLeeren = async (db: Db, speicher: Ablage, papierkorb: Ablage, jetzt: number) => {
  const geloescht: string[] = [];
  for await (const eintrag of papierkorb.auflisten()) {
    // only plain files under their hash: Soll does not encrypt the store
    if (eintrag.art !== "datei") continue;
    const { sha256 } = eintrag;
    await mitOriginaldateien(async () => {
      if (genannt(db, sha256)) {
        if ((await speicher.pruefen(sha256)) !== "ok")
          await verschieben(papierkorb, speicher, sha256);
        else await papierkorb.entfernen(sha256);
        return;
      }
      await zeitRichten(papierkorb, sha256, eintrag.geaendert, jetzt);
      if (jetzt - eintrag.geaendert.getTime() < PAPIERKORB_MS) return;
      await papierkorb.entfernen(sha256);
      geloescht.push(sha256);
    });
  }
  return geloescht.length;
};

/** One clean-up of the original files (docs/loeschkonzept.md) */
export const originaldateienAufraeumen = async (
  db: Db,
  speicher: Ablage,
  papierkorb: Ablage,
  jetzt: number,
): Promise<{ geloescht: number }> => {
  const geloescht = await papierkorbLeeren(db, speicher, papierkorb, jetzt);
  for await (const eintrag of speicher.auflisten()) {
    const alt = jetzt - eintrag.geaendert.getTime() >= SCHONFRIST_MS;
    if (eintrag.art === "rest") {
      if (alt) await speicher.restEntfernen(eintrag.name);
      continue;
    }
    if (eintrag.art !== "datei") continue;
    const { sha256 } = eintrag;
    await mitOriginaldateien(async () => {
      if (genannt(db, sha256)) return;
      await zeitRichten(speicher, sha256, eintrag.geaendert, jetzt);
      if (!alt) return;
      // a damaged file never replaces a good one that waits already
      const beschaedigt = (await speicher.pruefen(sha256)) === "beschädigt";
      if (beschaedigt && (await papierkorb.pruefen(sha256)) === "ok") {
        await speicher.entfernen(sha256);
        return;
      }
      // its time in the bin counts from now, not from the import
      const ab = new Date(jetzt);
      await utimes(speicher.pfad(sha256), ab, ab);
      await verschieben(speicher, papierkorb, sha256);
    });
  }
  return { geloescht };
};
