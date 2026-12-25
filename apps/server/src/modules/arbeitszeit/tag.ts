import {
  aktuellerTag,
  type Branche,
  beginnInBerlin,
  mitRuheBefunden,
  plusTage,
  stempelungenAm,
  type Tag,
  type Tagesstand,
  tagesstand,
  tagInBerlin,
} from "@soll/arbeitszeit";
import type { Db } from "../../db/oeffnen.ts";
import { abgeschlossenerInhalt } from "./abschluss.ts";
import { abwesenheitstage } from "./abwesenheiten/lesen.ts";
import { type Aenderung, aenderungenIn } from "./aenderungen.ts";
import { arbzgEinstellungen } from "./grundlagen.ts";
import { ruheBefundeAm, ruheVerkuerzbar } from "./ruhe.ts";
import { type Stempel, stempelungenIn } from "./stempelungen.ts";
import { tageswerte, tageswerteDesInhalts } from "./tageswerte.ts";
import { modellAm } from "./zuordnungen.ts";

/** A working day of one person as Heute and the times of a day show it (S-304) */
export type TagAnsicht = {
  tag: Tag;
  /** the server's clock when it answered, so the app counts on from there */
  jetzt: number;
  /** the day's Soll by R-33: 0 on a holiday; null: nicht hinterlegt */
  sollMinuten: number | null;
  /** the holiday at the place on a day with model minutes */
  feiertag: string | null;
  /** the minutes the day's absences credit to Ist */
  gutschriftMinuten: number;
  /** whether the person's model on this day enables automatic statutory break deduction */
  pausenabzug: boolean;
  /** the industry of the business (§ 5 Abs. 2 ArbZG), so the app judges a rest that follows alike */
  branche?: Branche;
  stand: Tagesstand;
  /** the stamps in force of the day */
  stempelungen: Stempel[];
  /**
   * the stamps in force around the day (the two days before and after), from which the app counts
   * the running day on with the same functions
   */
  umfeld: Stempel[];
  aenderungen: Aenderung[];
};

/**
 * The stamps a day needs: from two days before, so a night shift keeps its Kommen and the rest
 * before the day is known (R-05), to the end of the day after, for the rest after it
 */
const umfeldVon = (tag: Tag) => ({
  von: beginnInBerlin(plusTage(tag, -2)),
  bis: beginnInBerlin(plusTage(tag, 2)),
});

/**
 * The day `datum` of a person, or without a date the running day: the day of a shift that runs,
 * else today in Berlin
 */
export const tagLesen = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  datum: Tag | undefined,
  jetzt: number,
): TagAnsicht | null => {
  const heute = umfeldVon(tagInBerlin(jetzt));
  const tag =
    datum ?? aktuellerTag(stempelungenIn(db, betriebId, nutzerId, heute.von, jetzt + 1), jetzt);
  const { von, bis } = umfeldVon(tag);
  const umfeld = stempelungenIn(db, betriebId, nutzerId, von, bis);
  const modell = modellAm(db, betriebId, nutzerId, tag);
  const pausenabzug = modell?.pausenabzug === true;
  const { branche } = arbzgEinstellungen(db, betriebId);
  const industrie = branche === undefined ? {} : { branche };
  const gezaehlt = tagesstand(umfeld, jetzt, tag, { pausenabzug, ...industrie });
  if (!gezaehlt.ok) return null;
  // the balance of a shortened rest lies up to four weeks on: judged from there, as in the month
  const stand = ruheVerkuerzbar(industrie)
    ? mitRuheBefunden(
        gezaehlt.wert,
        ruheBefundeAm(db, betriebId, nutzerId, tag, { jetzt, ...industrie }),
      )
    : gezaehlt.wert;
  const amTag = stempelungenAm(umfeld, jetzt, tag);
  const ids = new Set(amTag.map((stempel) => stempel.stempelId));
  // a version no longer in force belongs to the working day it would have now: a night shift's
  // Gehen after midnight removed shows on the day the shift starts (CLAUDE.md, "Time")
  const gehoertZumTag = (stempel: Aenderung["vorher"]) => {
    if (stempel === null) return false;
    const probe = { ...stempel };
    return (
      tagInBerlin(stempel.zeitpunkt) === tag ||
      stempelungenAm([...umfeld, probe], jetzt, tag).includes(probe)
    );
  };
  const aenderungen = aenderungenIn(db, betriebId, nutzerId, von, bis).filter(
    (aenderung) =>
      ids.has(aenderung.stempelId) ||
      gehoertZumTag(aenderung.vorher) ||
      gehoertZumTag(aenderung.nachher),
  );
  // an open sickness counts up to today, as in the week and the month
  const abwesenheiten = abwesenheitstage(db, betriebId, nutzerId, tag, tag, tagInBerlin(jetzt));
  // a day of a closed month as the closed month shows it
  const geschlossen = abgeschlossenerInhalt(db, betriebId, nutzerId, tag);
  const wert = (
    geschlossen
      ? tageswerteDesInhalts(db, betriebId, geschlossen)
      : tageswerte(db, betriebId, nutzerId, [tag], abwesenheiten)
  ).find((tageswert) => tageswert.tag === tag);
  return {
    tag,
    jetzt,
    sollMinuten: wert?.sollMinuten ?? null,
    feiertag: wert?.feiertag ?? null,
    gutschriftMinuten: wert?.gutschriftMinuten ?? 0,
    pausenabzug,
    ...industrie,
    stand,
    stempelungen: amTag,
    umfeld,
    aenderungen,
  };
};
