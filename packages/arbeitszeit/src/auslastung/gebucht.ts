import type { Monat } from "../kalender/monat.ts";
import {
  type Auslastung,
  type AuslastungBuchung,
  anteilProzent,
  auslastungJePerson,
} from "./auslastung.ts";

/** A person's booked time of a month where no working time is recorded to set it against (#146) */
export type Gebucht = Pick<Auslastung, "abrechenbarMinuten" | "internMinuten"> & {
  gebuchtMinuten: number;
  /** billable of booked in whole percent; null without a booking */
  abrechenbarProzent: number | null;
};

/**
 * The booked time of one person's month, counted as the utilisation counts it: by working day, a
 * running booking up to now while the month runs. Pass the bookings of that person only.
 */
export const gebuchtImMonat = (angaben: {
  monat: Monat;
  jetzt: number;
  buchungen: readonly AuslastungBuchung[];
}): Gebucht => {
  const [person] = auslastungJePerson({ ...angaben, anwesenheit: [] });
  const abrechenbarMinuten = person?.abrechenbarMinuten ?? 0;
  const internMinuten = person?.internMinuten ?? 0;
  const gebuchtMinuten = abrechenbarMinuten + internMinuten;
  return {
    gebuchtMinuten,
    abrechenbarMinuten,
    internMinuten,
    abrechenbarProzent: anteilProzent(abrechenbarMinuten, gebuchtMinuten),
  };
};
