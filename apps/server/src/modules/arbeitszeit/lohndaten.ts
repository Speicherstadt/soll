import { beginnInBerlin, ersterTag, letzterTag, type Monat, plusMonate } from "@soll/arbeitszeit";
import type { LohnmonatEingabe } from "@soll/export";
import { and, eq, gte, lt, lte } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import {
  aussonderungen,
  modellzuordnungen,
  monatsabschluesse,
  stempelungen,
} from "../../db/schema.ts";
import { istDabei, mitgliedschaftenIn } from "../mitglieder/index.ts";
import { standortVon } from "./grundlagen.ts";
import type { Monatsinhalt } from "./monatsinhalt.ts";
import { abwesendIn } from "./monatspersonen.ts";
import { lohnmodelle } from "./zuordnungen.ts";

/*
 * What payroll reads of a month (S-308): only months the business closed, from the content they were
 * closed with (S-306), so a number cannot change after the export.
 */

/** The closed months of a business in a month, with the content each was closed with */
const abgeschlossene = (db: Db, betriebId: string, monat: Monat) =>
  db
    .select({ nutzerId: monatsabschluesse.nutzerId, inhalt: monatsabschluesse.inhalt })
    .from(monatsabschluesse)
    .where(
      and(
        eq(monatsabschluesse.betriebId, betriebId),
        eq(monatsabschluesse.monat, monat),
        eq(monatsabschluesse.schritt, "abgeschlossen"),
      ),
    )
    .all()
    .map(({ nutzerId, inhalt }) => ({ nutzerId, inhalt: JSON.parse(inhalt) as Monatsinhalt }));

/** Persons whose closed month was removed after its retention period (S-901): not open either */
const ausgesondert = (db: Db, betriebId: string, monat: Monat): string[] =>
  db
    .select({ nutzerId: aussonderungen.nutzerId })
    .from(aussonderungen)
    .where(and(eq(aussonderungen.betriebId, betriebId), eq(aussonderungen.monat, monat)))
    .all()
    .map(({ nutzerId }) => nutzerId);

/** Persons with a model by the month's end, members or not */
const mitModell = (db: Db, betriebId: string, monat: Monat): string[] =>
  db
    .selectDistinct({ nutzerId: modellzuordnungen.nutzerId })
    .from(modellzuordnungen)
    .where(
      and(
        eq(modellzuordnungen.betriebId, betriebId),
        lte(modellzuordnungen.gueltigAb, letzterTag(monat)),
      ),
    )
    .all()
    .map(({ nutzerId }) => nutzerId);

/** Persons who stamped in the month: someone who left since worked in it all the same */
const mitStempeln = (db: Db, betriebId: string, monat: Monat): Set<string> =>
  new Set(
    db
      .selectDistinct({ nutzerId: stempelungen.nutzerId })
      .from(stempelungen)
      .where(
        and(
          eq(stempelungen.betriebId, betriebId),
          eq(stempelungen.entfernt, false),
          gte(stempelungen.zeitpunkt, beginnInBerlin(ersterTag(monat))),
          lt(stempelungen.zeitpunkt, beginnInBerlin(ersterTag(plusMonate(monat, 1)))),
        ),
      )
      .all()
      .map(({ nutzerId }) => nutzerId),
  );

/**
 * Persons whose month is payroll's business: the members of the month with a model by its end, and
 * whoever left (with a last day, or before Soll knew one) but stamped or was absent in it, with a
 * model or without, so a file never leaves out someone with wages (docs/plan.md, "Was der
 * DATEV-Export liest"); a month without a model is then "nicht hinterlegt" once it is closed
 */
const beschaeftigt = (db: Db, betriebId: string, monat: Monat): string[] => {
  const mitglieder = mitgliedschaftenIn(db, betriebId);
  const imMonat = mitglieder.filter((m) => istDabei(m, ersterTag(monat)));
  const dabei = new Set(imMonat.map(({ nutzerId }) => nutzerId));
  const letzterTagVon = new Map(mitglieder.map((m) => [m.nutzerId, m.letzterTag]));
  const mitgliederMitModell = mitModell(db, betriebId, monat).filter((id) => dabei.has(id));
  const gegangen = [
    ...mitStempeln(db, betriebId, monat),
    // leave planned past the last day is no work of the months after it
    ...abwesendIn(db, betriebId, monat).filter((id) => dabei.has(id) || !letzterTagVon.has(id)),
  ].filter((id) => letzterTagVon.get(id) !== null);
  return [...new Set([...mitgliederMitModell, ...gegangen])];
};

/** Whether a month of the person was ever closed in the business, also after they left */
export const hatAbschluss = (db: Db, betriebId: string, nutzerId: string): boolean =>
  db
    .select({ nutzerId: monatsabschluesse.nutzerId })
    .from(monatsabschluesse)
    .where(
      and(
        eq(monatsabschluesse.betriebId, betriebId),
        eq(monatsabschluesse.nutzerId, nutzerId),
        eq(monatsabschluesse.schritt, "abgeschlossen"),
      ),
    )
    .get() !== undefined;

/** The persons with a closed month in the business, members or not */
export const mitAbschluss = (db: Db, betriebId: string): string[] =>
  db
    .selectDistinct({ nutzerId: monatsabschluesse.nutzerId })
    .from(monatsabschluesse)
    .where(
      and(
        eq(monatsabschluesse.betriebId, betriebId),
        eq(monatsabschluesse.schritt, "abgeschlossen"),
      ),
    )
    .all()
    .map(({ nutzerId }) => nutzerId);

/**
 * The closed months of a business as `datevExport` takes them, and the persons with a model whose
 * month is not closed yet
 */
export const lohndaten = (
  db: Db,
  betriebId: string,
  monat: Monat,
): { monate: LohnmonatEingabe[]; offen: string[] } => {
  const standort = standortVon(db, betriebId);
  const monate = abgeschlossene(db, betriebId, monat).map(
    ({ nutzerId, inhalt }): LohnmonatEingabe => ({
      nutzerId,
      monat,
      tage: inhalt.tage,
      gegeneintraege: inhalt.gegeneintraege.map(({ tag, minuten }) => ({ tag, minuten })),
      modelle: lohnmodelle(db, betriebId, nutzerId),
      standort,
    }),
  );
  const geschlossen = new Set([
    ...monate.map((m) => m.nutzerId),
    ...ausgesondert(db, betriebId, monat),
  ]);
  const offen = beschaeftigt(db, betriebId, monat).filter((id) => !geschlossen.has(id));
  return { monate, offen: offen.sort() };
};
