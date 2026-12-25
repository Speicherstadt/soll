import { betragCent, buchungsMinuten, stundensatz } from "@soll/arbeitszeit";
import { and, eq, isNotNull } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { projektzeiten } from "../../db/schema.ts";
import { projekteLesen } from "./projekte.ts";
import { saetzeLesen } from "./saetze.ts";
import { taetigkeitenLesen } from "./taetigkeiten.ts";

export type Verbrauch = { minuten: number; cent: number };

/** What the rate of a booking depends on, read once for many bookings */
export type SatzGrundlage = {
  kundeVon: Map<string, string>;
  abrechenbar: Set<string>;
  saetze: Parameters<typeof stundensatz>[0];
};

export const satzGrundlage = (db: Db, betriebId: string): SatzGrundlage => ({
  kundeVon: new Map(projekteLesen(db, betriebId).map((p) => [p.projektId, p.kundeId])),
  abrechenbar: new Set(
    taetigkeitenLesen(db, betriebId)
      .filter((taetigkeit) => taetigkeit.abrechenbar)
      .map((taetigkeit) => taetigkeit.taetigkeitId),
  ),
  saetze: saetzeLesen(db, betriebId),
});

/**
 * The rate a booking counts with: a billed one the rate it was billed with, the others the rate in
 * force on their working day if they are on an order with a billable activity; null for none
 * (internal time, which has no customer to bill, not billable, or nicht hinterlegt: Soll guesses no
 * amount)
 */
export const satzDerBuchung = (
  grundlage: SatzGrundlage,
  zeile: typeof projektzeiten.$inferSelect,
): number | null => {
  if (zeile.abgerechnetAm !== null) return zeile.centProStunde;
  if (zeile.projektId === null || !grundlage.abrechenbar.has(zeile.taetigkeitId)) return null;
  const kundeId = grundlage.kundeVon.get(zeile.projektId) ?? null;
  const satz = stundensatz(grundlage.saetze, { ...zeile, kundeId });
  return satz.art === "satz" ? satz.centProStunde : null;
};

/**
 * What the bookings of each order used of its budget (S-601 `budgetStand`, S-602): every booked
 * minute (a running booking up to now), and the amount of billable minutes: a billed booking at the
 * rate it was billed with, the others at the rate in force on their working day; a minute without a
 * rate (nicht hinterlegt) adds no amount, Soll guesses none.
 */
export const verbrauchJeProjekt = (
  db: Db,
  betriebId: string,
  jetzt: number,
): Map<string, Verbrauch> => {
  const grundlage = satzGrundlage(db, betriebId);
  const zeilen = db
    .select()
    .from(projektzeiten)
    .where(and(eq(projektzeiten.betriebId, betriebId), isNotNull(projektzeiten.projektId)))
    .all();
  const verbrauch = new Map<string, Verbrauch>();
  for (const zeile of zeilen) {
    const projektId = zeile.projektId as string;
    const minuten = buchungsMinuten(zeile.beginn, zeile.ende, jetzt);
    const satz = satzDerBuchung(grundlage, zeile);
    const bisher = verbrauch.get(projektId) ?? { minuten: 0, cent: 0 };
    verbrauch.set(projektId, {
      minuten: bisher.minuten + minuten,
      cent: bisher.cent + (satz === null ? 0 : betragCent(minuten, satz)),
    });
  }
  return verbrauch;
};
