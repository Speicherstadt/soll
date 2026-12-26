import type { Monat, Tag } from "@soll/arbeitszeit";
import { type DatevExportErgebnis, type DatevZiel, datevExport } from "@soll/export";
import type { Db } from "../../db/oeffnen.ts";
import { type Lohndaten, lohndaten } from "../arbeitszeit/index.ts";
import { einstellungenLesen } from "./einstellungen.ts";

/** The DATEV payroll export of a business: its mapping and the file of a closed month */
export {
  einstellungenLesen,
  einstellungenSetzen,
  type NeueEinstellungen,
  type SetzenErgebnis,
} from "./einstellungen.ts";

/**
 * The file of a month for LODAS or Lohn und Gehalt from the months the business closed, or what is
 * "nicht hinterlegt"; with whom something is not in the file of. It only reads: the closed months and
 * the mapping stay as they are.
 */
export const datevDatei = (
  db: Db,
  betriebId: string,
  monat: Monat,
  ziel: DatevZiel,
  heute: Tag,
): { ergebnis: DatevExportErgebnis } & Pick<
  Lohndaten,
  "ohneModell" | "ohneAuszahlung" | "ohneAbwesenheit" | "krankKorrigiert"
> => {
  const { monate, offen, ...hinweise } = lohndaten(db, betriebId, monat, heute);
  const einstellungen = einstellungenLesen(db, betriebId);
  return { ergebnis: datevExport({ ziel, monat, einstellungen, monate, offen }), ...hinweise };
};
