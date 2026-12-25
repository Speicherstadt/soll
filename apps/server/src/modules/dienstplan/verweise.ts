import type { Tag } from "@soll/arbeitszeit";
import { darf } from "../../auth/rollen.ts";
import type { Db } from "../../db/oeffnen.ts";
import { istDabei, mitgliedschaftVon } from "../mitglieder/index.ts";
import { standorteLesen } from "../standorte/index.ts";
import { vorlageLesen } from "./vorlagen.ts";

/** Why a shift or template names something the business does not have */
export type Verweisfehler = "standort_unbekannt" | "person_unbekannt" | "vorlage_unbekannt";

export const standortVorhanden = (db: Db, betriebId: string, standortId: string): boolean =>
  standorteLesen(db, betriebId).some((standort) => standort.standortId === standortId);

/** Who can be planned on a day: a member of the business then, who works for it and stamps */
const planbar = (db: Db, betriebId: string, nutzerId: string, tag: Tag): boolean => {
  const mitglied = mitgliedschaftVon(db, betriebId, nutzerId);
  return mitglied !== undefined && istDabei(mitglied, tag) && darf(mitglied.rolle, "stempeln");
};

/**
 * The first reference of a shift or template that lies outside the caller's business, or null: a
 * site, a person or a template of another business is refused, never written (CLAUDE.md)
 */
export const verweisFehler = (
  db: Db,
  betriebId: string,
  verweise: {
    standortId?: string | null;
    /** the person of a shift, with the shift's day */
    schicht?: { nutzerId: string | null; tag: Tag };
    vorlageId?: string | null;
  },
): Verweisfehler | null => {
  if (verweise.standortId && !standortVorhanden(db, betriebId, verweise.standortId))
    return "standort_unbekannt";
  const { nutzerId, tag } = verweise.schicht ?? { nutzerId: null, tag: "" };
  if (nutzerId && !planbar(db, betriebId, nutzerId, tag)) return "person_unbekannt";
  if (verweise.vorlageId && !vorlageLesen(db, betriebId, verweise.vorlageId))
    return "vorlage_unbekannt";
  return null;
};
