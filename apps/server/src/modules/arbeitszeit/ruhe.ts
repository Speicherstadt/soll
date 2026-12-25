import {
  type ArbzgOptionen,
  arbeitstage,
  beginnInBerlin,
  letzterTag,
  type Monat,
  monatVon,
  plusTage,
  type RuhezeitBefund,
  ruhezeit,
  type Tag,
} from "@soll/arbeitszeit";
import type { Db } from "../../db/oeffnen.ts";
import { lesefenster } from "./monatsinhalt.ts";
import { stempelungenIn } from "./stempelungen.ts";

/** The longest a rest shortened under § 5 Abs. 2 ArbZG may wait for its balance (four weeks) */
const RUHE_AUSGLEICH_TAGE = 28;

/** Whether the industry may shorten a rest at all, so that its balance has to be looked for */
export const ruheVerkuerzbar = ({ branche }: Pick<ArbzgOptionen, "branche">): boolean =>
  branche !== undefined && branche !== "andere";

/**
 * R-05 over a month and, where the industry may shorten a rest, over the weeks after it in which the
 * balance must lie: cut off at the month, the time after the last stamp read would count as that
 * balance, and a rest never balanced would show no Verstoß
 */
export const ruheBefunde = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  monat: Monat,
  optionen: Pick<ArbzgOptionen, "jetzt" | "branche">,
): RuhezeitBefund[] => {
  const fenster = lesefenster(monat);
  const bis = ruheVerkuerzbar(optionen)
    ? beginnInBerlin(plusTage(letzterTag(monat), RUHE_AUSGLEICH_TAGE + 2))
    : fenster.bis;
  const tage = arbeitstage(
    stempelungenIn(db, betriebId, nutzerId, fenster.von, bis),
    optionen.jetzt,
  );
  return tage.ok ? ruhezeit(tage.wert, optionen).befunde : [];
};

/** The same findings for one day, as its month shows them */
export const ruheBefundeAm = (
  db: Db,
  betriebId: string,
  nutzerId: string,
  tag: Tag,
  optionen: Pick<ArbzgOptionen, "jetzt" | "branche">,
): RuhezeitBefund[] =>
  ruheBefunde(db, betriebId, nutzerId, monatVon(tag), optionen).filter((befund) =>
    befund.tage.includes(tag),
  );
