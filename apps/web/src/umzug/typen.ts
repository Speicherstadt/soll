import type { Ziel } from "@soll/import";
import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { importRouten } from "../../../server/src/routes/importe.ts";

/* What the API of imports answers (apps/server, routes/importe.ts) */

export type Art =
  | "zeiten"
  | "abwesenheiten"
  | "kunden"
  | "projekte"
  | "taetigkeiten"
  | "buchungen"
  | "salden"
  | "schichten";
export const ARTEN: readonly Art[] = [
  "zeiten",
  "abwesenheiten",
  "kunden",
  "projekte",
  "taetigkeiten",
  "buchungen",
  "salden",
  "schichten",
];

/**
 * What a dry run and a takeover count: the records; bookings are those a tool kept and
 * those made from times
 */
export type PlanArt = Art;
export const PLAN_ARTEN: readonly PlanArt[] = ARTEN;

/** What the file holds and what Soll proposes for it (POST /importe/vorschau) */
export type Vorschau = RoutenAntwort<typeof importRouten, "/vorschau", "$post">;
/** The balances of a person on a cut-off date in the file */
export type Saldo = Vorschau["salden"]["liste"][number];
/** A list of the preview, with how many there are in all */
export type Liste<T> = { anzahl: number; liste: T[] };

/** What a dry run would take over (POST /importe/probelauf) */
export type Probelauf = RoutenAntwort<typeof importRouten, "/probelauf", "$post">;
/** What a takeover took, with the months it closed (POST /importe) */
export type Uebernahme = RoutenAntwort<typeof importRouten, "/", "$post">;
/** An import done before, in the list of imports */
export type ImportEintrag = RoutenAntwort<typeof importRouten, "/">["importe"][number];

/** The file as the API takes it: its name and its bytes in base64 */
export type Datei = { name: string; inhalt: string };

/**
 * What POST /importe/abruf takes: the access for this one fetch and the period; Clockodo's access,
 * a Kimai instance with its token, a Personio integration or the
 * access of a shift planner
 */
export type Abruf = {
  zugang:
    | { nutzer: string; schluessel: string }
    | { instanz: string; token: string; benutzer: string | null }
    | { clientId: string; clientSecret: string }
    // MOCO: the account's subdomain and an API key
    | { domain: string; schluessel: string }
    // the shift planners: Papershift's token, Planday's app, a Crewmeister account
    | { token: string }
    | { appId: string; token: string }
    | { email: string; passwort: string }
    // Clockify; Toggl Track shares { token }
    | { schluessel: string; region: string };
  von: string;
  bis: string;
};

export type { Ziel };
