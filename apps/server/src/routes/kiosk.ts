import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { stempeln, tagLesen } from "../modules/arbeitszeit/index.ts";
import { betriebLesen, modulAktiv } from "../modules/betrieb/index.ts";
import { namenVon } from "../modules/mitglieder/index.ts";
import { istPin } from "../modules/pin/index.ts";
import {
  type Ausweis,
  belegAusstellen,
  erkennen,
  FEHLVERSUCHE_BIS_SPERRE,
  koppeln,
  schonAusWarteschlange,
  type Terminal,
  type TerminalSchluessel,
  terminalVonToken,
} from "../modules/terminal/index.ts";
import { offlineRoute, schluesselRoute } from "./kiosk-offline.ts";
import { koerperVorab } from "./kontext.ts";
import { art, zeitpunkt } from "./stempel-antwort.ts";

/** A call of a paired terminal: its row, found by its device token */
export type KioskAnfrage = { Variables: { terminal: Terminal } };

export const kopplungSchema = z.object({ code: z.string().min(1).max(40) }).strict();
const hex = (zeichen: number) => z.string().regex(new RegExp(`^[0-9a-fA-F]{${zeichen}}$`));
const pin = z.string().refine(istPin);
/** A card's UID alone is no identification: it comes with a PIN, or the card sends SUN (S-802) */
export const ausweisSchema = z.union([
  z.object({ pin }).strict(),
  z.object({ qr: z.string().min(1).max(200) }).strict(),
  z.object({ karte: z.string().min(1).max(40), pin }).strict(),
  z.object({ sun: z.object({ e: hex(32), c: hex(16) }).strict() }).strict(),
  z.object({ beleg: z.string().min(1).max(400) }).strict(),
]);
/**
 * A credential from the offline queue (S-803), once opened: the same as online, but no receipt,
 * which holds only 20 seconds after a SUN message
 */
const offlineAusweisSchema = z.union([
  z.object({ pin }).strict(),
  z.object({ qr: z.string().min(1).max(200) }).strict(),
  z.object({ karte: z.string().min(1).max(40), pin }).strict(),
  z.object({ sun: z.object({ e: hex(32), c: hex(16) }).strict() }).strict(),
]);
const offlineAusweisAus = (klartext: string) => {
  try {
    const gelesen = offlineAusweisSchema.safeParse(JSON.parse(klartext));
    return gelesen.success ? gelesen.data : null;
  } catch {
    return null;
  }
};
export const stempelSchema = z
  .object({ ausweis: ausweisSchema, art, geraetZeitpunkt: zeitpunkt.optional() })
  .strict();

const STEMPEL_STATUS = {
  unbekannt: 404,
  keine_berechtigung: 403,
  zukunft: 422,
  abgeschlossen: 409,
  veraltet: 409,
  doppelt: 409,
} as const;

/**
 * A paired terminal: `Authorization: Bearer <device token>`, not revoked, its business's module
 * Terminal on. A device token opens these routes and nothing else of the API. As in `angemeldet`
 * (kontext.ts), what counts is the pairing once the body has arrived in full.
 */
const gekoppelt =
  (db: Db): MiddlewareHandler<KioskAnfrage> =>
  async (c, next) => {
    const token = /^Bearer (\S+)$/.exec(c.req.header("authorization") ?? "")?.[1];
    const finden = () => (token ? terminalVonToken(db, token) : undefined);
    if (!finden()) return c.json({ fehler: "terminal_unbekannt" }, 401);
    const gelesen = await koerperVorab(c);
    if (typeof gelesen !== "boolean") return gelesen;
    const terminal = finden();
    if (!terminal) return c.json({ fehler: "terminal_unbekannt" }, 401);
    if (!modulAktiv(db, terminal.betriebId, "terminal"))
      return c.json({ fehler: "modul_aus", modul: "terminal" }, 403);
    c.set("terminal", terminal);
    await next();
  };

/** Stamping needs the module Arbeitszeit too: the stamps belong to it */
const arbeitszeit =
  (db: Db): MiddlewareHandler<KioskAnfrage> =>
  async (c, next) => {
    if (!modulAktiv(db, c.get("terminal").betriebId, "arbeitszeit"))
      return c.json({ fehler: "modul_aus", modul: "arbeitszeit" }, 403);
    await next();
  };

/** What the person sees after being recognised: their name and the running day, nothing more */
const personUndTag = (db: Db, betriebId: string, nutzerId: string, jetzt: number) => {
  const tag = tagLesen(db, betriebId, nutzerId, undefined, jetzt);
  return {
    person: { nutzerId, name: namenVon(db, [nutzerId]).get(nutzerId) ?? "" },
    tag: tag && { tag: tag.tag, jetzt: tag.jetzt, sollMinuten: tag.sollMinuten, stand: tag.stand },
  };
};

/**
 * The tablet's side (S-801, S-802) under /api/v1/kiosk: trading a pairing code for a device token,
 * then, with the token, the terminal itself, recognising a person by PIN, QR code or NFC card and
 * stamping for them (`quelle` "terminal" with the terminal's id), and taking what the tablet kept
 * while it had no network (S-803, kiosk-offline.ts). Every refusal says why, so the
 * kiosk can show it; a refused card says no more than a wrong PIN.
 */
export const kioskRouten = (
  db: Db,
  schreibDb: SchreibDb,
  jetzt: () => number,
  schluessel: TerminalSchluessel,
) => {
  const erkannt = (terminal: Terminal, ausweis: Ausweis) =>
    erkennen(db, schreibDb, terminal, ausweis, schluessel, jetzt());
  /** A SUN message counts once: the kiosk stamps with the receipt instead (beleg.ts) */
  const beleg = (terminal: Terminal, ausweis: Ausweis, nutzerId: string) =>
    "sun" in ausweis
      ? {
          beleg: belegAusstellen(
            schluessel.beleg,
            { terminalId: terminal.terminalId, nutzerId },
            jetzt(),
          ),
        }
      : {};
  const abgelehnt = (ergebnis: Exclude<ReturnType<typeof erkannt>, { ok: true }>) =>
    ergebnis.grund === "gesperrt"
      ? ({ fehler: "gesperrt", gesperrtBis: ergebnis.gesperrtBis } as const)
      : ({
          fehler: "unbekannt",
          rest: FEHLVERSUCHE_BIS_SPERRE - ergebnis.fehlversuche,
        } as const);
  return new Hono<KioskAnfrage>()
    .post("/koppeln", async (c) => {
      const eingabe = kopplungSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const ergebnis = koppeln(db, schreibDb, eingabe.data.code, jetzt());
      if (!ergebnis.ok)
        return ergebnis.grund === "modul_aus"
          ? c.json({ fehler: "modul_aus", modul: "terminal" }, 403)
          : c.json({ fehler: "code_ungueltig" }, 404);
      const { terminal, token } = ergebnis;
      const betrieb = betriebLesen(db, terminal.betriebId)?.name ?? "";
      return c.json({ token, terminalId: terminal.terminalId, name: terminal.name, betrieb }, 201);
    })
    .use(gekoppelt(db))
    .get("/", (c) => {
      const terminal = c.get("terminal");
      const gesperrt = terminal.gesperrtBis !== null && terminal.gesperrtBis > jetzt();
      return c.json({
        terminalId: terminal.terminalId,
        name: terminal.name,
        betrieb: betriebLesen(db, terminal.betriebId)?.name ?? "",
        gesperrtBis: gesperrt ? terminal.gesperrtBis : null,
        // the key the tablet encrypts each credential of its offline queue to (S-803)
        ausweisSchluessel: schluessel.ausweis.oeffentlich,
      });
    })
    .put("/schluessel", schluesselRoute(db, schreibDb, jetzt))
    .post(
      "/offline",
      arbeitszeit(db),
      offlineRoute({ db, schreibDb, schluessel, jetzt, ausweisAus: offlineAusweisAus }),
    )
    .post("/erkennen", arbeitszeit(db), async (c) => {
      const eingabe = ausweisSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const terminal = c.get("terminal");
      const ergebnis = erkannt(terminal, eingabe.data);
      if (!ergebnis.ok)
        return c.json(abgelehnt(ergebnis), ergebnis.grund === "gesperrt" ? 423 : 401);
      return c.json(
        {
          ...personUndTag(db, terminal.betriebId, ergebnis.nutzerId, jetzt()),
          ...beleg(terminal, eingabe.data, ergebnis.nutzerId),
        },
        200,
      );
    })
    .post("/stempeln", arbeitszeit(db), async (c) => {
      const eingabe = stempelSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const terminal = c.get("terminal");
      const ergebnis = erkannt(terminal, eingabe.data.ausweis);
      if (!ergebnis.ok)
        return c.json(abgelehnt(ergebnis), ergebnis.grund === "gesperrt" ? 423 : 401);
      // the person stamps, through the terminal: they are the actor, the row names the terminal
      const kontext = { betriebId: terminal.betriebId, akteur: ergebnis.nutzerId, jetzt: jetzt() };
      const { art, geraetZeitpunkt } = eingabe.data;
      const da = schonAusWarteschlange(
        db,
        terminal.betriebId,
        ergebnis.nutzerId,
        art,
        geraetZeitpunkt,
        kontext.jetzt,
      );
      const stempel = da
        ? { ok: true as const, stempel: da }
        : stempeln(db, schreibDb, kontext, {
            art,
            geraetZeitpunkt: geraetZeitpunkt ?? null,
            quelle: "terminal",
            terminalId: terminal.terminalId,
          });
      if (!stempel.ok) return c.json({ fehler: stempel.grund }, STEMPEL_STATUS[stempel.grund]);
      const rest = personUndTag(db, terminal.betriebId, ergebnis.nutzerId, kontext.jetzt);
      return c.json({ stempel: stempel.stempel, ...rest }, 201);
    });
};
