import { plusTage, type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { stempelausnahmen } from "../../db/schema.ts";
import { type Kontext, schreiben } from "../audit/index.ts";

/*
 * An owner who does not stamp (#141): the days Soll asks them for no working time. Only an owner may
 * be excepted, as nobody the duty to record protects may drop out of it (§ 3 Abs. 2 Nr. 1 ArbSchG,
 * BAG 1 ABR 22/21); auth/mitglieder.ts checks that. A stamp they make all the same counts as ever.
 */

export type Stempelausnahme = typeof stempelausnahmen.$inferSelect;

/** Every period of a person, or of everyone in the business, the earliest first */
export const stempelausnahmenIn = (
  db: Db,
  betriebId: string,
  nutzerId?: string,
): Stempelausnahme[] =>
  db
    .select()
    .from(stempelausnahmen)
    .where(
      and(
        eq(stempelausnahmen.betriebId, betriebId),
        nutzerId === undefined ? undefined : eq(stempelausnahmen.nutzerId, nutzerId),
      ),
    )
    .orderBy(asc(stempelausnahmen.ab))
    .all();

/** The period a day lies in, or undefined while the person stamps like everyone */
export const stempelausnahmeAm = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  tag: Tag,
): Stempelausnahme | undefined =>
  db
    .select()
    .from(stempelausnahmen)
    .where(
      and(
        eq(stempelausnahmen.betriebId, betriebId),
        eq(stempelausnahmen.nutzerId, nutzerId),
        lte(stempelausnahmen.ab, tag),
        or(isNull(stempelausnahmen.bis), gte(stempelausnahmen.bis, tag)),
      ),
    )
    .get();

const bisSetzen = (
  schreibDb: SchreibDb,
  kontext: Kontext,
  zeile: Stempelausnahme,
  bis: Tag | null,
) =>
  schreiben(schreibDb, kontext, (s) =>
    s.aendern(
      "stempelausnahmen",
      { nutzerId: zeile.nutzerId, ab: zeile.ab },
      { bis, eingetragenVon: kontext.akteur, eingetragenAm: kontext.jetzt },
    ),
  );

/**
 * From today on, never backwards, and no longer than the last day in the business. One that ended
 * yesterday goes on, so switching it off and on the same day leaves no gap.
 */
export const stempelausnahmeBeginnen = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  nutzerId: string,
  letzterTag: Tag | null,
): void => {
  const { betriebId, akteur, jetzt } = kontext;
  const heute = tagInBerlin(jetzt);
  if (stempelausnahmeAm(db, betriebId, nutzerId, heute)) return;
  const zuletzt = stempelausnahmenIn(db, betriebId, nutzerId).at(-1);
  if (zuletzt && (zuletzt.ab === heute || zuletzt.bis === plusTage(heute, -1))) {
    bisSetzen(schreibDb, kontext, zuletzt, letzterTag);
    return;
  }
  schreiben(schreibDb, kontext, (s) =>
    s.einfuegen("stempelausnahmen", {
      betriebId,
      nutzerId,
      ab: heute,
      bis: letzterTag,
      eingetragenVon: akteur,
      eingetragenAm: jetzt,
    }),
  );
};

/**
 * Lets a period running today end on a day, by default yesterday: today counts as for everyone
 * again. One that has ended stays ended, so nobody comes back into the business excepted.
 */
export const stempelausnahmeBegrenzen = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  nutzerId: string,
  bis: Tag | null = plusTage(tagInBerlin(kontext.jetzt), -1),
): void => {
  const laeuft = stempelausnahmeAm(db, kontext.betriebId, nutzerId, tagInBerlin(kontext.jetzt));
  if (laeuft && laeuft.bis !== bis) bisSetzen(schreibDb, kontext, laeuft, bis);
};
