import type { Auslastung, Gebucht } from "@soll/arbeitszeit";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** The answers of /api/v1/projektzeit/auslastung (S-604) */
export type TeamAntwort = Daten<typeof ressourcen.auslastung>;
export type PersonenAntwort = Daten<typeof ressourcen.auslastungPersonen>;
export type IchAntwort = Daten<typeof ressourcen.auslastungIch>;

export type { Auslastung, Gebucht };
