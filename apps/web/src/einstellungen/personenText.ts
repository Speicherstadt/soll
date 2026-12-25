import type { CsvRolle } from "@soll/import";
import { ROLLEN_NAMEN } from "../einrichtung/namen.ts";
import { m } from "../paraglide/messages.js";

/** Better Auth joins several roles by commas (its parseRoles) */
export const rollenText = (rolle: string) =>
  rolle
    .split(",")
    .map((r) => ROLLEN_NAMEN[r.trim() as CsvRolle]?.() ?? r)
    .join(", ");

const FEHLER: Record<string, (name: { name: string }) => string> = {
  netz: () => m.fehler_netz(),
  nicht_ueber_betrieb: (name) => m.passwort_nicht_ueber_betrieb(name),
  letzter_inhaber: () => m.person_fehler_letzter_inhaber(),
  keine_berechtigung: () => m.person_fehler_recht(),
  nur_inhaber: () => m.person_fehler_nur_inhaber(),
  angenommen: (name) => m.einladung_schon_angenommen(name),
};

/** Why the server refused a change to a person or their invitation */
export const fehlerText = (fehler: string, name: string): string =>
  (FEHLER[fehler] ?? (() => m.fehler_speichern()))({ name });
