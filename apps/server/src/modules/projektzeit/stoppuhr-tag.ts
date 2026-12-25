import {
  beginnInBerlin,
  buchungZuordnen,
  type ProjektzeitHinweis,
  plusTage,
  projektzeitHinweis,
  projektzeitLuecken,
  type Tag,
  tagInBerlin,
} from "@soll/arbeitszeit";
import type { Db } from "../../db/oeffnen.ts";
import { hatStempelungen, tagLesen } from "../arbeitszeit/index.ts";
import { stempelausnahmeAm } from "../mitglieder/index.ts";
import {
  alsBuchung,
  type Buchung,
  buchungAnsicht,
  buchungenAm,
  buchungenIn,
  laufendeVon,
  stempelUmfeld,
  type Wahl,
  zuletztVon,
} from "./buchungen-lesen.ts";
import { erfasstArbeitszeit } from "./personen.ts";

/** A span of stamped working time without a booking, in whole minutes */
export type Luecke = { beginn: number; ende: number; minuten: number };

/** The stopwatch's day of one person (GET /stoppuhr, S-602) */
export type StoppuhrTag = {
  nutzerId: string;
  tag: Tag;
  /** the server's clock when it answered, so the app counts the running booking on */
  jetzt: number;
  laufend: Buchung | null;
  buchungen: Buchung[];
  gebuchtMinuten: number;
  /** the stamped working time of the day; null while Soll does not record the person's */
  gestempeltMinuten: number | null;
  hinweis: ProjektzeitHinweis | null;
  /** stamped working time without a booking; null for another person's day and without recording */
  luecken: Luecke[] | null;
  zuletzt: Wahl[];
};

/** The working day of now: the day of a shift that runs, else today in Berlin */
const heutigerTag = (db: Db, betriebId: string, nutzerId: string, jetzt: number): Tag =>
  buchungZuordnen(stempelUmfeld(db, betriebId, nutzerId, tagInBerlin(jetzt)), jetzt, jetzt).tag;

/** Bookings count whatever day they are filed under: a later correction of a stamp does not move them */
const lueckenAm = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  tag: Tag,
  jetzt: number,
  pausenabzugMinuten: number,
): Luecke[] =>
  projektzeitLuecken(
    stempelUmfeld(db, betriebId, nutzerId, tag),
    jetzt,
    tag,
    buchungenIn(db, betriebId, nutzerId, beginnInBerlin(tag), beginnInBerlin(plusTage(tag, 2))),
    pausenabzugMinuten,
  );

/**
 * A working day of a person's project time: its bookings with their reference to the stamps, the
 * sums, and the hint when more project time is booked than working time stamped. Without a date the
 * day of the running booking, else the working day of now. Only the person themselves (`leserId`)
 * gets the gaps: an offer to book them, not a report on someone.
 */
export const stoppuhrTag = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  datum: Tag | undefined,
  jetzt: number,
  leserId: string,
): StoppuhrTag => {
  const laufend = laufendeVon(db, betriebId, nutzerId);
  const tag = datum ?? laufend?.tag ?? heutigerTag(db, betriebId, nutzerId, jetzt);
  const umfeld = stempelUmfeld(db, betriebId, nutzerId, tag);
  const buchungen = buchungenAm(db, betriebId, nutzerId, tag).map((zeile) =>
    alsBuchung(zeile, umfeld, jetzt),
  );
  const gebuchtMinuten = buchungen.reduce((summe, buchung) => summe + buchung.minuten, 0);
  const kennt = erfasstArbeitszeit(
    db,
    betriebId,
    nutzerId,
    hatStempelungen(db, betriebId, nutzerId),
  );
  const stand = kennt ? tagLesen(db, betriebId, nutzerId, tag, jetzt)?.stand : undefined;
  // an owner who does not stamp (#141) has no working time to hold a day against, unless they did
  const erfasst =
    kennt && ((stand?.istMinuten ?? 0) > 0 || !stempelausnahmeAm(db, betriebId, nutzerId, tag));
  const gestempeltMinuten = erfasst ? (stand?.istMinuten ?? 0) : null;
  return {
    nutzerId,
    tag,
    jetzt,
    laufend: laufend ? buchungAnsicht(db, laufend, jetzt) : null,
    buchungen,
    gebuchtMinuten,
    gestempeltMinuten,
    hinweis:
      gestempeltMinuten === null ? null : projektzeitHinweis({ gebuchtMinuten, gestempeltMinuten }),
    luecken:
      erfasst && leserId === nutzerId
        ? lueckenAm(db, betriebId, nutzerId, tag, jetzt, stand?.pausenabzugMinuten ?? 0)
        : null,
    zuletzt: zuletztVon(db, betriebId, nutzerId),
  };
};
