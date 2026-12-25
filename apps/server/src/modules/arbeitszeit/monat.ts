import {
  type Abwesenheit,
  type Arbeitstag,
  type ArbzgOptionen,
  arbeitstage,
  ausgleichszeitraum,
  type Befund,
  beginnInBerlin,
  ersterTag,
  feiertage,
  hoechstarbeitszeit,
  letzterTag,
  type Monat,
  monatsstand,
  monatVon,
  plusTage,
  ruhepausen,
  ruhezeit,
  type Standort,
  type Tag,
  tagInBerlin,
} from "@soll/arbeitszeit";
import { and, eq, gte, lte } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { korrekturen } from "../../db/schema.ts";
import { abwesenheitstage, neutraleTage } from "./abwesenheiten/lesen.ts";
import {
  arbzgEinstellungen,
  beschaeftigungVon,
  imArbeitsverhaeltnis,
  standortVon,
} from "./grundlagen.ts";
import { startsaldenIm } from "./konten/stichtag.ts";
import {
  type Aufzeichnung,
  aufzeichnungen,
  type Gegeneintrag,
  lesefenster,
  type Monatsinhalt,
  monatsinhalt,
  type Summen,
} from "./monatsinhalt.ts";
import { planSollImMonat } from "./sollquellen.ts";
import { stempelungenIn } from "./stempelungen.ts";
import { modellAm, modellabschnitte, sollAm } from "./zuordnungen.ts";

/*
 * A person's month as the database holds it now, brought into the form of `monatsinhalt` (S-306).
 */

/** The stamps a month is read from (`lesefenster`) */
const stempelDesMonats = (db: Db, betriebId: string, nutzerId: string, monat: Monat) => {
  const { von, bis } = lesefenster(monat);
  return stempelungenIn(db, betriebId, nutzerId, von, bis);
};

/**
 * The approved absences of a month (S-401); an open sickness counts up to today, or to the month's
 * last day once the month is over
 */
const abwesenheitenDesMonats = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
  heute: Tag,
): Abwesenheit[] => {
  const ende = letzterTag(monat);
  return abwesenheitstage(
    db,
    betriebId,
    nutzerId,
    ersterTag(monat),
    ende,
    heute < ende ? heute : ende,
  );
};

/**
 * The records of a month now: what the check page compares with the month as closed. It checks
 * months that are over, so an open sickness counts to their last day.
 */
export const aufzeichnungenJetzt = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
): Aufzeichnung[] =>
  aufzeichnungen(
    monat,
    stempelDesMonats(db, betriebId, nutzerId, monat),
    (tag) => sollAm(db, betriebId, nutzerId, tag),
    abwesenheitenDesMonats(db, betriebId, nutzerId, monat, letzterTag(monat)),
    (tag) => modellAm(db, betriebId, nutzerId, tag)?.pausenabzug === true,
    planSollImMonat(db, betriebId, nutzerId, monat),
  );

/** The holidays at the place in the year of the month and the one before, for R-03 */
const feiertageUm = (standort: Standort | null, monat: Monat): Set<Tag> => {
  if (standort === null) return new Set();
  const jahr = Number(monat.slice(0, 4));
  return new Set(
    [jahr - 1, jahr].flatMap((j) => {
      const ergebnis = feiertage(j, standort);
      return ergebnis.ok ? ergebnis.feiertage.map((feiertag) => feiertag.tag) : [];
    }),
  );
};

/**
 * What §§ 3 and 5 ArbZG need besides the month: the settings of the business (industry, chosen
 * Ausgleichszeitraum), the holidays, and the neutral days of every month the periods read
 */
const pruefoptionen = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
  jetzt: number,
): ArbzgOptionen => {
  const { von, bis } = lesefenster(monat);
  const letzter = tagInBerlin(bis - 1);
  const heute = tagInBerlin(jetzt);
  // days as text YYYY-MM-DD: the earlier one sorts first; an open sickness counts up to it
  const offenBis = [heute, letzter].sort()[0] as Tag;
  return {
    jetzt,
    ...arbzgEinstellungen(db, betriebId),
    feiertage: feiertageUm(standortVon(db, betriebId), monat),
    neutral: neutraleTage(
      abwesenheitstage(db, betriebId, nutzerId, tagInBerlin(von), letzter, offenBis),
    ),
  };
};

/** The longest a rest shortened under § 5 Abs. 2 ArbZG may wait for its balance (four weeks) */
const RUHE_AUSGLEICH_TAGE = 28;

/**
 * R-05 over the month and, where the industry may shorten a rest, over the weeks after it in which
 * the balance must lie: cut off at the month, the time after the last stamp read would count as that
 * balance, and a rest never balanced would show no Verstoß
 */
const ruheBefunde = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
  tage: readonly Arbeitstag[],
  optionen: ArbzgOptionen,
): Befund[] => {
  if (optionen.branche === undefined || optionen.branche === "andere")
    return ruhezeit(tage, optionen).befunde;
  const bis = beginnInBerlin(plusTage(letzterTag(monat), RUHE_AUSGLEICH_TAGE + 2));
  const weiter = arbeitstage(
    stempelungenIn(db, betriebId, nutzerId, lesefenster(monat).von, bis),
    optionen.jetzt,
  );
  return ruhezeit(weiter.ok ? weiter.wert : tage, optionen).befunde;
};

/**
 * R-01 from the stamps, R-02, R-04 and R-05 as the day view checks them (S-304), R-03 over the
 * periods that reach into the month (docs/stempeln.md: the Ausgleichszeitraum comes with closing),
 * with the days of absence neutral (S-401), all with the settings of the business
 */
const befundeDesMonats = (
  tage: readonly Arbeitstag[],
  monat: Monat,
  optionen: ArbzgOptionen,
  ruhe: readonly Befund[],
): Befund[] =>
  [
    ...tage.flatMap((tag) => tag.befunde),
    ...hoechstarbeitszeit(tage).befunde,
    ...ausgleichszeitraum(tage, optionen).befunde,
    ...ruhepausen(tage).befunde,
    ...ruhe,
  ].filter((befund) => befund.tage.some((tag) => monatVon(tag) === monat));

/** Soll and Ist; null with the days that lack a model or the holidays ("nicht hinterlegt") */
const summenDesMonats = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
  tage: readonly Arbeitstag[],
  aufzeichnung: readonly Aufzeichnung[],
  abwesenheiten: readonly Abwesenheit[],
  plan: ReadonlyMap<Tag, number>,
): { summen: Summen | null; nichtHinterlegt: Tag[]; befunde: Befund[] } => {
  // a day of the plan needs no model: the plan is its Soll (S-505)
  const ohneModell = aufzeichnung
    .filter((tag) => tag.modellMinuten === null && tag.planMinuten === undefined)
    .map((t) => t.tag);
  const standort = standortVon(db, betriebId);
  const beschaeftigung = beschaeftigungVon(db, betriebId, nutzerId);
  if (standort === null || beschaeftigung === null)
    return { summen: null, nichtHinterlegt: aufzeichnung.map((tag) => tag.tag), befunde: [] };
  const stand = monatsstand(monat, {
    modelle: modellabschnitte(db, betriebId, nutzerId),
    standort,
    beschaeftigung,
    arbeitstage: tage,
    abwesenheiten,
    plan,
  });
  if (!stand.ok)
    return {
      summen: null,
      nichtHinterlegt: stand.grund === "nicht_hinterlegt" ? stand.tage : ohneModell,
      befunde: [],
    };
  // a day of the employment without a model is never counted as 0 (CLAUDE.md, "Never")
  const fehlend = ohneModell.filter((tag) => imArbeitsverhaeltnis(beschaeftigung, tag));
  if (fehlend.length > 0) return { summen: null, nichtHinterlegt: fehlend, befunde: [] };
  const {
    sollMinuten,
    gearbeitetMinuten,
    pausenabzugMinuten,
    gutschriftMinuten,
    istMinuten,
    saldoMinuten,
  } = stand.wert;
  return {
    summen: {
      sollMinuten,
      gearbeitetMinuten,
      gutschriftMinuten,
      istMinuten,
      saldoMinuten,
      ...(pausenabzugMinuten > 0 ? { pausenabzugMinuten } : {}),
    },
    nichtHinterlegt: [],
    // R-24: sickness without a certificate in leave (§ 9 BUrlG)
    befunde: stand.wert.befunde,
  };
};

/**
 * A counter-entry counts in the month it is entered in (docs/plan.md, "Korrektur nach dem
 * Abschluss"): its minutes go into the Ist and the balance of that month
 */
const mitGegeneintraegen = (summen: Summen, gegeneintraege: readonly Gegeneintrag[]): Summen => {
  const minuten = gegeneintraege.reduce((summe, eintrag) => summe + eintrag.minuten, 0);
  return {
    ...summen,
    istMinuten: summen.istMinuten + minuten,
    saldoMinuten: summen.saldoMinuten + minuten,
  };
};

/** Counter-entries entered in a month (`gebucht_in`) or made to its days (`tag`) */
export const gegeneintraegeVon = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  wo: { gebuchtIn: Monat } | { monat: Monat },
): (Gegeneintrag & { korrekturId: string; von: string; am: number; gebuchtIn: Monat })[] =>
  db
    .select()
    .from(korrekturen)
    .where(
      and(
        eq(korrekturen.betriebId, betriebId),
        eq(korrekturen.nutzerId, nutzerId),
        ...("gebuchtIn" in wo
          ? [eq(korrekturen.gebuchtIn, wo.gebuchtIn)]
          : [
              gte(korrekturen.tag, ersterTag(wo.monat)),
              lte(korrekturen.tag, letzterTag(wo.monat)),
            ]),
      ),
    )
    .orderBy(korrekturen.erstelltAm)
    .all()
    .map((zeile) => ({
      korrekturId: zeile.korrekturId,
      tag: zeile.tag,
      minuten: zeile.minuten,
      grund: zeile.grund,
      von: zeile.erstelltVon,
      am: zeile.erstelltAm,
      gebuchtIn: zeile.gebuchtIn,
    }));

/** A person's month now, with the days whose shift is still open (they block closing) */
export const monatJetzt = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
  jetzt: number,
): { inhalt: Monatsinhalt; offeneTage: Tag[] } => {
  const stempel = stempelDesMonats(db, betriebId, nutzerId, monat);
  const ergebnis = arbeitstage(stempel, jetzt);
  const alle = ergebnis.ok ? ergebnis.wert : [];
  const abwesenheiten = abwesenheitenDesMonats(db, betriebId, nutzerId, monat, tagInBerlin(jetzt));
  const plan = planSollImMonat(db, betriebId, nutzerId, monat);
  const tage = aufzeichnungen(
    monat,
    stempel,
    (tag) => sollAm(db, betriebId, nutzerId, tag),
    abwesenheiten,
    (tag) => modellAm(db, betriebId, nutzerId, tag)?.pausenabzug === true,
    plan,
  );
  const imMonat = alle.filter((tag) => monatVon(tag.tag) === monat);
  const gegeneintraege = gegeneintraegeVon(db, betriebId, nutzerId, { gebuchtIn: monat });
  const stand = summenDesMonats(db, betriebId, nutzerId, monat, imMonat, tage, abwesenheiten, plan);
  const optionen = pruefoptionen(db, betriebId, nutzerId, monat, jetzt);
  return {
    inhalt: monatsinhalt({
      monat,
      nutzerId,
      tage,
      summen: stand.summen && mitGegeneintraegen(stand.summen, gegeneintraege),
      nichtHinterlegt: stand.nichtHinterlegt,
      befunde: [
        ...befundeDesMonats(
          alle,
          monat,
          optionen,
          ruheBefunde(db, betriebId, nutzerId, monat, alle, optionen),
        ),
        ...stand.befunde,
      ],
      gegeneintraege,
      startsalden: startsaldenIm(db, betriebId, nutzerId, monat),
    }),
    // a day with a shift still open; a stamp without Kommen opens none (it is an R-01 finding)
    offeneTage: imMonat
      .filter((tag) => tag.schichten.some((schicht) => schicht.offen !== null))
      .map((tag) => tag.tag),
  };
};
