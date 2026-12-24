import { plusTage, tageZwischen, wochenbeginn } from "@soll/arbeitszeit";
import { tageVonBis } from "../abwesenheiten/kalender.ts";
import type { Auswertung, AuswertungBuchung } from "./auswertungDaten.ts";

/** A longer span than a month has a bar per week, so the bars stay readable on a phone */
const TAGE_EINZELN = 31;

/** A bar: the days it stands for (one, or a week cut to the span) and its whole minutes */
export type Balken = {
  von: string;
  bis: string;
  abrechenbarMinuten: number;
  internMinuten: number;
};

export type Verlauf = { jeWoche: boolean; balken: Balken[] };

const summe = (buchungen: readonly AuswertungBuchung[], abrechenbar: boolean): number =>
  buchungen
    .filter((b) => b.taetigkeit.abrechenbar === abrechenbar)
    .reduce((minuten, b) => minuten + b.minuten, 0);

/** The booked minutes of the selection per day, or per week from Monday; none booked is 0 */
export const verlaufVon = (auswertung: Pick<Auswertung, "von" | "bis" | "buchungen">): Verlauf => {
  const { von, bis, buchungen } = auswertung;
  const jeWoche = tageZwischen(von, bis) + 1 > TAGE_EINZELN;
  const beginnVon = (tag: string) => (jeWoche ? wochenbeginn(tag) : tag);
  const nachBeginn = new Map<string, AuswertungBuchung[]>();
  for (const buchung of buchungen) {
    const beginn = beginnVon(buchung.tag);
    const bisher = nachBeginn.get(beginn);
    if (bisher) bisher.push(buchung);
    else nachBeginn.set(beginn, [buchung]);
  }
  const balken = [...new Set(tageVonBis(von, bis).map(beginnVon))].map((beginn) => {
    const ende = jeWoche ? plusTage(beginn, 6) : beginn;
    const eigene = nachBeginn.get(beginn) ?? [];
    return {
      von: beginn < von ? von : beginn,
      bis: ende > bis ? bis : ende,
      abrechenbarMinuten: summe(eigene, true),
      internMinuten: summe(eigene, false),
    };
  });
  return { jeWoche, balken };
};

/**
 * Whether the person may see the course of the selection (#196): their own bookings always, those of
 * others only while the business shows numbers per person (§ 87 Abs. 1 Nr. 6 BetrVG). In a business
 * of one all bookings are the owner's own.
 */
export const verlaufSichtbar = (
  buchungen: readonly AuswertungBuchung[],
  eigeneId: string | undefined,
  jePersonAn: boolean,
): boolean =>
  buchungen.length > 0 && (jePersonAn || buchungen.every((b) => b.person.nutzerId === eigeneId));
