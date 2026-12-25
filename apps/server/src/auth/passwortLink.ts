import { eq } from "drizzle-orm";
import { verification } from "../db/auth-schema.ts";
import type { Db } from "../db/oeffnen.ts";
import { passwortVorgaenge } from "../db/schema.ts";
import { sha256 } from "../modules/audit/index.ts";
import { aktivesMitglied } from "../modules/mitglieder/index.ts";
import { alleBetriebeVon, ausgeschieden } from "./betriebe.ts";
import { darf } from "./rollen.ts";

/* Finding an open link for a new password and whether it still holds (#208); passwort.ts writes */

/**
 * How a link reached the person; with the account it is the identifier in `verification`. Anyone who
 * knows an address can ask for a mail, so a link by mail never replaces one that was handed over.
 */
export const WEGE = ["inhaber", "betreiber", "mail"] as const;
export type Weg = (typeof WEGE)[number];
export const ANFANG = "passwort-";
export const kennung = (weg: Weg, nutzerId: string) => `${ANFANG}${weg}:${nutzerId}`;

export type OffenerLink = { vorgangId: string; weg: Weg; nutzerId: string };

/** Whether the account opens no other business, now or once a last day there is taken back */
export const nurIn = (db: Db, betriebId: string, nutzerId: string): boolean =>
  alleBetriebeVon(db, nutzerId).every((id) => id === betriebId);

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
export const linkFinden = (db: Db, token: string, jetzt: number): OffenerLink | undefined => {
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
