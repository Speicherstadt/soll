import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** A personal access token as the server lists it: never the token itself */
export type Zugang = Daten<typeof ressourcen.zugaenge>["zugaenge"][number];

/** The expiries the server offers, in days; null for none (modules/zugaenge) */
export const GUELTIGKEITEN = [30, 90, 365, null] as const;
export type Gueltigkeit = (typeof GUELTIGKEITEN)[number];
