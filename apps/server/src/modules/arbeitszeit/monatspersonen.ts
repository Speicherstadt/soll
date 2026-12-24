import {
  beginnInBerlin,
  ersterTag,
  letzterTag,
  type Monat,
  monatVon,
  plusTage,
} from "@soll/arbeitszeit";
import { and, eq, gte, lt } from "drizzle-orm";
import { darf } from "../../auth/rollen.ts";
import type { Db } from "../../db/oeffnen.ts";
import { stempelungen } from "../../db/schema.ts";
import { mitgliederMitNamen, namenVon } from "../mitglieder/index.ts";
import { beschaeftigungVon } from "./grundlagen.ts";
import type { MonatStatus } from "./monatsabschluss.ts";

/** A person of the month; `frueher`: listed for the stamps alone, as they left or no longer stamp */
export type MonatsPerson = { nutzerId: string; name: string; frueher: boolean };

/** Who has stamps with an instant in a month, also corrected ones and the end of a night shift */
const gestempeltIn = (db: Db, betriebId: string, monat: Monat): string[] =>
  db
    .selectDistinct({ nutzerId: stempelungen.nutzerId })
    .from(stempelungen)
    .where(
      and(
        eq(stempelungen.betriebId, betriebId),
        gte(stempelungen.zeitpunkt, beginnInBerlin(ersterTag(monat))),
        lt(stempelungen.zeitpunkt, beginnInBerlin(plusTage(letzterTag(monat), 1))),
      ),
    )
    .all()
    .map(({ nutzerId }) => nutzerId);

/**
 * The people whose month the business closes (#213), by name: who stamps and was employed by its
 * end, and whoever stamped in it, whose records are kept as well (§ 16 Abs. 2 ArbZG)
 */
export const personenDesMonats = (db: Db, betriebId: string, monat: Monat): MonatsPerson[] => {
  const angestellt = mitgliederMitNamen(db, betriebId)
    .filter(({ rolle }) => darf(rolle, "stempeln"))
    .map(({ nutzerId }) => nutzerId)
    .filter((nutzerId) => {
      const eintritt = beschaeftigungVon(db, betriebId, nutzerId)?.eintritt;
      return eintritt !== undefined && monatVon(eintritt) <= monat;
    });
  const ids = [...new Set([...angestellt, ...gestempeltIn(db, betriebId, monat)])];
  const namen = namenVon(db, ids);
  return ids
    .map((nutzerId) => ({
      nutzerId,
      name: namen.get(nutzerId) ?? "",
      frueher: !angestellt.includes(nutzerId),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "de") || a.nutzerId.localeCompare(b.nutzerId));
};

/** Whether a month records anything: a former employee's month without stamps is nobody's to close */
export const hatAufzeichnungen = (status: MonatStatus): boolean =>
  status.abschluss !== null ||
  status.ausgesondert !== null ||
  status.inhalt.tage.some((tag) => tag.stempel.length > 0);

/** Whether the owner should look at a month before closing it: a finding, or Soll not known */
export const auffaellig = ({ inhalt }: Pick<MonatStatus, "inhalt">): boolean =>
  inhalt.befunde.length > 0 || inhalt.summen === null;

/**
 * Whether an open month may be closed together with others (#213): the person confirmed it as it
 * stands and nothing about it needs a look; every other month is opened and closed on its own
 */
export const gesammeltAbschliessbar = (status: MonatStatus): boolean =>
  status.vorbei &&
  status.abschluss === null &&
  status.ausgesondert === null &&
  status.offeneTage.length === 0 &&
  status.abschliessbarAb === null &&
  status.bestaetigung?.gueltig === true &&
  !auffaellig(status);
