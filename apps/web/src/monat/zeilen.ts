import {
  arbeitstage,
  type Monat,
  plusMonate,
  type Stempelung,
  tagesPausenabzug,
  tagInBerlin,
} from "@soll/arbeitszeit";
import type { Aufzeichnung, Blattbefund, Tageswert } from "./typen.ts";

export type ZeilenAbwesenheit = NonNullable<Aufzeichnung["abwesenheiten"]>[number];

/** A row of the month's table: first and last stamp, break and work in whole minutes, findings */
export type Zeile = {
  tag: string;
  beginn: number | null;
  ende: number | null;
  pauseMinuten: number;
  arbeitsMinuten: number;
  /** the day's Soll by R-33: 0 on a holiday; null: nicht hinterlegt */
  sollMinuten: number | null;
  sollAusPlan?: boolean;
  /** the holiday at the place, whose Soll is 0 */
  feiertag: string | null;
  /** the minutes the day's absences credit to Ist */
  gutschriftMinuten: number;
  befunde: Blattbefund[];
  geaendert: boolean;
  /** the day's approved absences (S-401) */
  abwesenheiten: ZeilenAbwesenheit[];
};

/**
 * The rows of a month from its records, with the same functions as the server (S-201): a night
 * shift stays on the day it began, a shift still open has no end. Soll, holiday and credit of each
 * day come from the server by R-33, so the rows add up to the sums (#183).
 */
export const zeilenDesMonats = (
  tage: readonly Aufzeichnung[],
  befunde: readonly Blattbefund[],
  geaendert: readonly string[],
  jetzt: number,
  werte: readonly Tageswert[],
): Zeile[] => {
  const wertAm = new Map(werte.map((wert) => [wert.tag, wert]));
  const stempel: Stempelung[] = tage.flatMap((tag) =>
    tag.stempel.map(([art, zeitpunkt]) => ({ art, zeitpunkt })),
  );
  const ergebnis = arbeitstage(stempel, Math.max(jetzt, ...stempel.map((s) => s.zeitpunkt)));
  const arbeit = new Map((ergebnis.ok ? ergebnis.wert : []).map((tag) => [tag.tag, tag]));
  return tage.map((aufzeichnung) => {
    const tag = arbeit.get(aufzeichnung.tag);
    // the automatic break the sums deduct too
    const abzug = tag ? tagesPausenabzug(tag, aufzeichnung.pausenabzug === true) : 0;
    const wert = wertAm.get(aufzeichnung.tag);
    return {
      tag: aufzeichnung.tag,
      beginn: tag?.beginn ?? null,
      ende: tag?.ende ?? null,
      pauseMinuten: (tag?.pausenMinuten ?? 0) + abzug,
      arbeitsMinuten: (tag?.arbeitsMinuten ?? 0) - abzug,
      sollMinuten: wert?.sollMinuten ?? null,
      sollAusPlan: aufzeichnung.planMinuten !== undefined,
      feiertag: wert?.feiertag ?? null,
      gutschriftMinuten: wert?.gutschriftMinuten ?? 0,
      befunde: befunde.filter((befund) => befund.tage.includes(aufzeichnung.tag)),
      geaendert: geaendert.includes(aufzeichnung.tag),
      abwesenheiten: aufzeichnung.abwesenheiten ?? [],
    };
  });
};

/** The month to show first: the one before the running month, the one a person closes next */
export const vormonat = (jetzt: number): Monat => plusMonate(tagInBerlin(jetzt).slice(0, 7), -1);

/** Whole minutes with a sign, for the balance: "+3:28", "-0:15" */
export const saldoText = (minuten: number): string => {
  const betrag = Math.abs(minuten);
  const text = `${Math.floor(betrag / 60)}:${String(betrag % 60).padStart(2, "0")}`;
  return minuten < 0 ? `-${text}` : `+${text}`;
};

/** Tone for a balance: positive is success, zero or negative flextime stays neutral (never danger) */
export const saldoTon = (minuten: number): "default" | "success" =>
  minuten > 0 ? "success" : "default";
