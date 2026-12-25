import { wochenbeginn } from "@soll/arbeitszeit";
import { tageVonBis } from "../abwesenheiten/kalender.ts";
import { type Auswertung, type AuswertungBuchung, nach } from "./auswertungDaten.ts";

/** A longer span than a month has a bar per week, so the bars stay readable on a phone */
const TAGE_EINZELN = 31;

/** A bar: the days it stands for (one, or a week cut to the span) and its whole minutes */
export type Balken = {
  von: string;
  bis: string;
  abrechenbarMinuten: number;
  internMinuten: number;
};

/** All minutes of a bar, billable and internal */
export const gesamtMinuten = (balken: Balken): number =>
  balken.abrechenbarMinuten + balken.internMinuten;

export type Verlauf = { jeWoche: boolean; balken: Balken[] };

/** Billable is what is on an order with a billable activity, internal all else (docs, "Auslastung") */
const summe = (buchungen: readonly AuswertungBuchung[], abrechenbar: boolean): number =>
  buchungen
    .filter((b) => (b.auftrag !== null && b.taetigkeit.abrechenbar) === abrechenbar)
    .reduce((minuten, b) => minuten + b.minuten, 0);

/** The booked minutes of the selection per day, or per week from Monday; none booked is 0 */
export const verlaufVon = (auswertung: Omit<Auswertung, "summe">): Verlauf => {
  const tage = tageVonBis(auswertung.von, auswertung.bis);
  const jeWoche = tage.length > TAGE_EINZELN;
  const beginnVon = (tag: string) => (jeWoche ? wochenbeginn(tag) : tag);
  const buchungen = new Map(nach(auswertung.buchungen, (b) => beginnVon(b.tag)));
  const balken = nach(tage, beginnVon).map(([beginn, eigeneTage]) => ({
    von: eigeneTage.at(0) ?? beginn,
    bis: eigeneTage.at(-1) ?? beginn,
    abrechenbarMinuten: summe(buchungen.get(beginn) ?? [], true),
    internMinuten: summe(buchungen.get(beginn) ?? [], false),
  }));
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
