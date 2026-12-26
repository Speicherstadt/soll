import {
  ersterTag,
  type Gutschrift,
  gutschriften,
  letzterTag,
  type Tag,
  tagesSoll,
} from "@soll/arbeitszeit";
import type { Lohnabwesenheit } from "@soll/export";
import type { Db } from "../../db/oeffnen.ts";
import { standortVon } from "./grundlagen.ts";
import type { Aufzeichnung, Monatsinhalt } from "./monatsinhalt.ts";
import { modellabschnitte } from "./zuordnungen.ts";

/** The credited absences of a closed month, and the days whose hours nobody can tell any more */
export type Lohnabwesenheiten = { stunden: Lohnabwesenheit[]; unklar: Tag[] };

/** An absent day and what it is credited while employed; null: its Soll is "nicht hinterlegt" */
type Tagesgutschrift = { tag: Tag; gutschriften: Gutschrift[] | null };

const summe = (tage: readonly Tagesgutschrift[]): number =>
  tage.flatMap((t) => t.gutschriften ?? []).reduce((teil, { minuten }) => teil + minuten, 0);

const alsStunden = (tage: readonly Tagesgutschrift[]): Lohnabwesenheit[] =>
  tage.flatMap(({ tag, gutschriften: liste }) => (liste ?? []).map((g) => ({ tag, ...g })));

/** Each day of the content an absence takes hours of, with its credit, as if employed on every day of the month */
const tagesgutschriften = (
  db: Db,
  betriebId: string,
  { nutzerId, monat, tage }: Monatsinhalt,
): Tagesgutschrift[] => {
  const standort = standortVon(db, betriebId);
  const modelle = modellabschnitte(db, betriebId, nutzerId);
  const einTag = ({ tag, abwesenheiten = [], modellMinuten, planMinuten }: Aufzeichnung) => {
    if (standort === null || (modellMinuten === null && planMinuten === undefined)) return null;
    const soll = tagesSoll(
      tag,
      {
        standort,
        modelle,
        beschaeftigung: { eintritt: ersterTag(monat), austritt: letzterTag(monat) },
        // the plan as the month was closed with it
        ...(planMinuten === undefined ? {} : { plan: new Map([[tag, planMinuten]]) }),
      },
      abwesenheiten.map((a) => ({ ...a, tag })),
    );
    return soll.ok ? gutschriften(soll.wert.abwesenheiten, soll.wert.sollMinuten) : null;
  };
  return tage
    .filter((tag) => (tag.abwesenheiten ?? []).some(({ art }) => art !== "ueberstundenabbau"))
    .map((tag) => ({ tag: tag.tag, gutschriften: einTag(tag) }))
    .filter((tag) => tag.gutschriften?.length !== 0);
};

/**
 * The absences of a closed month with the hours they were credited, for payroll. The content keeps
 * the absences and the sum of their credit, not the minutes of each nor the last day the person had
 * at closing. The credit grows day by day, so the days up to which it gives that sum are the ones
 * that counted, whatever last day is entered now. No sum fits when the place got other holidays
 * since, and with several kinds of absence a cut at another day than the last one could be chance: then the days are named, never guessed and never left out silently.
 *
 * A month closed without sums ("nicht hinterlegt" on some day) has nothing to compare with: a day
 * without a model and one after the last day known now are named.
 */
export const lohnabwesenheiten = (
  db: Db,
  betriebId: string,
  inhalt: Monatsinhalt,
  letzter: Tag | null,
): Lohnabwesenheiten => {
  const tage = tagesgutschriften(db, betriebId, inhalt);
  if (inhalt.summen === null) {
    const unklar = (t: Tagesgutschrift) =>
      t.gutschriften === null || (letzter !== null && t.tag > letzter);
    return {
      stunden: alsStunden(tage.filter((t) => !unklar(t))),
      unklar: tage.filter(unklar).map(({ tag }) => tag),
    };
  }
  const { gutschriftMinuten } = inhalt.summen;
  const passt = (liste: readonly Tagesgutschrift[]) => summe(liste) === gutschriftMinuten;
  const bisLetzter = tage.filter((t) => letzter === null || t.tag <= letzter);
  // with one kind only, days cut off cannot put hours on the wrong wage type
  const eineArt = new Set(alsStunden(tage).map(({ art }) => art)).size === 1;
  const teile = eineArt ? tage.map((_, i) => tage.slice(0, i)) : [];
  const gefunden = [tage, bisLetzter, ...teile].find(passt);
  return gefunden === undefined
    ? { stunden: [], unklar: tage.map(({ tag }) => tag) }
    : { stunden: alsStunden(gefunden), unklar: [] };
};
