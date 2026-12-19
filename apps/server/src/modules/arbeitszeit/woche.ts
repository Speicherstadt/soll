import {
  arbeitstage,
  beginnInBerlin,
  monatVon,
  plusTage,
  type Tag,
  tagesSoll,
  tagInBerlin,
  zeitraumstand,
} from "@soll/arbeitszeit";
import type { Db } from "../../db/oeffnen.ts";
import { abwesenheitstage } from "./abwesenheiten/lesen.ts";
import { sollGrundlagen } from "./grundlagen.ts";
import { monatJetzt } from "./monat.ts";
import { lesefenster, type Monatsinhalt } from "./monatsinhalt.ts";
import { stempelungenIn } from "./stempelungen.ts";

/**
 * The Soll of a day of the week: 0 on a holiday, null without a model ("nicht hinterlegt"); with
 * the minutes its absences credit to Ist, so the rows add up to the week's Ist
 */
export type Wochentag = {
  tag: Tag;
  sollMinuten: number | null;
  feiertag: string | null;
  gutschriftMinuten: number;
};

/** A week of a person now (#139) */
export type Woche = {
  montag: Tag;
  /** the month or two months the week lies in, whose records and findings the week shows */
  inhalte: Monatsinhalt[];
  tage: Wochentag[];
  /** null: the week's Soll is "nicht hinterlegt" on the days in `nichtHinterlegt` */
  summen: { sollMinuten: number; istMinuten: number; saldoMinuten: number } | null;
  nichtHinterlegt: Tag[];
};

/**
 * A person's week now, from Monday: each day's records and findings as the month shows them, each
 * day's Soll by the rule of the month (a holiday 0, leave credited), and Soll, Ist and balance of
 * the seven days (`zeitraumstand`, R-33)
 */
export const wocheJetzt = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  montag: Tag,
  jetzt: number,
): Woche => {
  const tage = Array.from({ length: 7 }, (_, index) => plusTage(montag, index));
  const sonntag = tage[6] as Tag;
  const monate = [...new Set(tage.map(monatVon))];
  const inhalte = monate.map((monat) => monatJetzt(db, betriebId, nutzerId, monat, jetzt).inhalt);
  const grundlagen = sollGrundlagen(db, betriebId, nutzerId, tage);
  // an open sickness counts up to today, or to Sunday once the week is over
  const offenBis = tagInBerlin(Math.min(jetzt, beginnInBerlin(sonntag)));
  const abwesenheiten = abwesenheitstage(db, betriebId, nutzerId, montag, sonntag, offenBis);
  // the stamps of the months the week lies in, so a shift ends where the month has it end
  const von = lesefenster(monatVon(montag)).von;
  const bis = Math.min(lesefenster(monatVon(sonntag)).bis, beginnInBerlin(plusTage(sonntag, 3)));
  const gelesen = arbeitstage(stempelungenIn(db, betriebId, nutzerId, von, bis), jetzt);
  const stand =
    grundlagen &&
    zeitraumstand(tage, {
      ...grundlagen,
      abwesenheiten,
      arbeitstage: gelesen.ok ? gelesen.wert : [],
    });
  return {
    montag,
    inhalte,
    tage: tage.map((tag) => {
      const soll = grundlagen && tagesSoll(tag, grundlagen, abwesenheiten);
      return soll?.ok
        ? {
            tag,
            sollMinuten: soll.wert.sollMinuten,
            feiertag: soll.wert.feiertag?.name ?? null,
            gutschriftMinuten: soll.wert.gutschriftMinuten,
          }
        : { tag, sollMinuten: null, feiertag: null, gutschriftMinuten: 0 };
    }),
    summen: stand?.ok
      ? {
          sollMinuten: stand.wert.sollMinuten,
          istMinuten: stand.wert.istMinuten,
          saldoMinuten: stand.wert.saldoMinuten,
        }
      : null,
    nichtHinterlegt: stand?.ok ? [] : stand?.grund === "nicht_hinterlegt" ? stand.tage : tage,
  };
};
