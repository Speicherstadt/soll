import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** A month of one person as GET /api/v1/arbeitszeit/monat returns it */
export type MonatAnsicht = Daten<typeof ressourcen.monat>;

/** The month's days with Soll and Ist, its findings and counter-entries (apps/server, monatsinhalt.ts) */
export type Monatsinhalt = MonatAnsicht["inhalt"];

/**
 * A day of a month: its stamps in force, the minutes of the model and its approved absences, sickness
 * only as „abwesend“ for whoever may not see it
 */
export type Aufzeichnung = Monatsinhalt["tage"][number];

export type Blattbefund = Monatsinhalt["befunde"][number];

/** A day's Soll, holiday and credit by R-33, computed by the server when shown (#183) */
export type Tageswert = MonatAnsicht["tageswerte"][number];

export type Gegeneintrag = Monatsinhalt["gegeneintraege"][number];

/** A start balance of the month: overtime in minutes or leave in half days, with its reason (S-708) */
export type Startsaldo = NonNullable<Monatsinhalt["startsalden"]>[number];

/** Closed, and its content removed after the retention period (S-901); it stays locked */
export type Ausgesondert = NonNullable<MonatAnsicht["ausgesondert"]>;
