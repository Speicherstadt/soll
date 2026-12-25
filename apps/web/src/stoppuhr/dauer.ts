import { eingabeInBerlin, minuteInBerlin, plusTage, tagInBerlin } from "@soll/arbeitszeit";
import { minuteAus } from "../zeiten/aktionen.ts";

const zwei = (zahl: number) => String(zahl).padStart(2, "0");

/** An instant as the clock a time field shows in Berlin (HH:MM) */
export const uhrzeitFeld = (ms: number) => {
  const minute = minuteInBerlin(ms);
  return `${zwei(Math.floor(minute / 60))}:${zwei(minute % 60)}`;
};

/** The longest booking by hand: 24 hours (`422 spanne`) */
const HOECHSTENS = 24 * 60;

/** The minutes a duration names before its bounds: hours and minutes, or hours with a fraction */
const minutenAus = (wert: string): number | null => {
  const uhr = /^(\d{1,2}):([0-5]\d)$/.exec(wert);
  if (uhr) return Number(uhr[1]) * 60 + Number(uhr[2]);
  const bruch = /^(\d{0,2})(?:[.,](\d{1,4}))?$/.exec(wert);
  if (!bruch || wert === "") return null;
  const ziffern = bruch[2] ?? "";
  const teiler = 10 ** ziffern.length;
  // the fraction to the nearest minute, half up, in whole numbers
  return (
    Number(bruch[1] || 0) * 60 + Math.floor((Number(ziffern || 0) * 120 + teiler) / (2 * teiler))
  );
};

/**
 * The whole minutes a typed duration names: hours (`2`), hours and minutes (`2:30`) or hours with a
 * fraction (`2,5` or `2.5` in any language); null for anything else, for nothing and for more than
 * 24 hours
 */
export const dauerAus = (text: string): number | null => {
  const minuten = minutenAus(text.trim());
  return minuten !== null && minuten > 0 && minuten <= HOECHSTENS ? minuten : null;
};

/**
 * The booking a begin and a duration name: the end counts the real minutes from the begin (a night
 * the clock changes too), with its clock for the end field and whether it lies on the next day;
 * null for a date, begin or duration it cannot read
 */
export const endeNachDauer = (datum: string, beginnFeld: string, dauerFeld: string) => {
  const von = minuteAus(beginnFeld);
  const minuten = dauerAus(dauerFeld);
  if (von === null || minuten === null) return null;
  const beginn = eingabeInBerlin(datum, von);
  if (beginn === null) return null;
  const ende = beginn + minuten * 60_000;
  return { beginn, ende, feld: uhrzeitFeld(ende), naechsterTag: tagInBerlin(ende) !== datum };
};

/**
 * What the fields of a booking begin with (times as HH:MM or empty). `genau` are the instants behind
 * them, where the clock alone cannot name them: of the hour that comes twice in October a time typed
 * is always the first.
 */
export type ZeitStart = {
  tag: string;
  beginn: string;
  ende: string;
  genau?: { beginn: number; ende: number };
};

/** The fields for a gap or a finished booking: on the date it begins, past midnight too */
export const spanneStart = ({ beginn, ende }: { beginn: number; ende: number }): ZeitStart => ({
  tag: tagInBerlin(beginn),
  beginn: uhrzeitFeld(beginn),
  ende: uhrzeitFeld(ende),
  genau: { beginn, ende },
});

/** The exact instants of a start whose fields are left as they began, else nothing */
const unveraendert = (start: ZeitStart, tag: string, beginn: string, ende: string) =>
  tag === start.tag && beginn === start.beginn && ende === start.ende ? start.genau : undefined;

/** Whether the end typed lies on the day after `tag`: not after the begin, unless `genau` says it */
export const endetAmNaechstenTag = (
  start: ZeitStart,
  tag: string,
  beginn: string,
  ende: string,
): boolean => {
  const genau = unveraendert(start, tag, beginn, ende);
  if (genau) return tagInBerlin(genau.ende) !== tag;
  const von = minuteAus(beginn);
  const bis = minuteAus(ende);
  return von !== null && bis !== null && bis <= von;
};

/**
 * The instants a form names on a Berlin clock: an end before the begin lies on the next day (a
 * night shift); null for a time the day does not have. Fields left as they began name `genau`.
 */
export const spanneAus = (daten: FormData, laeuft: boolean, start: ZeitStart) => {
  const [datum, beginnFeld, endeFeld] = ["datum", "beginn", "ende"].map((name) =>
    String(daten.get(name) ?? ""),
  ) as [string, string, string];
  const genau = unveraendert(start, datum, beginnFeld, endeFeld);
  if (genau) return genau;
  const von = minuteAus(beginnFeld);
  if (von === null) return null;
  const beginn = eingabeInBerlin(datum, von);
  if (beginn === null) return null;
  if (laeuft) return { beginn };
  const bis = minuteAus(endeFeld);
  if (bis === null) return null;
  const ende = eingabeInBerlin(bis <= von ? plusTage(datum, 1) : datum, bis);
  return ende === null ? null : { beginn, ende };
};

/** The begin to propose for a booking added on a day: where the day's last finished one ended */
export const beginnVorschlag = (tag: string, buchungen: { ende: number | null }[]) => {
  const enden = buchungen.flatMap((b) =>
    b.ende !== null && tagInBerlin(b.ende) === tag ? [b.ende] : [],
  );
  return enden.length > 0 ? uhrzeitFeld(Math.max(...enden)) : "";
};
