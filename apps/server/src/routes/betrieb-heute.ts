import {
  aktuellerTag,
  beginnInBerlin,
  ersterTag,
  type Monat,
  monatVon,
  plusTage,
  type Tag,
  tagesstand,
  tagInBerlin,
} from "@soll/arbeitszeit";
import type { Context } from "hono";
import { darf } from "../auth/rollen.ts";
import type { Db } from "../db/oeffnen.ts";
import {
  abwesenheitenIn,
  hatAufzeichnungen,
  type MonatStatus,
  monatStatus,
  stempelungenIn,
} from "../modules/arbeitszeit/index.ts";
import { schichtquelle } from "../modules/dienstplan/index.ts";
import { mitgliederAm } from "../modules/mitglieder/index.ts";
import { inhaltSicht, siehtGesundheit } from "./abwesenheit-sicht.ts";
import type { Anfrage } from "./kontext.ts";

/** How far back findings are named */
const BEFUND_TAGE = 7;

type Person = { nutzerId: string; name: string };
type Lage = { jetzt: number; heute: Tag; abwesend: ReadonlySet<string> };

/**
 * Where one person stands now, and the day of a shift still running. Away says nothing about why, as
 * a sickness may be the reason (Art. 9 DSGVO).
 */
const standVon = (db: Db, betriebId: string, { nutzerId }: Person, lage: Lage) => {
  const { jetzt, heute } = lage;
  const stempel = stempelungenIn(
    db,
    betriebId,
    nutzerId,
    beginnInBerlin(plusTage(heute, -2)),
    jetzt + 1,
  );
  const tag = aktuellerTag(stempel, jetzt);
  const gezaehlt = tagesstand(stempel, jetzt, tag);
  const wert = gezaehlt.ok ? gezaehlt.wert : null;
  if (wert && wert.zustand !== "aus")
    return {
      stand: wert.zustand === "pause" ? ("pause" as const) : ("arbeitet" as const),
      zeit: wert.seit,
      laufend: wert.tag,
    };
  if (wert?.tag === heute && wert.ende !== null)
    return { stand: "gegangen" as const, zeit: wert.ende, laufend: null };
  if (lage.abwesend.has(nutzerId)) return { stand: "abwesend" as const, zeit: null, laufend: null };
  // only a published shift that has begun: a draft is not yet anyone's plan (S-503)
  const schicht = schichtquelle(db)(betriebId, nutzerId, heute, heute, false).find(
    ({ beginn }) => beginn <= jetzt,
  );
  return schicht
    ? { stand: "erwartet" as const, zeit: schicht.beginn, laufend: null }
    : { stand: "nicht_da" as const, zeit: null, laufend: null };
};

/** The days of the last week before today that a finding of these months names, each once */
const befundTage = (
  c: Context<Anfrage>,
  nutzerId: string,
  monate: readonly MonatStatus[],
  heute: Tag,
): Tag[] => {
  const ab = plusTage(heute, -BEFUND_TAGE);
  return [
    ...new Set(
      monate
        .filter((stand) => !stand.ausgesondert)
        .flatMap((stand) => inhaltSicht(stand.inhalt, siehtGesundheit(c, nutzerId)).befunde)
        .flatMap((befund) => befund.tage.filter((tag) => tag >= ab && tag < heute).slice(-1)),
    ),
  ].sort();
};

const unbestaetigtIst = (stand: MonatStatus) =>
  hatAufzeichnungen(stand) &&
  !stand.abschluss &&
  !stand.ausgesondert &&
  !stand.bestaetigung?.gueltig;

/** What one person adds: where they stand, their open days, findings and last month */
const personHeute = (
  db: Db,
  c: Context<Anfrage>,
  person: Person,
  lage: Lage & { vormonat: Monat },
) => {
  const betriebId = c.get("betriebId");
  const { laufend, ...stand } = standVon(db, betriebId, person, lage);
  const monate = [lage.vormonat, monatVon(lage.heute)].map((monat) =>
    monatStatus(db, betriebId, person.nutzerId, monat, lage.jetzt),
  );
  const offen = monate
    .flatMap((monat) => monat.offeneTage)
    .filter((tag) => tag < lage.heute && tag !== laufend);
  return {
    stand: { ...person, ...stand },
    offen: offen.map((tag) => ({ ...person, tag })),
    // an open day is named once, above the findings it brings with it
    befunde: befundTage(c, person.nutzerId, monate, lage.heute)
      .filter((tag) => !offen.includes(tag))
      .map((tag) => ({ ...person, tag })),
    unbestaetigt: monate[0] !== undefined && unbestaetigtIst(monate[0]),
  };
};

/** Lets requests that came in meanwhile go first: 50 people in one go would hold up every stamp */
const durchlassen = () => new Promise<void>((weiter) => setImmediate(weiter));

/**
 * Today in the business (#138), for owner and planner: where everyone who stamps stands, by name and
 * never ranked, and what there is to do. Nothing that /zeiten does not show them already (§ 87 Abs. 1
 * Nr. 6 BetrVG).
 */
export const betriebHeute = async (db: Db, c: Context<Anfrage>, jetzt: number) => {
  const betriebId = c.get("betriebId");
  const heute = tagInBerlin(jetzt);
  const lage = {
    jetzt,
    heute,
    vormonat: monatVon(plusTage(ersterTag(monatVon(heute)), -1)),
    abwesend: new Set(
      abwesenheitenIn(db, betriebId, { von: heute, bis: heute, status: ["genehmigt"] }).map(
        ({ nutzerId }) => nutzerId,
      ),
    ),
  };
  const personen = mitgliederAm(db, betriebId, heute)
    .filter(({ rolle }) => darf(rolle, "stempeln"))
    .map(({ nutzerId, name }) => ({ nutzerId, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "de") || a.nutzerId.localeCompare(b.nutzerId));
  const zeilen: ReturnType<typeof personHeute>[] = [];
  for (const person of personen) {
    await durchlassen();
    zeilen.push(personHeute(db, c, person, lage));
  }
  const neueste = (a: { tag: Tag }, b: { tag: Tag }) => b.tag.localeCompare(a.tag);
  return {
    personen: zeilen.map((zeile) => zeile.stand),
    offen: zeilen.flatMap((zeile) => zeile.offen).sort(neueste),
    befunde: zeilen.flatMap((zeile) => zeile.befunde).sort(neueste),
    antraege: abwesenheitenIn(db, betriebId, {
      von: "0000-01-01",
      bis: "9999-12-31",
      status: ["beantragt"],
    }).length,
    unbestaetigt: {
      monat: lage.vormonat,
      anzahl: zeilen.filter((zeile) => zeile.unbestaetigt).length,
    },
  };
};
