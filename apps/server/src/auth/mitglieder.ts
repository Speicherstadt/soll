import { type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { and, eq, inArray, lt } from "drizzle-orm";
import { member, session, user } from "../db/auth-schema.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { austritte } from "../db/schema.ts";
import { type Kontext, schreiben } from "../modules/audit/index.ts";
import { arbeitszeitPflichtWahren } from "../modules/betrieb/index.ts";
import {
  aktivesMitglied,
  einladungFinden,
  type Mitgliedschaft,
  mitgliedschaftenIn,
  mitgliedschaftSpiegeln,
  mitgliedschaftVon,
  stempelausnahmeBeginnen,
  stempelausnahmeBegrenzen,
} from "../modules/mitglieder/index.ts";
import { ausgeschieden } from "./betriebe.ts";
import { inEinem } from "./passwort.ts";
import { darf, darfEinladen, nurInhaber, type Rolle, rollenVon } from "./rollen.ts";

/*
 * Role changes, leaving a business and accepting an invitation (#180). Better Auth keeps the member,
 * Soll the membership and the last day in the audit chain; both are written in one transaction on
 * the one writable connection, so two requests at once cannot take the last owner away or accept an
 * invitation that was just revoked. Better Auth's own routes for this stay off (auth.ts): they know
 * neither the last day nor who may touch whom.
 */

export type MitgliedErgebnis =
  | { ok: true }
  | { ok: false; grund: "unbekannt" | "keine_berechtigung" | "letzter_inhaber" | "nur_inhaber" };

/** Who asks, with the session they ask in; null for a token, which none of the routes here takes */
export type Aufrufer = Kontext & { sitzungId: string | null };

/**
 * The caller as they are inside the transaction that writes. The route checked them once the body was
 * there (routes/kontext.ts); here nothing can come between the check and the write.
 */
const aufruferIn = (db: Db, wer: Aufrufer): Mitgliedschaft | undefined => {
  const sitzung = and(eq(session.id, wer.sitzungId ?? ""), eq(session.userId, wer.akteur));
  if (!db.select({ id: session.id }).from(session).where(sitzung).get()) return undefined;
  return aktivesMitglied(db, wer.betriebId, wer.akteur, wer.jetzt);
};

const fehler = (grund: Extract<MitgliedErgebnis, { ok: false }>["grund"]) =>
  ({ ok: false, grund }) as const;

const kontextAus = ({ betriebId, akteur, jetzt }: Aufrufer): Kontext => ({
  betriebId,
  akteur,
  jetzt,
});

const istInhaber = (rolle: string): boolean => rollenVon(rolle).includes("inhaber");

/** Whether the business keeps an owner who is not leaving when this person is none any more */
const andererInhaber = (db: Db, betriebId: string, nutzerId: string): boolean =>
  mitgliedschaftenIn(db, betriebId).some(
    (m) => m.nutzerId !== nutzerId && istInhaber(m.rolle) && m.letzterTag === null,
  );

const mitgliedAnlegen = (db: Db, m: Mitgliedschaft, jetzt: number): void => {
  const da = and(eq(member.organizationId, m.betriebId), eq(member.userId, m.nutzerId));
  if (db.select({ id: member.id }).from(member).where(da).get()) return;
  db.insert(member)
    .values({
      id: crypto.randomUUID(),
      organizationId: m.betriebId,
      userId: m.nutzerId,
      role: m.rolle,
      createdAt: new Date(jetzt),
    })
    .run();
};

/**
 * A new role for a person. The owner gives any; whoever may only invite some roles changes only
 * people who have nothing but those, to one of those, so never an owner and never themselves.
 */
const rolleAendern = (
  schreibDb: SchreibDb,
  aufrufer: Aufrufer,
  nutzerId: string,
  rolle: Rolle,
): MitgliedErgebnis =>
  inEinem(schreibDb, (db) => {
    const kontext = kontextAus(aufrufer);
    const { betriebId, jetzt } = kontext;
    const wer = aufruferIn(db, aufrufer);
    if (!wer || !darf(wer.rolle, "mitglieder:einladen")) return fehler("keine_berechtigung");
    const person = aktivesMitglied(db, betriebId, nutzerId, jetzt);
    if (!person) return fehler("unbekannt");
    if (![...rollenVon(person.rolle), rolle].every((r) => darfEinladen(wer.rolle, r)))
      return fehler("keine_berechtigung");
    if (
      istInhaber(person.rolle) &&
      rolle !== "inhaber" &&
      person.letzterTag === null &&
      !andererInhaber(db, betriebId, nutzerId)
    )
      return fehler("letzter_inhaber");
    db.update(member)
      .set({ role: rolle })
      .where(and(eq(member.organizationId, betriebId), eq(member.userId, nutzerId)))
      .run();
    mitgliedschaftSpiegeln(db, schreibDb, kontext, nutzerId, rolle);
    arbeitszeitPflichtWahren(db, schreibDb, kontext);
    return { ok: true };
  });

/** Makes an account a member of a business, on both sides; needs a transaction around it */
export const mitgliedAufnehmen = (
  schreibDb: SchreibDb,
  kontext: Kontext,
  nutzerId: string,
  rolle: string,
): void => {
  const db = schreibDb.verbindung;
  mitgliedschaftSpiegeln(db, schreibDb, kontext, nutzerId, rolle);
  const mitglied = mitgliedschaftVon(db, kontext.betriebId, nutzerId);
  if (mitglied) mitgliedAnlegen(db, mitglied, kontext.jetzt);
  arbeitszeitPflichtWahren(db, schreibDb, kontext);
};

const alsInhaber = (db: Db, aufrufer: Aufrufer): boolean => {
  const wer = aufruferIn(db, aufrufer);
  return wer !== undefined && darf(wer.rolle, "mitglieder:rolle");
};

/**
 * Better Auth's side of everyone whose last day has passed: no member of the business any more, and
 * no session once no business is left. Run before every request that relies on Better Auth, so it
 * needs no timer; Soll's own routes ask for the last day themselves (`aktivesMitglied`).
 */
const vollziehen = (db: Db, schreibDb: SchreibDb, jetzt: number): void => {
  const vorbei = db
    .select({ memberId: member.id, nutzerId: member.userId })
    .from(member)
    .innerJoin(
      austritte,
      and(eq(austritte.betriebId, member.organizationId), eq(austritte.nutzerId, member.userId)),
    )
    .where(lt(austritte.letzterTag, tagInBerlin(jetzt)))
    .all();
  if (vorbei.length === 0) return;
  inEinem(schreibDb, (tx) => {
    tx.delete(member)
      .where(
        inArray(
          member.id,
          vorbei.map(({ memberId }) => memberId),
        ),
      )
      .run();
    for (const { nutzerId } of vorbei)
      if (ausgeschieden(tx, nutzerId, jetzt))
        tx.delete(session).where(eq(session.userId, nutzerId)).run();
  });
};

/** Sets or changes the last day of a person; a day before today ends everything at once */
const austrittSetzen = (
  schreibDb: SchreibDb,
  aufrufer: Aufrufer,
  nutzerId: string,
  letzterTag: Tag,
): MitgliedErgebnis =>
  inEinem(schreibDb, (db) => {
    const kontext = kontextAus(aufrufer);
    const { betriebId, akteur, jetzt } = kontext;
    if (!alsInhaber(db, aufrufer)) return fehler("keine_berechtigung");
    const person = mitgliedschaftVon(db, betriebId, nutzerId);
    if (!person) return fehler("unbekannt");
    if (person.letzterTag === letzterTag) return { ok: true };
    if (istInhaber(person.rolle) && !andererInhaber(db, betriebId, nutzerId))
      return fehler("letzter_inhaber");
    const angaben = { letzterTag, eingetragenVon: akteur, eingetragenAm: jetzt };
    schreiben(schreibDb, kontext, (s) =>
      person.letzterTag === null
        ? s.einfuegen("austritte", { betriebId, nutzerId, ...angaben })
        : s.aendern("austritte", { nutzerId }, angaben),
    );
    stempelausnahmeBegrenzen(db, schreibDb, kontext, nutzerId, letzterTag);
    // a day put off lets a person back in who had already lost access
    mitgliedAnlegen(db, person, jetzt);
    vollziehen(db, schreibDb, jetzt);
    arbeitszeitPflichtWahren(db, schreibDb, kontext);
    return { ok: true };
  });

/** Takes the leaving back: the person is a member as before, with everything they had */
const austrittZuruecknehmen = (
  schreibDb: SchreibDb,
  aufrufer: Aufrufer,
  nutzerId: string,
): MitgliedErgebnis =>
  inEinem(schreibDb, (db) => {
    const kontext = kontextAus(aufrufer);
    if (!alsInhaber(db, aufrufer)) return fehler("keine_berechtigung");
    const person = mitgliedschaftVon(db, kontext.betriebId, nutzerId);
    if (!person || person.letzterTag === null) return fehler("unbekannt");
    schreiben(schreibDb, kontext, (s) => s.loeschen("austritte", { nutzerId }));
    stempelausnahmeBegrenzen(db, schreibDb, kontext, nutzerId, null);
    mitgliedAnlegen(db, person, kontext.jetzt);
    arbeitszeitPflichtWahren(db, schreibDb, kontext);
    return { ok: true };
  });

/**
 * Marks an owner as not stamping from today, or takes that back (#141). Refused for everyone with
 * any other role: Soll may let nobody drop out of the recording whom the duty protects.
 */
const stempeltNicht = (
  schreibDb: SchreibDb,
  aufrufer: Aufrufer,
  nutzerId: string,
  an: boolean,
): MitgliedErgebnis =>
  inEinem(schreibDb, (db) => {
    const kontext = kontextAus(aufrufer);
    if (!alsInhaber(db, aufrufer)) return fehler("keine_berechtigung");
    const person = aktivesMitglied(db, kontext.betriebId, nutzerId, kontext.jetzt);
    if (!person) return fehler("unbekannt");
    if (!an) stempelausnahmeBegrenzen(db, schreibDb, kontext, nutzerId);
    else if (!nurInhaber(person.rolle)) return fehler("nur_inhaber");
    else stempelausnahmeBeginnen(db, schreibDb, kontext, nutzerId, person.letzterTag);
    return { ok: true };
  });

/**
 * Accepts an invitation with the account just made for it. Hashing the password took a while, so
 * the invitation is looked up once more in the transaction: revoked, expired or accepted by someone
 * else in the meantime, it gives nothing, and the new account goes again.
 */
const einladungAnnehmen = (
  schreibDb: SchreibDb,
  token: string,
  nutzerId: string,
  jetzt: number,
): { ok: true } | { ok: false; grund: string } =>
  inEinem(schreibDb, (db) => {
    const gefunden = einladungFinden(db, token, jetzt);
    if (!gefunden.ok) {
      db.delete(user).where(eq(user.id, nutzerId)).run();
      return gefunden;
    }
    const { betriebId, einladungId, rolle } = gefunden.einladung;
    // the invited person accepts, so they are the actor of their membership
    const kontext = { betriebId, akteur: nutzerId, jetzt };
    schreiben(schreibDb, kontext, (s) =>
      s.aendern("einladungen", { einladungId }, { angenommenVon: nutzerId }),
    );
    mitgliedAufnehmen(schreibDb, kontext, nutzerId, rolle);
    return { ok: true };
  });

export const mitgliederDienst = (db: Db, schreibDb: SchreibDb, jetzt: () => number) => ({
  rolleAendern: (wer: Aufrufer, nutzerId: string, rolle: Rolle) =>
    rolleAendern(schreibDb, wer, nutzerId, rolle),
  austrittSetzen: (wer: Aufrufer, nutzerId: string, letzterTag: Tag) =>
    austrittSetzen(schreibDb, wer, nutzerId, letzterTag),
  austrittZuruecknehmen: (wer: Aufrufer, nutzerId: string) =>
    austrittZuruecknehmen(schreibDb, wer, nutzerId),
  stempeltNicht: (wer: Aufrufer, nutzerId: string, an: boolean) =>
    stempeltNicht(schreibDb, wer, nutzerId, an),
  einladungAnnehmen: (token: string, nutzerId: string) =>
    einladungAnnehmen(schreibDb, token, nutzerId, jetzt()),
  vollziehen: () => vollziehen(db, schreibDb, jetzt()),
  ausgeschieden: (nutzerId: string) => ausgeschieden(db, nutzerId, jetzt()),
});

export type MitgliederDienst = ReturnType<typeof mitgliederDienst>;
