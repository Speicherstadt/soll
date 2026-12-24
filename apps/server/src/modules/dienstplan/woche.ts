import {
  bedarfsDeckung,
  type Deckung,
  type Kalenderwoche,
  planWoche,
  plusTage,
  type Tag,
} from "@soll/arbeitszeit";
import { darf } from "../../auth/rollen.ts";
import type { Db } from "../../db/oeffnen.ts";
import { mitgliederAm, namenVon } from "../mitglieder/index.ts";
import { type Feiertagsname, feiertageAm, standorteLesen } from "../standorte/index.ts";
import { bedarfeLesen } from "./bedarf.ts";
import { type WochenBefund, wochenBefunde } from "./pruefung.ts";
import { type Schicht, schichtenZwischen } from "./schichten.ts";

export type Planperson = { nutzerId: string; name: string };

export type Wochenansicht = {
  standortId: string;
  tage: Tag[];
  kw: Kalenderwoche;
  /** the people of the rows; for whoever plans every plannable member */
  personen: Planperson[];
  schichten: Schicht[];
  /** the holidays at the site in the week, for everyone who reads the plan */
  feiertage: Feiertagsname[];
  /** the need per role and its coverage; only for whoever plans */
  deckung: Deckung[] | null;
  /** the findings of the rules on the shifts shown (S-502); only for whoever plans */
  befunde: WochenBefund[] | null;
};

const feiertageDerWoche = (
  db: Db,
  betriebId: string,
  standortId: string,
  tage: readonly Tag[],
): Feiertagsname[] => {
  const ort = standorteLesen(db, betriebId).find((s) => s.standortId === standortId);
  const [von] = tage;
  const bis = tage.at(-1);
  return ort && von && bis ? feiertageAm(ort, von, bis) : [];
};

/** Only the shifts of the week itself, without the neighbouring days read for the coverage */
const ohneAlte = (alle: Schicht[], tage: readonly Tag[]) =>
  alle.filter((schicht) => tage.includes(schicht.tag));

/**
 * The week of a site for whoever plans: drafts included, every member who can be planned as a row
 * (names of colleagues are what a plan shows, docs/plan.md "Wer die Mitgliederliste sieht"), and the
 * coverage of the need. A night shift of the Sunday before reaches into Monday's need, and Sunday's
 * need over midnight reaches into the next Monday's shifts, so both days are read for the coverage,
 * not shown. The findings of the rules on the shifts shown (S-502). No sums per person (BetrVG § 87,
 * CLAUDE.md).
 */
export const planerWoche = (
  db: Db,
  betriebId: string,
  standortId: string,
  tag: Tag,
  jetzt: number,
) => {
  const { tage, kw } = planWoche(tag);
  const alle = schichtenZwischen(
    db,
    betriebId,
    standortId,
    plusTage(tage[0] ?? tag, -1),
    plusTage(tage[6] ?? tag, 1),
  );
  const personen = mitgliederAm(db, betriebId, tage[0] ?? tag)
    .filter(({ rolle }) => darf(rolle, "stempeln"))
    .map(({ nutzerId, name }) => ({ nutzerId, name }));
  const gezeigt = ohneAlte(alle, tage);
  const namen = namenVon(
    db,
    gezeigt.flatMap((schicht) => (schicht.nutzerId ? [schicht.nutzerId] : [])),
  );
  const fehlende = [...namen]
    .filter(([nutzerId]) => !personen.some((person) => person.nutzerId === nutzerId))
    .map(([nutzerId, name]) => ({ nutzerId, name }));
  return {
    standortId,
    tage,
    kw,
    personen: [...personen, ...fehlende],
    schichten: gezeigt,
    feiertage: feiertageDerWoche(db, betriebId, standortId, tage),
    deckung: bedarfsDeckung(tage, bedarfeLesen(db, betriebId, standortId), alle),
    befunde: wochenBefunde(db, betriebId, standortId, gezeigt, jetzt),
  } satisfies Wochenansicht;
};

/**
 * The week of a site for everyone else: published shifts only (S-503), the draft stays with owner
 * and planner; the rows are the people of those shifts, no member list and no need
 */
export const veroeffentlichteWoche = (
  db: Db,
  betriebId: string,
  standortId: string,
  tag: Tag,
): Wochenansicht => {
  const { tage, kw } = planWoche(tag);
  const schichten = schichtenZwischen(
    db,
    betriebId,
    standortId,
    tage[0] ?? tag,
    tage[6] ?? tag,
  ).filter((schicht) => schicht.veroeffentlichtAm !== null);
  const namen = namenVon(
    db,
    schichten.flatMap((schicht) => (schicht.nutzerId ? [schicht.nutzerId] : [])),
  );
  return {
    standortId,
    tage,
    kw,
    personen: [...namen].map(([nutzerId, name]) => ({ nutzerId, name })),
    schichten,
    feiertage: feiertageDerWoche(db, betriebId, standortId, tage),
    deckung: null,
    befunde: null,
  };
};
