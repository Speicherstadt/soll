import type { Stueck } from "../arbeitstag/schichten.ts";
import type { Stempelung } from "../arbeitstag/stempelungen.ts";
import { gezaehlterTag } from "../heute/tagesstand.ts";
import type { Tag } from "../kalender/tag.ts";
import { aufMinute, type BuchungsSpanne } from "./buchung.ts";

/**
 * Shorter gaps come from switching and stamping by themselves and would only be noise (#197): a
 * fixed limit, no setting
 */
const LUECKE_AB_MINUTEN = 5;

const MINUTE = 60_000;

/** What of the spans is left once a booking is taken out: up to two pieces of each */
const ohne = (
  spannen: readonly { beginn: number; ende: number }[],
  buchung: BuchungsSpanne,
): { beginn: number; ende: number }[] =>
  spannen.flatMap(({ beginn, ende }) =>
    [
      { beginn, ende: Math.min(ende, buchung.beginn) },
      { beginn: Math.max(beginn, buchung.ende ?? Number.POSITIVE_INFINITY), ende },
    ].filter((rest) => rest.beginn < rest.ende),
  );

/**
 * The stamped working time of a working day that no booking covers, in time order (the idea is
 * `timew gaps` of Timewarrior). Working time is what the day counts: Ruhepausen are not in it, an
 * interruption under 15 minutes is (R-04), and a running shift counts up to the last full minute,
 * so a gap never ends in the future. `pausenabzugMinuten` are minutes the day deducts without
 * knowing when the break was: a day whose gaps add up to no more than those has none.
 */
export const projektzeitLuecken = (
  stempelungen: readonly Stempelung[],
  jetzt: number,
  tag: Tag,
  buchungen: readonly BuchungsSpanne[],
  pausenabzugMinuten = 0,
): Stueck[] => {
  const bloecke = (gezaehlterTag(stempelungen, jetzt, tag)?.schichten ?? [])
    .flatMap((schicht) => schicht.bloecke)
    .map(({ beginn, ende }) => ({ beginn, ende: Math.min(ende, aufMinute(jetzt)) }))
    .filter(({ beginn, ende }) => beginn < ende);
  const offen = buchungen
    .reduce(ohne, bloecke)
    .map((rest) => ({ ...rest, minuten: (rest.ende - rest.beginn) / MINUTE }))
    .filter((rest) => rest.minuten >= LUECKE_AB_MINUTEN);
  const fehlend = offen.reduce((summe, rest) => summe + rest.minuten, 0) - pausenabzugMinuten;
  return fehlend < LUECKE_AB_MINUTEN ? [] : offen;
};
