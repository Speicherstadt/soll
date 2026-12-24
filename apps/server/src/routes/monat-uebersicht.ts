import { type Monat, monatVon, tagInBerlin } from "@soll/arbeitszeit";
import type { Context } from "hono";
import type { Db } from "../db/oeffnen.ts";
import {
  gesammeltAbschliessbar,
  hatAufzeichnungen,
  type MonatStatus,
  type MonatsPerson,
  monatStatus,
  personenDesMonats,
} from "../modules/arbeitszeit/index.ts";
import { inhaltSicht, siehtGesundheit } from "./abwesenheit-sicht.ts";
import type { Anfrage } from "./kontext.ts";

/** One person's line: only what the closing needs, no figure the month itself does not show */
const zeile = (c: Context<Anfrage>, { nutzerId, name }: MonatsPerson, stand: MonatStatus) => {
  // neither the count nor `gesammelt` tells a sickness to whoever may not see it (Art. 9 DSGVO)
  const inhalt = inhaltSicht(stand.inhalt, siehtGesundheit(c, nutzerId));
  // after the retention period a sickness into a later month may remain: the month shows none of it
  const befunde = stand.ausgesondert ? [] : inhalt.befunde;
  const anzahl = (schwere: "verstoss" | "hinweis") =>
    befunde.filter((befund) => befund.schwere === schwere).length;
  return {
    nutzerId,
    name,
    bestaetigung: stand.bestaetigung && {
      am: stand.bestaetigung.am,
      gueltig: stand.bestaetigung.gueltig,
    },
    abgeschlossenAm: stand.abschluss?.am ?? stand.ausgesondert?.abgeschlossenAm ?? null,
    offeneTage: stand.offeneTage,
    abschliessbarAb: stand.abschliessbarAb,
    verstoesse: anzahl("verstoss"),
    hinweise: anzahl("hinweis"),
    /** null: „nicht hinterlegt“, or removed after the retention period */
    saldoMinuten: stand.ausgesondert ? null : (inhalt.summen?.saldoMinuten ?? null),
    /** whether it may be closed together with others; every other month only on its own */
    gesammelt: gesammeltAbschliessbar({ ...stand, inhalt: inhalt as typeof stand.inhalt }),
  };
};

/** Lets requests that came in meanwhile go first: 50 months in one go would hold up every stamp */
const durchlassen = () => new Promise<void>((weiter) => setImmediate(weiter));

/** Where everyone's month stands (#213), by name and never ranked (§ 87 Abs. 1 Nr. 6 BetrVG) */
export const monatsuebersicht = async (
  db: Db,
  c: Context<Anfrage>,
  monat: Monat,
  jetzt: number,
) => {
  const personen: ReturnType<typeof zeile>[] = [];
  for (const person of personenDesMonats(db, c.get("betriebId"), monat)) {
    await durchlassen();
    const stand = monatStatus(db, c.get("betriebId"), person.nutzerId, monat, jetzt);
    if (!person.frueher || hatAufzeichnungen(stand)) personen.push(zeile(c, person, stand));
  }
  return { monat, vorbei: monat < monatVon(tagInBerlin(jetzt)), personen };
};
