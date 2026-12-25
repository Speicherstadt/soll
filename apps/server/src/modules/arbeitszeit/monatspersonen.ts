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
import { abwesenheiten, stempelungen } from "../../db/schema.ts";
import { istDabei, mitgliederMitNamen, namenVon, stempelausnahmenIn } from "../mitglieder/index.ts";
import { abwesenheitenIn } from "./abwesenheiten/lesen.ts";
import { beschaeftigungVon } from "./grundlagen.ts";
import type { MonatStatus } from "./monatsabschluss.ts";

/** A person of the month; `frueher`: listed for its records alone, as they left or no longer stamp */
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
 * Who had an approved absence in a month, for a month someone who left spent on leave or sick. One
 * with an open end counts in the month it began, or it would name them in every month after.
 */
export const abwesendIn = (db: Db, betriebId: string, monat: Monat): string[] => {
  const zeitraum = { von: ersterTag(monat), bis: letzterTag(monat) };
  return abwesenheitenIn(db, betriebId, { ...zeitraum, status: ["genehmigt"] })
    .filter(({ von, bis }) => bis !== null || von >= zeitraum.von)
    .map(({ nutzerId }) => nutzerId);
};

/**
 * Whose times the business keeps: whoever has a stamp or an approved absence in it, also after they
 * left or no longer stamp (§ 16 Abs. 2 ArbZG); with `nutzerId` only whether that person does
 */
export const mitAufzeichnungen = (db: Db, betriebId: string, nutzerId?: string): string[] => {
  const gestempelt = db
    .selectDistinct({ nutzerId: stempelungen.nutzerId })
    .from(stempelungen)
    .where(
      and(
        eq(stempelungen.betriebId, betriebId),
        nutzerId === undefined ? undefined : eq(stempelungen.nutzerId, nutzerId),
      ),
    );
  const abwesend = db
    .selectDistinct({ nutzerId: abwesenheiten.nutzerId })
    .from(abwesenheiten)
    .where(
      and(
        eq(abwesenheiten.betriebId, betriebId),
        eq(abwesenheiten.status, "genehmigt"),
        nutzerId === undefined ? undefined : eq(abwesenheiten.nutzerId, nutzerId),
      ),
    );
  return [...new Set([...gestempelt.all(), ...abwesend.all()].map((zeile) => zeile.nutzerId))];
};

/**
 * Whose month is nobody's to close, as they do not stamp (#141): the owners excepted on every day of
 * it they were in the business, with nothing recorded in it. A stamp counts by its instant, also a
 * removed one, so a shift across the end of the month is in both; so does approved leave or sickness.
 * The list of the month, its page and payroll all ask here, or payroll waits for a month without a
 * button to close it.
 */
export const ohneStempelnIm = (db: Db, betriebId: string, monat: Monat): Set<string> => {
  const zeitraum = { von: ersterTag(monat), bis: letzterTag(monat) };
  const aufgezeichnet = new Set([
    ...gestempeltIn(db, betriebId, monat),
    ...abwesenheitenIn(db, betriebId, { ...zeitraum, status: ["genehmigt"] }).map(
      ({ nutzerId }) => nutzerId,
    ),
  ]);
  return new Set(
    stempelausnahmenIn(db, betriebId)
      .filter(({ nutzerId, ab, bis }) => {
        if (aufgezeichnet.has(nutzerId)) return false;
        const beschaeftigt = beschaeftigungVon(db, betriebId, nutzerId);
        const beginnt = ab <= ersterTag(monat) || ab <= (beschaeftigt?.eintritt ?? "");
        const austritt = beschaeftigt?.austritt ?? letzterTag(monat);
        return beginnt && (bis === null || bis >= letzterTag(monat) || bis >= austritt);
      })
      .map(({ nutzerId }) => nutzerId),
  );
};

/**
 * The people whose month the business closes (#213), by name: who stamps and was employed in it,
 * and whoever stamped in it, whose records are kept as well (§ 16 Abs. 2 ArbZG), or, no member any
 * more and without a last day (before #180), was absent in it. An owner who does not stamp (#141) is
 * there only with a stamp or an absence in it.
 */
export const personenDesMonats = (db: Db, betriebId: string, monat: Monat): MonatsPerson[] => {
  const mitglieder = mitgliederMitNamen(db, betriebId);
  const ohneStempeln = ohneStempelnIm(db, betriebId, monat);
  const angestellt = mitglieder
    .filter((mitglied) => darf(mitglied.rolle, "stempeln") && istDabei(mitglied, ersterTag(monat)))
    .map(({ nutzerId }) => nutzerId)
    .filter((nutzerId) => {
      if (ohneStempeln.has(nutzerId)) return false;
      const eintritt = beschaeftigungVon(db, betriebId, nutzerId)?.eintritt;
      return eintritt !== undefined && monatVon(eintritt) <= monat;
    });
  const vorherGegangen = new Set(
    mitglieder.filter((m) => !istDabei(m, ersterTag(monat))).map(({ nutzerId }) => nutzerId),
  );
  const abwesend = abwesendIn(db, betriebId, monat).filter((id) => !vorherGegangen.has(id));
  const ids = [...new Set([...angestellt, ...gestempeltIn(db, betriebId, monat), ...abwesend])];
  const namen = namenVon(db, ids);
  return ids
    .map((nutzerId) => ({
      nutzerId,
      name: namen.get(nutzerId) ?? "",
      frueher: !angestellt.includes(nutzerId),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "de") || a.nutzerId.localeCompare(b.nutzerId));
};

/** Whether a month records anything: a former employee's month without records is nobody's to close */
export const hatAufzeichnungen = (status: MonatStatus): boolean =>
  status.abschluss !== null ||
  status.ausgesondert !== null ||
  status.inhalt.tage.some((tag) => tag.stempel.length > 0 || tag.abwesenheiten !== undefined);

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
