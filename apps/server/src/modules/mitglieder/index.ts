import { randomBytes } from "node:crypto";
import { type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { and, asc, eq, gt, inArray, isNull } from "drizzle-orm";
import { darfEinladen, type Rolle } from "../../auth/rollen.ts";
import { user } from "../../db/auth-schema.ts";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { austritte, einladungen, mitgliedschaften } from "../../db/schema.ts";
import { sha256 } from "../audit/hash.ts";
import { type Kontext, schreiben } from "../audit/index.ts";
import { stempelausnahmeBegrenzen } from "./stempelausnahme.ts";

export {
  type Stempelausnahme,
  stempelausnahmeAm,
  stempelausnahmeBeginnen,
  stempelausnahmeBegrenzen,
  stempelausnahmenIn,
} from "./stempelausnahme.ts";

/** A membership with the last day of the person, null while nobody entered one (#180) */
export type Mitgliedschaft = typeof mitgliedschaften.$inferSelect & { letzterTag: Tag | null };

const spalten = {
  betriebId: mitgliedschaften.betriebId,
  nutzerId: mitgliedschaften.nutzerId,
  rolle: mitgliedschaften.rolle,
  seit: mitgliedschaften.seit,
  letzterTag: austritte.letzterTag,
};
const austritt = and(
  eq(austritte.betriebId, mitgliedschaften.betriebId),
  eq(austritte.nutzerId, mitgliedschaften.nutzerId),
);

/**
 * The membership of a person as recorded, also after they left: for reading and completing the
 * records. Whether they may still do or get anything is `aktivesMitglied`.
 */
export const mitgliedschaftVon = (
  db: Db,
  betriebId: string,
  nutzerId: string,
): Mitgliedschaft | undefined =>
  db
    .select(spalten)
    .from(mitgliedschaften)
    .leftJoin(austritte, austritt)
    .where(and(eq(mitgliedschaften.betriebId, betriebId), eq(mitgliedschaften.nutzerId, nutzerId)))
    .get();

/** Every membership of a business as recorded, also of those who left */
export const mitgliedschaftenIn = (db: Db, betriebId: string): Mitgliedschaft[] =>
  db
    .select(spalten)
    .from(mitgliedschaften)
    .leftJoin(austritte, austritt)
    .where(eq(mitgliedschaften.betriebId, betriebId))
    .all();

/** Whether a person belongs to the business on a day: up to and including their last one */
export const istDabei = ({ letzterTag }: { letzterTag: Tag | null }, tag: Tag): boolean =>
  letzterTag === null || letzterTag >= tag;

/** The membership of a person who belongs to the business now, or undefined once they left */
export const aktivesMitglied = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  jetzt: number,
): Mitgliedschaft | undefined => {
  const mitglied = mitgliedschaftVon(db, betriebId, nutzerId);
  return mitglied && istDabei(mitglied, tagInBerlin(jetzt)) ? mitglied : undefined;
};

export type MitgliedMitName = {
  nutzerId: string;
  name: string;
  rolle: string;
  letzterTag: Tag | null;
};

/** Everyone who is or was a member of a business, with the names of their accounts, by name */
export const mitgliederMitNamen = (db: Db, betriebId: string): MitgliedMitName[] =>
  db
    .select({
      nutzerId: mitgliedschaften.nutzerId,
      name: user.name,
      rolle: mitgliedschaften.rolle,
      letzterTag: austritte.letzterTag,
    })
    .from(mitgliedschaften)
    .innerJoin(user, eq(user.id, mitgliedschaften.nutzerId))
    .leftJoin(austritte, austritt)
    .where(eq(mitgliedschaften.betriebId, betriebId))
    .orderBy(user.name)
    .all();

/** Who belongs to the business on a day, by name */
export const mitgliederAm = (db: Db, betriebId: string, tag: Tag): MitgliedMitName[] =>
  mitgliederMitNamen(db, betriebId).filter((m) => istDabei(m, tag));

/** The usernames people without an e-mail address sign in with, for the owner (#180) */
export const benutzernamenIn = (db: Db, betriebId: string): Map<string, string | null> =>
  new Map(
    db
      .select({ nutzerId: mitgliedschaften.nutzerId, benutzername: user.username })
      .from(mitgliedschaften)
      .innerJoin(user, eq(user.id, mitgliedschaften.nutzerId))
      .where(eq(mitgliedschaften.betriebId, betriebId))
      .all()
      .map(({ nutzerId, benutzername }) => [nutzerId, benutzername]),
  );

/**
 * The names of accounts, for who changed what: also of someone who has left the business since,
 * whose changes stay visible
 */
export const namenVon = (db: Db, nutzerIds: readonly string[]): Map<string, string> =>
  nutzerIds.length === 0
    ? new Map()
    : new Map(
        db
          .select({ id: user.id, name: user.name })
          .from(user)
          .where(inArray(user.id, [...new Set(nutzerIds)]))
          .all()
          .map(({ id, name }) => [id, name]),
      );

/** The e-mail address of an account, as Better Auth keeps it */
export const adresseVon = (db: Db, nutzerId: string): string | null =>
  db.select({ email: user.email }).from(user).where(eq(user.id, nutzerId)).get()?.email ?? null;

/**
 * Mirrors a member and role of Better Auth into Soll's table, so each change stands in the audit
 * chain; called wherever src/auth/ writes a member. Any change of role ends „stempelt nicht“ (#141),
 * so an owner who becomes an employee is recorded again from today, without anyone thinking of it.
 */
export const mitgliedschaftSpiegeln = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  nutzerId: string,
  rolle: string,
): void => {
  const bisher = mitgliedschaftVon(db, kontext.betriebId, nutzerId);
  if (bisher?.rolle === rolle) return;
  stempelausnahmeBegrenzen(db, schreibDb, kontext, nutzerId);
  schreiben(schreibDb, kontext, (s) =>
    bisher
      ? s.aendern("mitgliedschaften", { nutzerId }, { rolle })
      : s.einfuegen("mitgliedschaften", {
          betriebId: kontext.betriebId,
          nutzerId,
          rolle,
          seit: kontext.jetzt,
        }),
  );
};

/** An invitation is valid for a week unless the business chooses otherwise */
export const EINLADUNG_GUELTIG_MS = 7 * 24 * 60 * 60 * 1000;

export type Einladung = typeof einladungen.$inferSelect;

type NeueEinladung = { rolle: Rolle; name: string };
/** A new invitation with its role as asked for, one Soll knows */
export type NeueEinladungMitToken = { einladung: Einladung & { rolle: Rolle }; token: string };

/**
 * Invitations by link or QR code for people without e-mail, all in one transaction (one or a list
 * from the setup, S-303): each token goes into its link and only its hash into the database
 */
export const einladungenErstellen = (
  schreibDb: SchreibDb,
  kontext: Kontext,
  personen: readonly NeueEinladung[],
): NeueEinladungMitToken[] =>
  schreiben(schreibDb, kontext, (s) =>
    personen.map((angaben) => {
      const token = randomBytes(32).toString("base64url");
      const einladung = s.einfuegen("einladungen", {
        betriebId: kontext.betriebId,
        einladungId: crypto.randomUUID(),
        tokenHash: sha256(token),
        rolle: angaben.rolle,
        name: angaben.name,
        erstelltVon: kontext.akteur,
        gueltigBis: kontext.jetzt + EINLADUNG_GUELTIG_MS,
      });
      return { einladung: { ...einladung, rolle: angaben.rolle }, token };
    }),
  );

export const einladungErstellen = (
  schreibDb: SchreibDb,
  kontext: Kontext,
  angaben: NeueEinladung,
): NeueEinladungMitToken =>
  einladungenErstellen(schreibDb, kontext, [angaben])[0] as NeueEinladungMitToken;

export type EinladungErgebnis =
  | { ok: true; einladung: Einladung }
  | { ok: false; grund: "unbekannt" | "abgelaufen" | "angenommen" };

/**
 * Whether whoever made an invitation could still make it: their leaving or a smaller role ends the
 * links they handed out, or they could come back in through one of them (#180)
 */
const nochEingeladen = (db: Db, einladung: Einladung, jetzt: number): boolean => {
  const von = aktivesMitglied(db, einladung.betriebId, einladung.erstelltVon, jetzt);
  return von !== undefined && darfEinladen(von.rolle, einladung.rolle);
};

/** The invitation a token names, if it is still open */
export const einladungFinden = (db: Db, token: string, jetzt: number): EinladungErgebnis => {
  const einladung = db
    .select()
    .from(einladungen)
    .where(eq(einladungen.tokenHash, sha256(token)))
    .get();
  if (!einladung) return { ok: false, grund: "unbekannt" };
  if (einladung.angenommenVon) return { ok: false, grund: "angenommen" };
  if (einladung.gueltigBis <= jetzt) return { ok: false, grund: "abgelaufen" };
  if (!nochEingeladen(db, einladung, jetzt)) return { ok: false, grund: "unbekannt" };
  return { ok: true, einladung };
};

/** The invitations someone could still accept, the next to expire first; never their links */
export const offeneEinladungen = (db: Db, betriebId: string, jetzt: number): Einladung[] =>
  db
    .select()
    .from(einladungen)
    .where(
      and(
        eq(einladungen.betriebId, betriebId),
        isNull(einladungen.angenommenVon),
        gt(einladungen.gueltigBis, jetzt),
      ),
    )
    .orderBy(asc(einladungen.gueltigBis), asc(einladungen.name))
    .all()
    .filter((einladung) => nochEingeladen(db, einladung, jetzt));

export type WiderrufErgebnis =
  | { ok: true }
  | { ok: false; grund: "unbekannt" | "angenommen" | "keine_berechtigung" };

/**
 * Revokes an open invitation: the row goes, so its link names nothing any more. Caller and
 * invitation are read while the write that deletes it holds the lock, so it comes before an acceptance or finds
 * it accepted.
 */
export const einladungWiderrufen = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  einladungId: string,
): WiderrufErgebnis =>
  schreiben(schreibDb, kontext, (s): WiderrufErgebnis => {
    const { betriebId, akteur, jetzt } = kontext;
    const wer = aktivesMitglied(db, betriebId, akteur, jetzt);
    const einladung = db
      .select()
      .from(einladungen)
      .where(and(eq(einladungen.betriebId, betriebId), eq(einladungen.einladungId, einladungId)))
      .get();
    if (!einladung) return { ok: false, grund: "unbekannt" };
    if (!wer || !darfEinladen(wer.rolle, einladung.rolle))
      return { ok: false, grund: "keine_berechtigung" };
    if (einladung.angenommenVon) return { ok: false, grund: "angenommen" };
    s.loeschen("einladungen", { einladungId });
    return { ok: true };
  });
