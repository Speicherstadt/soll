import { randomBytes } from "node:crypto";
import { and, eq, inArray, like, lt, lte, ne, or } from "drizzle-orm";
import { account, passkey, session, user, verification } from "../db/auth-schema.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { apiZugaenge, passwortVorgaenge } from "../db/schema.ts";
import { type Kontext, type Schreiber, schreiben, sha256 } from "../modules/audit/index.ts";
import { zustellbar } from "../modules/mail/index.ts";
import { aktivesMitglied } from "../modules/mitglieder/index.ts";
import { alleBetriebeVon, ausgeschieden, betriebeVon } from "./betriebe.ts";
import { darf } from "./rollen.ts";

/*
 * Changing and resetting a password (#208). The password, the sessions and the hash of an open link
 * lie in Better Auth's tables, who did what for whom in `passwort_vorgaenge` in the audit chain.
 * Both are written in one transaction on the one writable connection, so a check, the use of a link
 * and the new password can never come apart. Better Auth's own routes for it stay off: they write no
 * link of the chain, and its reset tokens lie in the database in plain text.
 */

/** An owner hands the link over in person, so it lasts a day; a link by mail or from the shell, an hour */
export const LINK_GUELTIG_MS = { inhaber: 24 * 60 * 60 * 1000, betreiber: 60 * 60 * 1000 } as const;
export const MAIL_GUELTIG_MS = 60 * 60 * 1000;

/** The actor of a link made on the server's shell */
const BETREIBER = "betreiber";
/** The actor of using a link: whoever holds it, which need not be the person it was made for */
const EINLOESER = "anmeldung";

/**
 * How a link reached the person; with the account it is the identifier in `verification`. Anyone who
 * knows an address can ask for a mail, so a link by mail never replaces one that was handed over.
 */
const WEGE = ["inhaber", "betreiber", "mail"] as const;
type Weg = (typeof WEGE)[number];
const ANFANG = "passwort-";
const kennung = (weg: Weg, nutzerId: string) => `${ANFANG}${weg}:${nutzerId}`;

type OffenerLink = { vorgangId: string; weg: Weg; nutzerId: string };

export type PasswortLink = { token: string; gueltigBis: number };

/** One transaction for several businesses and Better Auth's tables; `schreiben` nests as savepoints */
export const inEinem = <T>(schreibDb: SchreibDb, arbeit: (db: Db) => T): T =>
  schreibDb.verbindung.transaction(() => arbeit(schreibDb.verbindung), { behavior: "immediate" });

/** Whether the account opens no other business, now or once a last day there is taken back */
const nurIn = (db: Db, betriebId: string, nutzerId: string): boolean =>
  alleBetriebeVon(db, nutzerId).every((id) => id === betriebId);

export const inJedemBetrieb = (
  schreibDb: SchreibDb,
  nutzerId: string,
  kontext: Omit<Kontext, "betriebId">,
  arbeit: (s: Schreiber, betriebId: string) => void,
): void => {
  for (const betriebId of betriebeVon(schreibDb.verbindung, nutzerId, kontext.jetzt))
    schreiben(schreibDb, { ...kontext, betriebId }, (s) => arbeit(s, betriebId));
};

/** Stores the hash of a new link; the links it replaces and every expired one go */
const linkAblegen = (
  db: Db,
  link: OffenerLink & { gueltigBis: number },
  jetzt: number,
): PasswortLink => {
  const token = randomBytes(32).toString("base64url");
  const ersetzt = link.weg === "mail" ? [link.weg] : WEGE;
  db.delete(verification)
    .where(
      or(
        inArray(
          verification.identifier,
          ersetzt.map((weg) => kennung(weg, link.nutzerId)),
        ),
        and(
          like(verification.identifier, `${ANFANG}%`),
          lte(verification.expiresAt, new Date(jetzt)),
        ),
      ),
    )
    .run();
  db.insert(verification)
    .values({
      id: link.vorgangId,
      identifier: kennung(link.weg, link.nutzerId),
      value: sha256(token),
      expiresAt: new Date(link.gueltigBis),
      createdAt: new Date(jetzt),
      updatedAt: new Date(jetzt),
    })
    .run();
  return { token, gueltigBis: link.gueltigBis };
};

/** Whether a link made by an owner still holds: nothing it rested on may have changed since */
const inhaberLinkGilt = (db: Db, link: OffenerLink, jetzt: number): boolean => {
  const vorgang = db
    .select()
    .from(passwortVorgaenge)
    .where(eq(passwortVorgaenge.vorgangId, link.vorgangId))
    .get();
  if (!vorgang) return false;
  const person = aktivesMitglied(db, vorgang.betriebId, link.nutzerId, jetzt);
  const ersteller = aktivesMitglied(db, vorgang.betriebId, vorgang.erstelltVon, jetzt);
  return (
    person !== undefined &&
    person.seit <= vorgang.erstelltAm &&
    ersteller !== undefined &&
    darf(ersteller.rolle, "mitglieder:passwort") &&
    nurIn(db, vorgang.betriebId, link.nutzerId)
  );
};

/** The open link a token names, or undefined; never why, as the page is public */
const linkFinden = (db: Db, token: string, jetzt: number): OffenerLink | undefined => {
  const zeile = db
    .select()
    .from(verification)
    .where(eq(verification.value, sha256(token)))
    .get();
  if (!zeile || zeile.expiresAt.getTime() <= jetzt) return undefined;
  const weg = WEGE.find((w) => zeile.identifier.startsWith(kennung(w, "")));
  if (!weg) return undefined;
  const nutzerId = zeile.identifier.slice(kennung(weg, "").length);
  const link = { vorgangId: zeile.id, weg, nutzerId };
  if (ausgeschieden(db, nutzerId, jetzt)) return undefined;
  return weg !== "inhaber" || inhaberLinkGilt(db, link, jetzt) ? link : undefined;
};

/** Ends every open link of the account and its sessions, except the one that changes the password */
const offenesBeenden = (db: Db, nutzerId: string, ausser: string | null): void => {
  db.delete(verification)
    .where(
      inArray(
        verification.identifier,
        WEGE.map((weg) => kennung(weg, nutzerId)),
      ),
    )
    .run();
  db.delete(session)
    .where(and(eq(session.userId, nutzerId), ausser === null ? undefined : ne(session.id, ausser)))
    .run();
};

/** Ends every open link the account made for others: whoever was in the account may hold one */
const erstellteBeenden = (db: Db, nutzerId: string): void => {
  const erstellt = db
    .select({ id: passwortVorgaenge.vorgangId })
    .from(passwortVorgaenge)
    .where(eq(passwortVorgaenge.erstelltVon, nutzerId));
  db.delete(verification).where(inArray(verification.id, erstellt)).run();
};

/**
 * Deletes the sessions and verification values of all accounts that have expired, the hashes of
 * links nobody used among them (#217). Better Auth takes a row up to and including `expires_at`, so
 * it goes only after that instant. Who made a link stays in `passwort_vorgaenge`.
 */
export const abgelaufeneAnmeldedatenLoeschen = (
  schreibDb: SchreibDb,
  jetzt: number,
): { sitzungen: number; bestaetigungen: number } =>
  inEinem(schreibDb, (db) => {
    const weg = (tabelle: typeof session | typeof verification): number =>
      db
        .delete(tabelle)
        .where(lt(tabelle.expiresAt, new Date(jetzt)))
        .returning({ id: tabelle.id })
        .all().length;
    return { sitzungen: weg(session), bestaetigungen: weg(verification) };
  });

const zugangsdaten = (nutzerId: string) =>
  and(eq(account.userId, nutzerId), eq(account.providerId, "credential"));

export type LinkErgebnis =
  | ({ ok: true } & PasswortLink)
  | { ok: false; grund: "unbekannt" | "eigenes_konto" | "nicht_ueber_betrieb" };

/**
 * A link an owner makes for a member. Only for an account of this business alone: the account opens
 * every business it belongs to, and an owner may not enter another one through it, nor one the person
 * left while that can still be taken back. Not for oneself:
 * a session left open would then change the password without the old one.
 */
export const inhaberLink = (
  schreibDb: SchreibDb,
  kontext: Kontext,
  nutzerId: string,
): LinkErgebnis =>
  inEinem(schreibDb, (db) => {
    if (!aktivesMitglied(db, kontext.betriebId, nutzerId, kontext.jetzt))
      return { ok: false, grund: "unbekannt" };
    if (nutzerId === kontext.akteur) return { ok: false, grund: "eigenes_konto" };
    if (!nurIn(db, kontext.betriebId, nutzerId)) return { ok: false, grund: "nicht_ueber_betrieb" };
    const vorgangId = crypto.randomUUID();
    const gueltigBis = kontext.jetzt + LINK_GUELTIG_MS.inhaber;
    schreiben(schreibDb, kontext, (s) =>
      s.einfuegen("passwortVorgaenge", {
        betriebId: kontext.betriebId,
        vorgangId,
        nutzerId,
        art: "inhaber",
        erstelltVon: kontext.akteur,
        erstelltAm: kontext.jetzt,
        gueltigBis,
      }),
    );
    return {
      ok: true,
      ...linkAblegen(db, { vorgangId, weg: "inhaber", nutzerId, gueltigBis }, kontext.jetzt),
    };
  });

/**
 * A link whoever runs the server makes on its shell, for an owner nobody else can help (src/cli.ts);
 * null for an unknown username or address. They can read the database anyway, so no business is
 * asked, but each one the account belongs to gets the link's record in its chain.
 */
export const betreiberLink = (
  schreibDb: SchreibDb,
  name: string,
  jetzt: number,
): PasswortLink | null =>
  inEinem(schreibDb, (db) => {
    const gesucht = name.trim().toLowerCase();
    const konto = db
      .select({ id: user.id })
      .from(user)
      .where(or(eq(user.username, gesucht), eq(user.email, gesucht)))
      .get();
    if (!konto) return null;
    const vorgang = {
      vorgangId: crypto.randomUUID(),
      nutzerId: konto.id,
      gueltigBis: jetzt + LINK_GUELTIG_MS.betreiber,
    };
    inJedemBetrieb(schreibDb, konto.id, { akteur: BETREIBER, jetzt }, (s, betriebId) =>
      s.einfuegen("passwortVorgaenge", {
        ...vorgang,
        betriebId,
        art: "betreiber",
        erstelltVon: BETREIBER,
        erstelltAm: jetzt,
      }),
    );
    return linkAblegen(db, { ...vorgang, weg: "betreiber" }, jetzt);
  });

/**
 * A link for the person's own mailbox, or null for an address without an account or one that gets no
 * mail (.invalid). Not in the chain until it is used: strangers can ask for it as often as they like.
 */
const mailLink = (
  schreibDb: SchreibDb,
  adresse: string,
  jetzt: number,
): (PasswortLink & { an: string }) | null =>
  inEinem(schreibDb, (db) => {
    const konto = db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(eq(user.email, adresse.trim().toLowerCase()))
      .get();
    if (!konto || !zustellbar(konto.email) || ausgeschieden(db, konto.id, jetzt)) return null;
    const link = {
      vorgangId: crypto.randomUUID(),
      weg: "mail",
      nutzerId: konto.id,
      gueltigBis: jetzt + MAIL_GUELTIG_MS,
    } as const;
    return { ...linkAblegen(db, link, jetzt), an: konto.email };
  });

/**
 * Uses a link: the new password, and nothing that opened the account before opens it any longer.
 * Sessions, passkeys, the person's API tokens and the links they made for others go, as a reset is
 * also the way back from someone else having had the account.
 */
const mitLinkSetzen = (schreibDb: SchreibDb, token: string, hash: string, jetzt: number): boolean =>
  inEinem(schreibDb, (db) => {
    const link = linkFinden(db, token, jetzt);
    if (!link) return false;
    const { nutzerId, vorgangId } = link;
    const gesetzt = db
      .update(account)
      .set({ password: hash, updatedAt: new Date(jetzt) })
      .where(zugangsdaten(nutzerId))
      .returning({ id: account.id })
      .all();
    if (gesetzt.length === 0) return false;
    offenesBeenden(db, nutzerId, null);
    erstellteBeenden(db, nutzerId);
    db.delete(passkey).where(eq(passkey.userId, nutzerId)).run();
    inJedemBetrieb(schreibDb, nutzerId, { akteur: EINLOESER, jetzt }, (s, betriebId) => {
      const vorgang = and(
        eq(passwortVorgaenge.betriebId, betriebId),
        eq(passwortVorgaenge.vorgangId, vorgangId),
      );
      if (db.select().from(passwortVorgaenge).where(vorgang).get())
        s.aendern("passwortVorgaenge", { vorgangId }, { gesetztAm: jetzt });
      else
        s.einfuegen("passwortVorgaenge", {
          betriebId,
          vorgangId,
          nutzerId,
          art: link.weg,
          erstelltVon: link.weg === "mail" ? nutzerId : BETREIBER,
          erstelltAm: jetzt,
          gesetztAm: jetzt,
        });
    });
    // also in a business the person left: taking the leaving back would bring them to life again
    const zugaenge = db.select().from(apiZugaenge).where(eq(apiZugaenge.nutzerId, nutzerId)).all();
    for (const { betriebId, zugangId } of zugaenge)
      schreiben(schreibDb, { betriebId, akteur: EINLOESER, jetzt }, (s) =>
        s.loeschen("apiZugaenge", { zugangId }),
      );
    return true;
  });

/** The new password over the one just checked: false when it was set anew in the meantime */
const selbstSetzen = (
  schreibDb: SchreibDb,
  wer: { nutzerId: string; sitzungId: string },
  hash: { bisher: string; neu: string },
  jetzt: number,
): boolean =>
  inEinem(schreibDb, (db) => {
    const gesetzt = db
      .update(account)
      .set({ password: hash.neu, updatedAt: new Date(jetzt) })
      .where(and(zugangsdaten(wer.nutzerId), eq(account.password, hash.bisher)))
      .returning({ id: account.id })
      .all();
    if (gesetzt.length === 0) return false;
    offenesBeenden(db, wer.nutzerId, wer.sitzungId);
    const vorgangId = crypto.randomUUID();
    inJedemBetrieb(schreibDb, wer.nutzerId, { akteur: wer.nutzerId, jetzt }, (s, betriebId) =>
      s.einfuegen("passwortVorgaenge", {
        betriebId,
        vorgangId,
        nutzerId: wer.nutzerId,
        art: "selbst",
        erstelltVon: wer.nutzerId,
        erstelltAm: jetzt,
        gesetztAm: jetzt,
      }),
    );
    return true;
  });

type Kennwort = {
  hash: (kennwort: string) => Promise<string>;
  verify: (daten: { hash: string; password: string }) => Promise<boolean>;
};

/** The stored hash the password matches, or null */
const geltenderHash = async (
  db: Db,
  nutzerId: string,
  passwort: string,
  { verify }: Pick<Kennwort, "verify">,
): Promise<string | null> => {
  const hash = db
    .select({ password: account.password })
    .from(account)
    .where(zugangsdaten(nutzerId))
    .get()?.password;
  return hash && (await verify({ hash, password: passwort })) ? hash : null;
};

/** Hashing takes its time and is asynchronous, so it happens before the transaction that decides */
export const passwortDienst = (
  db: Db,
  schreibDb: SchreibDb,
  jetzt: () => number,
  kennwort: () => Promise<Kennwort>,
) => ({
  inhaberLink: (kontext: Kontext, nutzerId: string) => inhaberLink(schreibDb, kontext, nutzerId),
  mailLink: (adresse: string) => mailLink(schreibDb, adresse, jetzt()),
  /** What the holder of an open link signs in with, or null when the link does not hold */
  anmeldename: (token: string): string | null => {
    const link = linkFinden(db, token, jetzt());
    if (!link) return null;
    const konto = db.select().from(user).where(eq(user.id, link.nutzerId)).get();
    return konto ? (konto.username ?? konto.email) : null;
  },
  mitLinkSetzen: async (token: string, passwort: string): Promise<boolean> => {
    // an invalid link is refused before the server spends the time on a hash
    if (!linkFinden(db, token, jetzt())) return false;
    const hash = await (await kennwort()).hash(passwort);
    return mitLinkSetzen(schreibDb, token, hash, jetzt());
  },
  /** Whether it is the account's password now */
  stimmt: async (nutzerId: string, passwort: string): Promise<boolean> =>
    (await geltenderHash(db, nutzerId, passwort, await kennwort())) !== null,
  aendern: async (
    wer: { nutzerId: string; sitzungId: string },
    passwort: { bisher: string; neu: string },
  ): Promise<boolean> => {
    const { hash, verify } = await kennwort();
    const bisher = await geltenderHash(db, wer.nutzerId, passwort.bisher, { verify });
    if (bisher === null) return false;
    return selbstSetzen(schreibDb, wer, { bisher, neu: await hash(passwort.neu) }, jetzt());
  },
});

export type PasswortDienst = ReturnType<typeof passwortDienst>;
