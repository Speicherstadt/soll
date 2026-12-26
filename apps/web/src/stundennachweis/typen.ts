import type { Striche } from "@soll/arbeitszeit";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** What a Stundennachweis is about, as /api/v1/projektzeit/stundennachweise takes it */
export type NachweisWahl = { projektId: string; von: string; bis: string; nutzerId?: string };

/** The bookings a report would sign, with the `stand` to sign them by */
export type Vorschau = Daten<typeof ressourcen.nachweisVorschau>;

/** A signed report in the list */
export type NachweisKopf = Daten<typeof ressourcen.nachweise>["nachweise"][number];

/** What the customer gives when signing */
export type Unterzeichnet = { bemerkung: string; unterzeichner: string; unterschrift: Striche };
