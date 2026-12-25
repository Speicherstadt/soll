import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { passkey, session, user } from "../db/auth-schema.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { inEinem, inJedemBetrieb } from "./passwort.ts";

/*
 * One's own passkeys (#211). Better Auth runs the ceremonies and keeps the keys. What Soll adds: a
 * passkey opens the account for good, so a new one needs the password, not just a session somebody
 * left open, and adding or removing one stands in the audit chain like a new password.
 */

export const passkeyName = z.string().trim().min(1).max(60);

/** Better Auth's route that stores a new passkey */
export const PASSKEY_NEU = "/passkey/verify-registration";

/**
 * Better Auth's routes that stay off: the first would let an open session add a passkey without the
 * password, the last writes no link of the chain; Soll's own (routes/passkeys.ts) take their place
 */
export const PASSKEY_ROUTEN_AUS = [
  "/passkey/generate-register-options",
  "/passkey/list-user-passkeys",
  "/passkey/update-passkey",
  "/passkey/delete-passkey",
];

/**
 * Adding needs no session signed in within the last day, as Better Auth asks by default: the
 * password says more. Without that it binds the ceremony to the very session it began in. The key
 * stands for the password alone, so the device must check its user, and finds the account by itself.
 */
export const PASSKEY_REGELN = {
  registration: { requireSession: false },
  authenticatorSelection: { residentKey: "required", userVerification: "required" },
} as const;

/** One link for each business of the account; never the name of the passkey */
const vermerken = (
  schreibDb: SchreibDb,
  nutzerId: string,
  art: "passkey_angelegt" | "passkey_entfernt",
  jetzt: number,
): void => {
  const vorgangId = crypto.randomUUID();
  inJedemBetrieb(schreibDb, nutzerId, { akteur: nutzerId, jetzt }, (s, betriebId) =>
    s.einfuegen("passwortVorgaenge", {
      betriebId,
      vorgangId,
      nutzerId,
      art,
      erstelltVon: nutzerId,
      erstelltAm: jetzt,
    }),
  );
};

/**
 * Right after Better Auth has stored a new passkey: its link of the chain, or it goes again, and
 * with it the session Better Auth opens when asked to (`createSession`)
 */
export const passkeyVermerken = (
  schreibDb: SchreibDb,
  neu: { id: string; userId: string },
  jetzt: number,
  sitzungId: string | undefined,
): void => {
  try {
    inEinem(schreibDb, () => vermerken(schreibDb, neu.userId, "passkey_angelegt", jetzt));
  } catch (fehler) {
    schreibDb.verbindung.delete(passkey).where(eq(passkey.id, neu.id)).run();
    if (sitzungId) schreibDb.verbindung.delete(session).where(eq(session.id, sitzungId)).run();
    throw fehler;
  }
};

/** What `navigator.credentials.create` takes, as JSON, and the cookie its answer comes back with */
export type PasskeyOptionen = { optionen: { user: object }; headers: Headers };

export const passkeyDienst = (
  db: Db,
  schreibDb: SchreibDb,
  jetzt: () => number,
  beginnen: (headers: Headers, name: string) => Promise<PasskeyOptionen>,
) => ({
  liste: (nutzerId: string) =>
    db
      .select({ passkeyId: passkey.id, name: passkey.name, angelegtAm: passkey.createdAt })
      .from(passkey)
      .where(eq(passkey.userId, nutzerId))
      .orderBy(asc(passkey.createdAt))
      .all()
      .map((p) => ({ ...p, angelegtAm: p.angelegtAm?.getTime() ?? null })),
  /** Begins adding one; the caller has checked the password. The names are what the device shows. */
  optionen: async (headers: Headers, nutzerId: string): Promise<PasskeyOptionen> => {
    const konto = db.select().from(user).where(eq(user.id, nutzerId)).get();
    const begonnen = await beginnen(headers, konto?.username ?? konto?.email ?? "");
    const nutzer = { ...begonnen.optionen.user, displayName: konto?.name ?? "" };
    return { ...begonnen, optionen: { ...begonnen.optionen, user: nutzer } };
  },
  umbenennen: (nutzerId: string, passkeyId: string, name: string): boolean =>
    schreibDb.verbindung
      .update(passkey)
      .set({ name })
      .where(and(eq(passkey.id, passkeyId), eq(passkey.userId, nutzerId)))
      .returning({ id: passkey.id })
      .all().length > 0,
  entfernen: (nutzerId: string, passkeyId: string): boolean =>
    inEinem(schreibDb, (d) => {
      const weg = d
        .delete(passkey)
        .where(and(eq(passkey.id, passkeyId), eq(passkey.userId, nutzerId)))
        .returning({ id: passkey.id })
        .all();
      if (weg.length === 0) return false;
      vermerken(schreibDb, nutzerId, "passkey_entfernt", jetzt());
      return true;
    }),
});

export type PasskeyDienst = ReturnType<typeof passkeyDienst>;
