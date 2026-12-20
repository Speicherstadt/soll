import { betragCent, buchungsMinuten, type Tag } from "@soll/arbeitszeit";
import { and, eq, gte, isNotNull, lte } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { projektzeiten, stundennachweisBuchungen } from "../../db/schema.ts";
import { namenVon } from "../mitglieder/index.ts";
import { kundenLesen } from "./kunden.ts";
import { taetigkeitsNamen } from "./nachweis-auswahl.ts";
import { projekteLesen } from "./projekte.ts";
import { satzDerBuchung, satzGrundlage } from "./verbrauch.ts";

export const STAENDE = ["offen", "im_nachweis", "abgerechnet"] as const;
export type Stand = (typeof STAENDE)[number];

/** Which bookings the evaluation holds: a span of working days, each further filter optional */
export type Filter = {
  von: Tag;
  bis: Tag;
  kundeId?: string | undefined;
  projektId?: string | undefined;
  taetigkeitId?: string | undefined;
  nutzerId?: string | undefined;
  stand?: Stand | undefined;
};

type Bezug = { name: string; nummer: string };

/** A booking of the evaluation; `centProStunde` and `cent` only for whoever keeps the orders */
export type AuswertungZeile = {
  buchungId: string;
  tag: string;
  beginn: number;
  ende: number;
  minuten: number;
  notiz: string;
  person: { nutzerId: string; name: string };
  kunde: ({ kundeId: string } & Bezug) | null;
  auftrag: ({ projektId: string } & Bezug) | null;
  taetigkeit: { taetigkeitId: string; name: string; abrechenbar: boolean };
  stand: Stand;
  centProStunde?: number | null;
  cent?: number | null;
};

export type Auswertung = {
  von: string;
  bis: string;
  buchungen: AuswertungZeile[];
  summe: { minuten: number; cent?: number; offenCent?: number };
};

type Zeile = typeof projektzeiten.$inferSelect;

/** The finished bookings of the span with the plain filters, in time order */
const beendete = (db: Db, betriebId: string, filter: Filter): Zeile[] =>
  db
    .select()
    .from(projektzeiten)
    .where(
      and(
        eq(projektzeiten.betriebId, betriebId),
        gte(projektzeiten.tag, filter.von),
        lte(projektzeiten.tag, filter.bis),
        isNotNull(projektzeiten.ende),
        filter.projektId === undefined ? undefined : eq(projektzeiten.projektId, filter.projektId),
        filter.taetigkeitId === undefined
          ? undefined
          : eq(projektzeiten.taetigkeitId, filter.taetigkeitId),
        filter.nutzerId === undefined ? undefined : eq(projektzeiten.nutzerId, filter.nutzerId),
      ),
    )
    .orderBy(projektzeiten.tag, projektzeiten.beginn, projektzeiten.nutzerId)
    .all();

/** The bookings that stand in a signed Stundennachweis */
const imNachweis = (db: Db, betriebId: string): Set<string> =>
  new Set(
    db
      .select({ buchungId: stundennachweisBuchungen.buchungId })
      .from(stundennachweisBuchungen)
      .where(eq(stundennachweisBuchungen.betriebId, betriebId))
      .all()
      .map((zeile) => zeile.buchungId),
  );

/** What the rows refer to, read once: names of customers, orders, activities and people */
const bezuege = (db: Db, betriebId: string, zeilen: readonly Zeile[]) => ({
  kunden: new Map(kundenLesen(db, betriebId).map((k) => [k.kundeId, k])),
  projekte: new Map(projekteLesen(db, betriebId).map((p) => [p.projektId, p])),
  grundlage: satzGrundlage(db, betriebId),
  taetigkeiten: taetigkeitsNamen(db, betriebId),
  personen: namenVon(
    db,
    zeilen.map((z) => z.nutzerId),
  ),
  nachweis: imNachweis(db, betriebId),
});

const standVon = (zeile: Zeile, nachweis: Set<string>): Stand =>
  zeile.abgerechnetAm !== null
    ? "abgerechnet"
    : nachweis.has(zeile.buchungId)
      ? "im_nachweis"
      : "offen";

const alsZeile = (zeile: Zeile, b: ReturnType<typeof bezuege>): AuswertungZeile => {
  const ende = zeile.ende ?? zeile.beginn;
  const projekt = zeile.projektId === null ? undefined : b.projekte.get(zeile.projektId);
  const kunde = projekt ? b.kunden.get(projekt.kundeId) : undefined;
  return {
    buchungId: zeile.buchungId,
    tag: zeile.tag,
    beginn: zeile.beginn,
    ende,
    minuten: buchungsMinuten(zeile.beginn, ende),
    notiz: zeile.notiz,
    person: { nutzerId: zeile.nutzerId, name: b.personen.get(zeile.nutzerId) ?? "" },
    kunde: kunde ? { kundeId: kunde.kundeId, name: kunde.name, nummer: kunde.nummer } : null,
    auftrag: projekt
      ? { projektId: projekt.projektId, name: projekt.name, nummer: projekt.nummer }
      : null,
    taetigkeit: {
      taetigkeitId: zeile.taetigkeitId,
      name: b.taetigkeiten.get(zeile.taetigkeitId) ?? "",
      abrechenbar: b.grundlage.abrechenbar.has(zeile.taetigkeitId),
    },
    stand: standVon(zeile, b.nachweis),
  };
};

/**
 * The evaluation of project time (#140): the finished bookings whose working day lies in the span
 * (a running one counts once it is stopped, like the Stundennachweis), filtered, in time order.
 * With `mitGeld` each carries its rate and amount (`satzDerBuchung`, like the budget) and the sum
 * names the amount still open: everything not billed yet, also what stands in a report.
 */
export const auswertungLesen = (
  db: Db,
  betriebId: string,
  filter: Filter,
  mitGeld: boolean,
): Auswertung => {
  const roh = beendete(db, betriebId, filter);
  const b = bezuege(db, betriebId, roh);
  const buchungen = roh
    .map((zeile) => ({ zeile, auswertung: alsZeile(zeile, b) }))
    .filter(
      ({ auswertung }) =>
        (filter.kundeId === undefined || auswertung.kunde?.kundeId === filter.kundeId) &&
        (filter.stand === undefined || auswertung.stand === filter.stand),
    );
  const minuten = buchungen.reduce((summe, { auswertung }) => summe + auswertung.minuten, 0);
  const kopf = { von: filter.von, bis: filter.bis };
  if (!mitGeld)
    return {
      ...kopf,
      buchungen: buchungen.map(({ auswertung }) => auswertung),
      summe: { minuten },
    };
  const mitBetrag = buchungen.map(({ zeile, auswertung }) => {
    const satz = satzDerBuchung(b.grundlage, zeile);
    const cent = satz === null ? null : betragCent(auswertung.minuten, satz);
    return { ...auswertung, centProStunde: satz, cent };
  });
  const cent = (zeilen: typeof mitBetrag) => zeilen.reduce((summe, z) => summe + (z.cent ?? 0), 0);
  return {
    ...kopf,
    buchungen: mitBetrag,
    summe: {
      minuten,
      cent: cent(mitBetrag),
      offenCent: cent(mitBetrag.filter((z) => z.stand !== "abgerechnet")),
    },
  };
};
