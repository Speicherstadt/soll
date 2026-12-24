import { existsSync, lstatSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { open, statfs } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as warten } from "node:timers/promises";
import { minuteInBerlin, plusTage, type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { isNotNull } from "drizzle-orm";
import { nurLesendOeffnen } from "../../db/oeffnen.ts";
import { betriebe } from "../../db/schema.ts";
import { DATENBANK, ordnerAnlegen, standardZiel } from "./index.ts";

const MINUTE = 60_000;
const STUNDE = 60 * MINUTE;

/** 3:15 on the clock in Berlin, as soll-backup.timer; the clocks never skip or repeat it */
const BEGINN = 3 * 60 + 15;

/** Free space a backup leaves, so it never takes the last bytes the server needs for stamps */
const RESERVE = 32 * 1024 * 1024;

/**
 * Only the server gives this name: `soll backup` without a target writes `soll-<instant>Z.db`, so a
 * backup made by hand is never taken for one of these. `.teil` is one still being written,
 * with the journal SQLite keeps beside it.
 */
const EIGENER_NAME =
  /^soll-auto-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z\.db(\.teil(?:-journal)?)?$/;

export type TaeglichDeps = {
  datenVerzeichnis: string;
  /** How many of its own backups stay, the new one included */
  behalten: number;
  /** How to start this program again, without arguments (src/serve.ts) */
  programm: readonly string[];
  /** Free bytes at a directory; replaced in tests */
  frei?: (ordner: string) => Promise<number>;
};

export type TaeglicheSicherung =
  | { art: "vorhanden" }
  | { art: "geschrieben"; ziel: string; bytes: number }
  | { art: "fehlgeschlagen"; grund: string };

type Stand = { pfad: string; zeit: number; teil: boolean };

/** The server's own regular files in `ordner`; links, directories and every other name are left out */
const eigeneStaende = (ordner: string): Stand[] =>
  !existsSync(ordner)
    ? []
    : readdirSync(ordner).flatMap((name) => {
        const [, tag, stunde, minute, sekunde, teil] = EIGENER_NAME.exec(name) ?? [];
        const zeit = Date.parse(`${tag}T${stunde}:${minute}:${sekunde}Z`);
        const pfad = join(ordner, name);
        if (Number.isNaN(zeit) || !lstatSync(pfad, { throwIfNoEntry: false })?.isFile()) return [];
        return [{ pfad, zeit, teil: teil !== undefined }];
      });

/** The day a backup counts for: from 3:15 in Berlin until 3:15 of the next day */
export const sicherungstag = (ms: number): Tag => {
  const tag = tagInBerlin(ms);
  return minuteInBerlin(ms) >= BEGINN ? tag : plusTage(tag, -1);
};

/** Bytes a non-root user can still write; a file system that tells no size does not stop a backup */
const freiPerStatfs = async (ordner: string): Promise<number> => {
  const { blocks, bavail, bsize } = await statfs(ordner);
  return blocks === 0 ? Number.POSITIVE_INFINITY : bavail * bsize;
};

const groesse = (pfad: string): number => statSync(pfad, { throwIfNoEntry: false })?.size ?? 0;

/**
 * Runs `soll backup <ziel>` as a process of its own: VACUUM INTO and the integrity check block the
 * thread they run on, and the server has to answer meanwhile. The command needs no key, so it gets
 * none. Returns null, or why it failed.
 */
const befehlSichern = async (deps: TaeglichDeps, ziel: string): Promise<string | null> => {
  const prozess = Bun.spawn([...deps.programm, "backup", ziel], {
    env: { SOLL_DATA_DIR: deps.datenVerzeichnis },
    stdin: "ignore",
    stdout: "ignore",
    stderr: "pipe",
    timeout: STUNDE,
  });
  const [ausgabe, code] = await Promise.all([new Response(prozess.stderr).text(), prozess.exited]);
  return code === 0 ? null : (/"grund":"(\w+)"/.exec(ausgabe)?.[1] ?? `exit ${code}`);
};

/**
 * Writes today's backup unless there is one: the files themselves say so, which outlasts a restart.
 * It gets its name only once it is checked and on the disk, so a crash or a full disk never leaves
 * half a file that counts as a backup.
 */
export const taeglichSichern = async (
  deps: TaeglichDeps,
  jetzt: number,
): Promise<TaeglicheSicherung> => {
  const ziel = standardZiel(deps.datenVerzeichnis, jetzt, "soll-auto");
  const ordner = dirname(ziel);
  const staende = eigeneStaende(ordner);
  const heute = sicherungstag(jetzt);
  if (staende.some((stand) => !stand.teil && sicherungstag(stand.zeit) === heute))
    return { art: "vorhanden" };

  if (!ordnerAnlegen(ordner)) return { art: "fehlgeschlagen", grund: "nicht_schreibbar" };
  for (const { pfad } of staende.filter((stand) => stand.teil)) rmSync(pfad, { force: true });
  const quelle = join(deps.datenVerzeichnis, DATENBANK);
  const noetig = groesse(quelle) + groesse(`${quelle}-wal`) + RESERVE;
  if ((await (deps.frei ?? freiPerStatfs)(ordner)) < noetig)
    return { art: "fehlgeschlagen", grund: "kein_platz" };

  const teil = `${ziel}.teil`;
  try {
    const grund = await befehlSichern(deps, teil);
    if (grund !== null) return { art: "fehlgeschlagen", grund };
    const datei = await open(teil, "r+");
    await datei.sync().finally(() => datei.close());
    renameSync(teil, ziel);
    return { art: "geschrieben", ziel, bytes: statSync(ziel).size };
  } finally {
    for (const pfad of [teil, `${teil}-journal`]) rmSync(pfad, { force: true });
  }
};

/** Whether a backup holds a business whose setup is finished */
const hatBetrieb = (pfad: string): boolean => {
  const { db, schliessen } = nurLesendOeffnen(pfad);
  try {
    return db.select().from(betriebe).where(isNotNull(betriebe.eingerichtetAm)).get() !== undefined;
  } finally {
    schliessen();
  }
};

/**
 * Removes the server's own backups beyond `behalten` and returns how many. `neu`, just written and
 * checked, always stays, also when a clock once set wrong left files with a later name.
 * Without a business in `neu` nothing goes: after a lost volume the server starts with an empty
 * database, and the older files are then the only ones with data.
 */
export const aufraeumen = (neu: string, behalten: number): number => {
  if (!hatBetrieb(neu)) return 0;
  const zuViele = eigeneStaende(dirname(neu))
    .filter((stand) => !stand.teil && stand.pfad !== neu)
    .sort((a, b) => b.zeit - a.zeit)
    .slice(behalten - 1);
  for (const { pfad } of zuViele) rmSync(pfad);
  return zuViele.length;
};

/** One look at the clock: true when the backup of the day is there, written now or before */
const lauf = async (
  deps: TaeglichDeps,
  jetzt: number,
  log: (zeile: string) => void,
): Promise<boolean> => {
  try {
    const ergebnis = await taeglichSichern(deps, jetzt);
    if (ergebnis.art === "vorhanden") return true;
    if (ergebnis.art === "fehlgeschlagen") {
      log(JSON.stringify({ msg: "backup failed", grund: ergebnis.grund }));
      return false;
    }
    log(JSON.stringify({ msg: "backup written", ziel: ergebnis.ziel, bytes: ergebnis.bytes }));
    const anzahl = aufraeumen(ergebnis.ziel, deps.behalten);
    if (anzahl > 0) log(JSON.stringify({ msg: "old backups removed", anzahl }));
    return true;
  } catch (fehler) {
    log(JSON.stringify({ msg: "backup failed", grund: String(fehler) }));
    return false;
  }
};

/**
 * Backs up once a day from 3:15 in Berlin, and at the start when the day has none yet; after a
 * failure it tries again an hour later. The next look begins after the last one ended, so two never
 * overlap. Returns the function that stops it.
 */
export const sicherungsSchleife = (
  deps: TaeglichDeps,
  jetzt: () => number,
  log: (zeile: string) => void,
  takt = { blickMs: MINUTE, nachFehlerMs: STUNDE },
): (() => void) => {
  const halt = new AbortController();
  const schleife = async () => {
    while (!halt.signal.aborted) {
      const pause = (await lauf(deps, jetzt(), log)) ? takt.blickMs : takt.nachFehlerMs;
      await warten(pause, undefined, { signal: halt.signal }).catch(() => undefined);
    }
  };
  void schleife();
  return () => halt.abort();
};
