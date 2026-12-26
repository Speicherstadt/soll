import {
  beginnInBerlin,
  ersterTag,
  letzterTag,
  type Monat,
  plusMonate,
  type Tag,
} from "@soll/arbeitszeit";
import type { LohnmonatEingabe } from "@soll/export";
import { and, eq, gte, lt, lte } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import {
  aussonderungen,
  kontoAnpassungen,
  modellzuordnungen,
  monatsabschluesse,
  stempelungen,
} from "../../db/schema.ts";
import { istDabei, mitgliedschaftenIn } from "../mitglieder/index.ts";
import { standortVon } from "./grundlagen.ts";
import { lohnabwesenheiten } from "./lohnabwesenheiten.ts";
import type { Monatsinhalt } from "./monatsinhalt.ts";
import { abwesendIn } from "./monatspersonen.ts";
import { lohnmodelle, modellAm } from "./zuordnungen.ts";

/*
 * What payroll reads of a month: only months the business closed, from the content they were
 * closed with, so a number cannot change after the export.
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

/** Persons whose closed month was removed after its retention period: not open either */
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
 * Persons whose month has to be closed before payroll gets a file: the members of the month with a
 * model by its end, and whoever left before it but stamped in it, with a model. Of a person whose
 * membership is gone (removed before Soll knew a last day) every record counts, as nobody could say
 * later whether there was a model. Who has records but no model is named by `ohneModell`.
 */
const beschaeftigt = (db: Db, betriebId: string, monat: Monat): string[] => {
  const mitglieder = new Map(mitgliedschaftenIn(db, betriebId).map((m) => [m.nutzerId, m]));
  const mitglied = (id: string) => mitglieder.get(id);
  const gestempelt = mitStempeln(db, betriebId, monat);
  const modell = mitModell(db, betriebId, monat).filter((id) => {
    const m = mitglied(id);
    return m !== undefined && (istDabei(m, ersterTag(monat)) || gestempelt.has(id));
  });
  const entfernt = [...gestempelt, ...abwesendIn(db, betriebId, monat)].filter(
    (id) => mitglied(id) === undefined,
  );
  return [...new Set([...modell, ...entfernt])];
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
const mitAbschluss = (db: Db, betriebId: string): string[] =>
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

/** The overtime paid out per person, in minutes: of a month, or of all months without one */
const auszahlungen = (db: Db, betriebId: string, monat?: Monat): Map<string, number> => {
  const summen = new Map<string, number>();
  const zeilen = db
    .select({ nutzerId: kontoAnpassungen.nutzerId, minuten: kontoAnpassungen.minuten })
    .from(kontoAnpassungen)
    .where(
      and(
        eq(kontoAnpassungen.betriebId, betriebId),
        eq(kontoAnpassungen.art, "auszahlung"),
        monat === undefined ? undefined : eq(kontoAnpassungen.monat, monat),
      ),
    )
    .all();
  for (const { nutzerId, minuten } of zeilen)
    summen.set(nutzerId, (summen.get(nutzerId) ?? 0) + (minuten ?? 0));
  return summen;
};

/** Whoever payroll may have to pay after they left: with a closed month or overtime paid out */
export const nochAbzurechnen = (db: Db, betriebId: string): string[] => [
  ...new Set([...mitAbschluss(db, betriebId), ...auszahlungen(db, betriebId).keys()]),
];

/** Who left the business before a day */
const ausgeschieden = (db: Db, betriebId: string, tag: Tag): Set<string> =>
  new Set(
    mitgliedschaftenIn(db, betriebId)
      .filter((m) => !istDabei(m, tag))
      .map(({ nutzerId }) => nutzerId),
  );

/** Who was absent in the month; leave planned past the last day is nothing of the months after it */
const abwesendImBetrieb = (db: Db, betriebId: string, monat: Monat): string[] => {
  const vorher = ausgeschieden(db, betriebId, ersterTag(monat));
  return abwesendIn(db, betriebId, monat).filter((id) => !vorher.has(id));
};

/**
 * What payroll takes of a month: the closed months as `datevExport` takes them; `offen`, whose
 * month is not closed yet; `ohneModell`, who has records in it but no model, so their hours are not
 * in the file; and `auszahlungOhnePosten`, whose overtime paid out is not in it: with an hourly wage
 * every hour worked is in the file of its month already, and would be paid twice. Overtime paid out
 * in a month without a closing, as after the last day, is in the file all the same. Someone who left without a model never holds the file up, also with their month
 * closed: a model can no longer be assigned to it.
 */
export const lohndaten = (
  db: Db,
  betriebId: string,
  monat: Monat,
  heute: Tag,
): {
  monate: LohnmonatEingabe[];
  offen: string[];
  ohneModell: string[];
  auszahlungOhnePosten: string[];
} => {
  const standort = standortVon(db, betriebId);
  const modell = new Set(mitModell(db, betriebId, monat));
  const gegangen = ausgeschieden(db, betriebId, heute);
  const alle = abgeschlossene(db, betriebId, monat);
  const zahlbar = (id: string) => modell.has(id) || !gegangen.has(id);
  const ausgezahlt = auszahlungen(db, betriebId, monat);
  const jeStunde = [...ausgezahlt.keys()].filter(
    (id) => modellAm(db, betriebId, id, letzterTag(monat))?.lohnArt === "stunde",
  );
  for (const id of jeStunde) ausgezahlt.delete(id);
  const abgerechnet = alle
    .filter(({ nutzerId }) => zahlbar(nutzerId))
    .map(
      ({ nutzerId, inhalt }): LohnmonatEingabe => ({
        nutzerId,
        monat,
        tage: inhalt.tage,
        gegeneintraege: inhalt.gegeneintraege.map(({ tag, minuten }) => ({ tag, minuten })),
        modelle: lohnmodelle(db, betriebId, nutzerId),
        standort,
        ...lohnabwesenheiten(db, betriebId, inhalt),
        ueberstundenMinuten: ausgezahlt.get(nutzerId) ?? 0,
      }),
    );
  const geschlossen = new Set([
    ...alle.map((m) => m.nutzerId),
    ...ausgesondert(db, betriebId, monat),
  ]);
  const offen = beschaeftigt(db, betriebId, monat).filter((id) => !geschlossen.has(id));
  const schonDa = new Set([...abgerechnet.map((m) => m.nutzerId), ...offen]);
  const weg = new Set(ausgesondert(db, betriebId, monat));
  const nurAuszahlung = [...ausgezahlt]
    .filter(([id]) => !schonDa.has(id) && !weg.has(id))
    .map(
      ([nutzerId, ueberstundenMinuten]): LohnmonatEingabe => ({
        nutzerId,
        monat,
        tage: [],
        gegeneintraege: [],
        modelle: [],
        standort,
        ueberstundenMinuten,
      }),
    );
  const aufgezeichnet = new Set([
    ...mitStempeln(db, betriebId, monat),
    ...abwesendImBetrieb(db, betriebId, monat),
    ...alle
      .filter(({ nutzerId, inhalt }) => !zahlbar(nutzerId) && inhalt.gegeneintraege.length > 0)
      .map(({ nutzerId }) => nutzerId),
  ]);
  return {
    monate: [...abgerechnet, ...nurAuszahlung],
    offen: offen.sort(),
    ohneModell: [...aufgezeichnet].filter((id) => !modell.has(id)).sort(),
    auszahlungOhnePosten: jeStunde.sort(),
  };
};
