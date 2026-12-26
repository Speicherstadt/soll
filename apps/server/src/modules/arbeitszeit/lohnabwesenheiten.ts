import {
  ersterTag,
  gutschriften,
  type SollGrundlagen,
  type Tag,
  tagesSoll,
} from "@soll/arbeitszeit";
import type { LohnmonatEingabe } from "@soll/export";
import type { Db } from "../../db/oeffnen.ts";
import { beschaeftigungVon, imArbeitsverhaeltnis, standortVon } from "./grundlagen.ts";
import type { Aufzeichnung, Monatsinhalt } from "./monatsinhalt.ts";
import { modellabschnitte } from "./zuordnungen.ts";

type Lohnabwesenheiten = Required<Pick<LohnmonatEingabe, "abwesenheiten" | "abwesendOhneStunden">>;

/** Whether a day of the employment was closed without a model or plan: its Soll is not known */
const ohneSoll = (tag: Aufzeichnung, { beschaeftigung }: SollGrundlagen): boolean =>
  tag.modellMinuten === null &&
  tag.planMinuten === undefined &&
  imArbeitsverhaeltnis(beschaeftigung, tag.tag);

/** The hours of the absences of some days, by kind, and the days whose Soll is "nicht hinterlegt" */
const stundenVon = (
  tage: readonly Aufzeichnung[],
  grundlagen: SollGrundlagen,
): Lohnabwesenheiten => {
  const abwesenheiten: Lohnabwesenheiten["abwesenheiten"][number][] = [];
  const abwesendOhneStunden: Tag[] = [];
  for (const aufzeichnung of tage) {
    const { tag } = aufzeichnung;
    const amTag = (aufzeichnung.abwesenheiten ?? []).map((a) => ({ ...a, tag }));
    const soll = ohneSoll(aufzeichnung, grundlagen) ? null : tagesSoll(tag, grundlagen, amTag);
    if (!soll?.ok) abwesendOhneStunden.push(tag);
    else
      for (const { art, minuten } of gutschriften(soll.wert.abwesenheiten, soll.wert.sollMinuten))
        abwesenheiten.push({ tag, art, minuten });
  }
  return { abwesenheiten, abwesendOhneStunden };
};

/**
 * The absences of a closed month with the hours they were credited, for payroll. The content keeps
 * the absences and the sum of their credit, not the minutes of each, so they are computed again and
 * have to give that sum. The employment is no part of the content: if its first or last day changed
 * since, the days count as employed, as they did at closing. If the sum still differs (the place got
 * other holidays), the days are named: a wage is never guessed and never left out silently.
 */
export const lohnabwesenheiten = (
  db: Db,
  betriebId: string,
  { nutzerId, monat, tage, summen }: Monatsinhalt,
): Lohnabwesenheiten => {
  const abwesend = tage.filter((tag) => (tag.abwesenheiten ?? []).length > 0);
  if (abwesend.length === 0) return { abwesenheiten: [], abwesendOhneStunden: [] };
  const alleOffen = { abwesenheiten: [], abwesendOhneStunden: abwesend.map(({ tag }) => tag) };
  const standort = standortVon(db, betriebId);
  if (standort === null) return alleOffen;
  const immer = { eintritt: ersterTag(monat) };
  const mit = (beschaeftigung: SollGrundlagen["beschaeftigung"]) =>
    stundenVon(abwesend, {
      standort,
      beschaeftigung,
      modelle: modellabschnitte(db, betriebId, nutzerId),
      // the plan as the month was closed with it
      plan: new Map(
        tage.flatMap(({ tag, planMinuten }) =>
          planMinuten === undefined ? [] : [[tag, planMinuten] as const],
        ),
      ),
    });
  const bekannt = mit(beschaeftigungVon(db, betriebId, nutzerId) ?? immer);
  if (summen === null) return bekannt;
  const passt = ({ abwesenheiten, abwesendOhneStunden }: Lohnabwesenheiten) =>
    abwesendOhneStunden.length === 0 &&
    abwesenheiten.reduce((summe, a) => summe + a.minuten, 0) === summen.gutschriftMinuten;
  return [bekannt, mit(immer)].find(passt) ?? alleOffen;
};
