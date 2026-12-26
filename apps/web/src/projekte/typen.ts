import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/* The rows of the module Projektzeit as /api/v1/projektzeit returns them */

export type Kunde = Daten<typeof ressourcen.kunden>["kunden"][number];

/**
 * An order with what its bookings used, a line per budget set; its euros (`budgetCent`)
 * only for whoever keeps the orders
 */
export type Projekt = Daten<typeof ressourcen.projekte>["projekte"][number];

/** An order's budget in cents, null for none or for whoever does not see euros */
export const budgetCentVon = (projekt: Projekt): number | null => projekt.budgetCent ?? null;

export type Taetigkeit = Daten<typeof ressourcen.taetigkeiten>["taetigkeiten"][number];

export type Satz = Daten<typeof ressourcen.saetze>["saetze"][number];

export type Person = Daten<typeof ressourcen.satzPersonen>["personen"][number];
