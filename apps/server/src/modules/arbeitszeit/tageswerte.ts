import { type Abwesenheit, type SollGrundlagen, type Tag, tagesSoll } from "@soll/arbeitszeit";
import type { Db } from "../../db/oeffnen.ts";
import { sollGrundlagen } from "./grundlagen.ts";
import type { Monatsinhalt } from "./monatsinhalt.ts";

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

/** Each day's Soll, holiday and credit, as `monatsstand` counts them */
export const tageswerte = (
  tage: readonly Tag[],
  grundlagen: SollGrundlagen | null,
  abwesenheiten: readonly Abwesenheit[],
): Tageswert[] =>
  tage.map((tag) => {
    const soll = grundlagen && tagesSoll(tag, grundlagen, abwesenheiten);
    return soll?.ok
      ? {
          tag,
          sollMinuten: soll.wert.sollMinuten,
          feiertag: soll.wert.feiertag?.name ?? null,
          gutschriftMinuten: soll.wert.gutschriftMinuten,
        }
      : { tag, sollMinuten: null, feiertag: null, gutschriftMinuten: 0 };
  });

/**
 * The days of a month's content by R-33, computed when shown and never stored: the content and its
 * Prüfwert stay as they were closed. The absences are the ones the content records.
 */
export const tageswerteDesInhalts = (
  db: Db,
  betriebId: string,
  inhalt: Monatsinhalt,
): Tageswert[] => {
  const tage = inhalt.tage.map((aufzeichnung) => aufzeichnung.tag);
  const abwesenheiten = inhalt.tage.flatMap((aufzeichnung) =>
    (aufzeichnung.abwesenheiten ?? []).map((a) => ({ ...a, tag: aufzeichnung.tag })),
  );
  return tageswerte(tage, sollGrundlagen(db, betriebId, inhalt.nutzerId, tage), abwesenheiten);
};
