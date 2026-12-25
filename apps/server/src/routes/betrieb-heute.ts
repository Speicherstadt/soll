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
  personenDesMonats,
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
  // left today, also at the end of a night shift that counts for yesterday
  const ende = [heute, plusTage(heute, -1)]
    .map((t) => tagesstand(stempel, jetzt, t))
    .map((stand) => (stand.ok ? stand.wert.ende : null))
    .find((ende) => ende !== null && tagInBerlin(ende) === heute);
  if (ende != null) return { stand: "gegangen" as const, zeit: ende, laufend: null };
  if (lage.abwesend.has(nutzerId)) return { stand: "abwesend" as const, zeit: null, laufend: null };
  // only a published shift that has begun: a draft is not yet anyone's plan (S-503)
  const schicht = schichtquelle(db)(betriebId, nutzerId, plusTage(heute, -1), heute, false).find(
    ({ tag, beginn, ende }) => beginn <= jetzt && (tag === heute || jetzt < ende),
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

/** What one person leaves to do: their open days, findings and last month */
const zuTun = (
  db: Db,
  c: Context<Anfrage>,
  person: Person,
  lage: Lage & { vormonat: Monat; laufend: Tag | null },
) => {
  const monate = [lage.vormonat, monatVon(lage.heute)].map((monat) =>
    monatStatus(db, c.get("betriebId"), person.nutzerId, monat, lage.jetzt),
  );
  const offen = monate
    .flatMap((monat) => monat.offeneTage)
    .filter((tag) => tag < lage.heute && tag !== lage.laufend);
  return {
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
  // who stands somewhere today
  const da = mitgliederAm(db, betriebId, heute)
    .filter(({ rolle }) => darf(rolle, "stempeln"))
    .map(({ nutzerId, name }) => ({ nutzerId, name }));
  // whoever left still has stamps to complete and a month to close, as in /monat/uebersicht
  const offene = new Map(
    [lage.vormonat, monatVon(heute)]
      .flatMap((monat) => personenDesMonats(db, betriebId, monat))
      .map(({ nutzerId, name }) => [nutzerId, { nutzerId, name }]),
  );
  const heuteDa = new Set(da.map(({ nutzerId }) => nutzerId));
  const alle = [...new Map([...offene, ...da.map((p) => [p.nutzerId, p] as const)]).values()].sort(
    (a, b) => a.name.localeCompare(b.name, "de") || a.nutzerId.localeCompare(b.nutzerId),
  );
  const staende: (Person & ReturnType<typeof standVon>)[] = [];
  const zeilen: ReturnType<typeof zuTun>[] = [];
  // shortcut: two month statuses per person on every load, seconds with months of data for 50
  // people; cache or compute only what is shown once a business feels it
  for (const person of alle) {
    await durchlassen();
    const stand = heuteDa.has(person.nutzerId) ? standVon(db, betriebId, person, lage) : null;
    if (stand) staende.push({ ...person, ...stand });
    zeilen.push(zuTun(db, c, person, { ...lage, laufend: stand?.laufend ?? null }));
  }
  const neueste = (a: { tag: Tag }, b: { tag: Tag }) => b.tag.localeCompare(a.tag);
  return {
    personen: staende.map(({ laufend: _, ...stand }) => stand),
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
