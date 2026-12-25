import { type Abwesenheit, type SollGrundlagen, type Tag, tagesSoll } from "@soll/arbeitszeit";
import type { Db } from "../../db/oeffnen.ts";
import { imArbeitsverhaeltnis, sollGrundlagen } from "./grundlagen.ts";
import type { Monatsinhalt, Summen } from "./monatsinhalt.ts";
import { sollAm } from "./zuordnungen.ts";

/**
 * The Soll of a day by R-33: 0 on a holiday, null without a model ("nicht hinterlegt"); with the
 * minutes its absences credit to Ist, so the rows of a week, a month and the time sheet add up to
 * their sums (#139, #183)
 */
export type Tageswert = {
  tag: Tag;
  sollMinuten: number | null;
  feiertag: string | null;
  gutschriftMinuten: number;
};

/** A day whose Soll is "nicht hinterlegt" */
const offen = (tag: Tag): Tageswert => ({
  tag,
  sollMinuten: null,
  feiertag: null,
  gutschriftMinuten: 0,
});

/**
 * Each day's Soll, holiday and credit, as the month counts them: a day of the employment on which
 * the assigned model does not hold yet is "nicht hinterlegt", never the former model's value
 */
export const tageswerte = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  tage: readonly Tag[],
  abwesenheiten: readonly Abwesenheit[],
): Tageswert[] => {
  const grundlagen = sollGrundlagen(db, betriebId, nutzerId, tage);
  const ohneModell = (tag: Tag, { beschaeftigung, plan }: SollGrundlagen) =>
    imArbeitsverhaeltnis(beschaeftigung, tag) &&
    !plan?.has(tag) &&
    sollAm(db, betriebId, nutzerId, tag) === null;
  return tage.map((tag) => {
    const soll =
      grundlagen === null || ohneModell(tag, grundlagen)
        ? null
        : tagesSoll(tag, grundlagen, abwesenheiten);
    return soll?.ok
      ? {
          tag,
          sollMinuten: soll.wert.sollMinuten,
          feiertag: soll.wert.feiertag?.name ?? null,
          gutschriftMinuten: soll.wert.gutschriftMinuten,
        }
      : offen(tag);
  });
};

/**
 * Whether the days add up to the month's stored Soll and credit, with no day left open.
 * shortcut: a new Land with as many holidays on other days of the month still fits; telling them
 * apart needs the place in the closed content.
 */
const passtZu = (werte: readonly Tageswert[], summen: Summen): boolean =>
  werte.every((wert) => wert.sollMinuten !== null) &&
  werte.reduce((summe, wert) => summe + (wert.sollMinuten ?? 0), 0) === summen.sollMinuten &&
  werte.reduce((summe, wert) => summe + wert.gutschriftMinuten, 0) === summen.gutschriftMinuten;

/**
 * The days of a month's content by R-33, computed when shown and never stored: the content and its
 * Prüfwert stay as they were closed. The absences are the ones the content records.
 *
 * The place and the start of the employment are not part of the content. If they changed since the
 * month was closed, the days no longer add up to its sums; then each day shows the minutes the
 * content records. With sums there, a day without minutes lay outside the employment: 0.
 */
export const tageswerteDesInhalts = (
  db: Db,
  betriebId: string,
  { nutzerId, tage, summen, nichtHinterlegt }: Monatsinhalt,
): Tageswert[] => {
  const abwesenheiten = tage.flatMap((aufzeichnung) =>
    (aufzeichnung.abwesenheiten ?? []).map((a) => ({ ...a, tag: aufzeichnung.tag })),
  );
  const werte = tageswerte(
    db,
    betriebId,
    nutzerId,
    tage.map((aufzeichnung) => aufzeichnung.tag),
    abwesenheiten,
  );
  // a month without sums keeps the days it was closed with as "nicht hinterlegt"
  if (summen === null)
    return werte.map((wert) => (nichtHinterlegt.includes(wert.tag) ? offen(wert.tag) : wert));
  if (passtZu(werte, summen)) return werte;
  return tage.map(({ tag, planMinuten, modellMinuten }) => ({
    tag,
    sollMinuten: planMinuten ?? modellMinuten ?? 0,
    feiertag: null,
    gutschriftMinuten: 0,
  }));
};
