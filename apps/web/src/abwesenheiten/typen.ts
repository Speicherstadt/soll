import type { Abwesenheitsart } from "@soll/arbeitszeit";
import type { abwesenheitRouten } from "../../../server/src/routes/abwesenheiten.ts";
import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/* The absences as the routes of /api/v1/arbeitszeit/abwesenheiten answer (routes/abwesenheit-sicht.ts) */

/** GET /api/v1/arbeitszeit/abwesenheiten */
export type Liste = Daten<typeof ressourcen.abwesenheiten>;

export type Urlaubsstand = NonNullable<Liste["urlaub"]>;

/** GET /api/v1/arbeitszeit/abwesenheiten/offen */
export type Offen = Daten<typeof ressourcen.abwesenheitenOffen>;

export type Erinnerung = Offen["erinnerungen"][number];

/** An absence as the server shows it to the caller: one's own, or a request waiting for a decision */
export type Abwesenheit = EigeneAbwesenheit | OffenerAntrag;

/** One's own absence; the deadline of a certificate for whoever may see health data */
export type EigeneAbwesenheit = Liste["abwesenheiten"][number];

/** A request waiting for a decision, with whose it is and the days of leave it takes */
export type OffenerAntrag = Offen["antraege"][number];

/** GET /api/v1/arbeitszeit/abwesenheiten/team: the calendar of a site */
export type Team = Daten<typeof ressourcen.abwesenheitenTeam>;

export type TeamEintrag = Team["abwesenheiten"][number];

/** A request's answer: the days of leave it takes and the own shifts in its span */
export type Beantragt = RoutenAntwort<typeof abwesenheitRouten, "/antrag", "$post">;

export type GeplanteSchicht = Beantragt["eigeneSchichten"][number];

export const ANTRAGSARTEN = [
  "urlaub",
  "sonderurlaub",
  "ueberstundenabbau",
] as const satisfies readonly Abwesenheitsart[];
