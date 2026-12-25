import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import type { Kontext } from "../audit/index.ts";
import { betriebeMitModul } from "../betrieb/index.ts";
import type { Mailer } from "../mail/index.ts";
import { type Erreichbar, personenDaten } from "./daten.ts";
import { regelnVon } from "./einstellungen.ts";
import { type Art, type Faellig, faelligeErinnerungen, schluesselVon } from "./faellig.ts";
import { textVon, zielVon } from "./texte.ts";
import { erinnertIn, vermerken, vermerkZuruecknehmen } from "./vermerk.ts";
import type { VapidPaar } from "./webpush.ts";
import { anGeraete, type Kanal, type Nachricht, type PushSenden, perMail } from "./zustellen.ts";

export type { PushSenden } from "./zustellen.ts";

export type LaufDeps = {
  db: Db;
  schreibDb: SchreibDb;
  geheimerSchluessel: Uint8Array;
  vapid: VapidPaar;
  /** where the instance is reached, for the link in a mail */
  url: string;
  /** the VAPID contact, from `vapidKontakt` */
  kontakt: string;
  push: PushSenden;
  mail: Mailer | null;
};

export type Gesendet = {
  betriebId: string;
  nutzerId: string;
  art: Art;
  kanal: Kanal;
};

/** The push service in production: one POST per message (RFC 8030, Section 5) */
export const pushPerFetch: PushSenden = async (anfrage) => {
  try {
    const antwort = await fetch(anfrage.url, {
      method: "POST",
      headers: anfrage.headers,
      body: new Blob([new Uint8Array(anfrage.body)]),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    return { status: antwort.status };
  } catch {
    return { status: 0 };
  }
};

/** A reminder as a message: its text in each language and where a tap leads */
const nachrichtVon = (e: Faellig): Nachricht => ({
  text: (sprache) => textVon(e, sprache),
  ziel: zielVon(e),
  tag: e.art,
});

const zustellen = async (
  deps: LaufDeps,
  kontext: Kontext,
  p: Erreichbar,
  e: Faellig,
): Promise<Kanal> => {
  const nachricht = nachrichtVon(e);
  const push = { vapid: deps.vapid, kontakt: deps.kontakt, senden: deps.push };
  if (await anGeraete({ schreibDb: deps.schreibDb, push }, kontext, p.abos, nachricht))
    return "push";
  if (await perMail(deps.mail, deps.url, p.adresse, nachricht)) return "mail";
  return "keiner";
};

/** Reminders that reached nobody: when to try each again, and the wait after a further failure */
type Wartend = Map<string, { ab: number; danach: number }>;

export type LaufOptionen = {
  log?: (zeile: string) => void;
  /** kept from run to run by the loop; without it every run tries again */
  wartend?: Wartend;
};

/**
 * The first wait after a failure and the longest. Each try writes two links to the audit chain, so
 * the wait doubles: an outage of a minute costs little, one of weeks does not fill the chain.
 */
const ERSTE_WARTEZEIT = 10 * 60_000;
const LAENGSTE_WARTEZEIT = 6 * 60 * 60_000;

const fehlerZeile = (fehler: unknown): string =>
  JSON.stringify({ msg: "erinnerungen fehlgeschlagen", fehler: String(fehler) });

/** Notes and sends one reminder; null when another run has it. The note stays only if it arrived. */
const erinnern = async (
  deps: LaufDeps,
  kontext: Kontext,
  p: Erreichbar,
  e: Faellig,
  log: (zeile: string) => void,
): Promise<Kanal | null> => {
  const vermerk = vermerken(deps.schreibDb, kontext, e);
  if (vermerk === null) return null;
  const kanal = await zustellen(deps, kontext, p, e).catch((fehler): Kanal => {
    log(fehlerZeile(fehler));
    return "keiner";
  });
  if (kanal === "keiner") vermerkZuruecknehmen(deps.schreibDb, kontext, vermerk);
  return kanal;
};

const betriebLauf = async (
  deps: LaufDeps,
  betriebId: string,
  jetzt: number,
  { log = console.log, wartend = new Map() }: LaufOptionen,
) => {
  const personen = personenDaten(
    deps.db,
    deps.geheimerSchluessel,
    betriebId,
    jetzt,
    deps.mail !== null,
  );
  const faellig = faelligeErinnerungen({
    jetzt,
    regeln: regelnVon(deps.db, betriebId),
    personen,
    erinnert: erinnertIn(deps.db, betriebId, jetzt),
  });
  const kontext: Kontext = { betriebId, akteur: "system", jetzt };
  const gesendet: Gesendet[] = [];
  for (const e of faellig) {
    const p = personen.find((person) => person.nutzerId === e.nutzerId);
    const schluessel = `${betriebId} ${schluesselVon(e)}`;
    const bisher = wartend.get(schluessel);
    if (!p || (bisher && jetzt < bisher.ab)) continue;
    const kanal = await erinnern(deps, kontext, p, e, log);
    if (kanal === null) continue;
    gesendet.push({ betriebId, nutzerId: e.nutzerId, art: e.art, kanal });
    const warten = bisher?.danach ?? ERSTE_WARTEZEIT;
    if (kanal === "keiner")
      wartend.set(schluessel, {
        ab: jetzt + warten,
        danach: Math.min(2 * warten, LAENGSTE_WARTEZEIT),
      });
    else wartend.delete(schluessel);
  }
  return gesendet;
};

/**
 * One run over every business that uses working time: what is due is noted, then sent. It reads
 * stamps and never writes one (CLAUDE.md: never stamp out automatically). A business whose run fails
 * is logged and does not keep the others from theirs.
 */
export const erinnerungsLauf = async (
  deps: LaufDeps,
  jetzt: number,
  optionen: LaufOptionen = {},
): Promise<Gesendet[]> => {
  const { log = console.log } = optionen;
  const alle: Gesendet[] = [];
  for (const betriebId of betriebeMitModul(deps.db, "arbeitszeit")) {
    try {
      alle.push(...(await betriebLauf(deps, betriebId, jetzt, optionen)));
    } catch (fehler) {
      log(fehlerZeile(fehler));
    }
  }
  return alle;
};

/**
 * Runs `erinnerungsLauf` every minute; a run still going when the next is due is not doubled.
 * Returns the function that stops it.
 */
export const erinnerungsSchleife = (
  deps: LaufDeps,
  jetzt: () => number,
  log: (zeile: string) => void,
  intervallMs = 60_000,
): (() => void) => {
  const wartend: Wartend = new Map();
  let laeuft = false;
  const takt = setInterval(() => {
    if (laeuft) return;
    laeuft = true;
    erinnerungsLauf(deps, jetzt(), { log, wartend })
      .then((gesendet) => {
        // who and what stay out of the log; only how many went out by which way
        for (const kanal of ["push", "mail", "keiner"] as const) {
          const anzahl = gesendet.filter((g) => g.kanal === kanal).length;
          if (anzahl > 0) log(JSON.stringify({ msg: "erinnerungen", kanal, anzahl }));
        }
      })
      .catch((fehler) => log(fehlerZeile(fehler)))
      .finally(() => {
        laeuft = false;
      });
  }, intervallMs);
  return () => clearInterval(takt);
};
