import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/* The answers of the routes of times, as the server declares them (docs/entwicklung.md, "Daten laden") */

/** A working day of one person (GET /api/v1/arbeitszeit/tag) */
export type TagAnsicht = Daten<typeof ressourcen.tag>;

/**
 * A stamp in force; `wartend` marks one still in this device's queue, not on the server yet
 */
export type Stempel = TagAnsicht["stempelungen"][number] & { wartend?: true };

/** Numbers missing from a device of the person */
export type Luecke = TagAnsicht["luecken"][number];

/** A change by hand: who, when, what before and after, and why */
export type Aenderung = TagAnsicht["aenderungen"][number];

export type Person = Daten<typeof ressourcen.personen>["personen"][number];
