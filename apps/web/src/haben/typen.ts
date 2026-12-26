import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/* The link to Haben as /api/v1/projektzeit/haben answers */

export type HabenZugang = NonNullable<Daten<typeof ressourcen.habenZugang>["zugang"]>;

export type HabenKontakt = Daten<typeof ressourcen.habenKontakte>["kontakte"][number];

export type UebergabeListe = Daten<typeof ressourcen.habenBuchungen>;

export type UebergabeZeile = UebergabeListe["buchungen"][number];

export type Stand = UebergabeZeile["stand"];

export type UebergabeWahl = { projektId: string; von: string; bis: string };
