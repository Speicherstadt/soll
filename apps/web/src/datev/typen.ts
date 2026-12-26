import { type Daten, PFAD as PFADE, type ressourcen } from "../abfragen/schluessel.ts";

/** The DATEV payroll export as the server gives it (apps/server/src/routes/datev.ts) */

export type DatevAnsicht = Daten<typeof ressourcen.datev>;

export type DatevPerson = DatevAnsicht["personen"][number];

/** What keeps the export from being written, as `datevExport` names it */
export type Fehlend = {
  art: string;
  nutzerId?: string;
  name?: string;
  posten?: string;
  tage?: string[];
};

export type Ziel = "lodas" | "lug";

export const PFAD = PFADE.datev;
