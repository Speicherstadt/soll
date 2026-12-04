import { and, eq } from "drizzle-orm";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { projekte, projektzeiten, stundensaetze } from "../../db/schema.ts";
import { type Kontext, schreiben } from "../audit/index.ts";
import {
  archivWert,
  type Ergebnis,
  type Extern,
  eindeutig,
  externWerte,
  gesetzt,
  nein,
  ok,
} from "./ergebnis.ts";
import { kundeLesen } from "./kunden.ts";

export type Projekt = typeof projekte.$inferSelect;

type Budgetfelder = {
  name?: string | undefined;
  nummer?: string | undefined;
  /** Whole minutes and whole cents, null for no budget */
  budgetMinuten?: number | null | undefined;
  budgetCent?: number | null | undefined;
  warnungProzent?: number | undefined;
  /** a name of the palette, null for none */
  farbe?: string | null | undefined;
};

export type NeuesProjekt = Extern & Budgetfelder & { kundeId: string; name: string };
export type ProjektAenderung = Budgetfelder & { archiviert?: boolean | undefined };

export const projekteLesen = (db: Db, betriebId: string): Projekt[] =>
  db
    .select()
    .from(projekte)
    .where(eq(projekte.betriebId, betriebId))
    .orderBy(projekte.name, projekte.angelegtAm)
    .all();

export const projektLesen = (db: Db, betriebId: string, projektId: string): Projekt | undefined =>
  db
    .select()
    .from(projekte)
    .where(and(eq(projekte.betriebId, betriebId), eq(projekte.projektId, projektId)))
    .get();

/** A new order of a known customer that is not archived */
export const projektAnlegen = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  neu: NeuesProjekt,
): Ergebnis<Projekt> => {
  const kunde = kundeLesen(db, kontext.betriebId, neu.kundeId);
  if (!kunde) return nein("kunde_unbekannt");
  if (kunde.archiviertAm !== null) return nein("archiviert");
  return eindeutig(() =>
    schreiben(schreibDb, kontext, (s) =>
      s.einfuegen("projekte", {
        betriebId: kontext.betriebId,
        projektId: crypto.randomUUID(),
        kundeId: neu.kundeId,
        name: neu.name,
        nummer: neu.nummer ?? "",
        budgetMinuten: neu.budgetMinuten ?? null,
        budgetCent: neu.budgetCent ?? null,
        warnungProzent: neu.warnungProzent ?? 80,
        farbe: neu.farbe ?? null,
        ...externWerte(neu),
        angelegtAm: kontext.jetzt,
      }),
    ),
  );
};

/**
 * Changes name, number, budget, threshold, color or the archive; the customer of an order stays, and
 * an order of an archived customer is restored only after its customer
 */
export const projektAendern = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  projektId: string,
  aenderung: ProjektAenderung,
): Ergebnis<Projekt> => {
  const projekt = projektLesen(db, kontext.betriebId, projektId);
  if (!projekt) return nein("unbekannt");
  const { archiviert, ...felder } = aenderung;
  // restoring an order would give an archived customer an active order again
  const kunde = kundeLesen(db, kontext.betriebId, projekt.kundeId);
  if (archiviert === false && (kunde?.archiviertAm ?? null) !== null) return nein("archiviert");
  return ok(
    schreiben(schreibDb, kontext, (s) =>
      s.aendern(
        "projekte",
        { projektId },
        { ...gesetzt(felder), ...archivWert(archiviert, kontext.jetzt) },
      ),
    ),
  );
};

/** Whether a booking names the order (S-602): then it is archived, not removed */
const gebucht = (db: Db, betriebId: string, projektId: string): boolean =>
  db
    .select({ id: projektzeiten.buchungId })
    .from(projektzeiten)
    .where(and(eq(projektzeiten.betriebId, betriebId), eq(projektzeiten.projektId, projektId)))
    .get() !== undefined;

/** Removes an order no rate and no booking names; otherwise it is archived */
export const projektEntfernen = (
  db: Db,
  schreibDb: SchreibDb,
  kontext: Kontext,
  projektId: string,
): Ergebnis<null> => {
  if (!projektLesen(db, kontext.betriebId, projektId)) return nein("unbekannt");
  const satz = db
    .select({ id: stundensaetze.satzId })
    .from(stundensaetze)
    .where(
      and(eq(stundensaetze.betriebId, kontext.betriebId), eq(stundensaetze.projektId, projektId)),
    )
    .get();
  if (satz || gebucht(db, kontext.betriebId, projektId)) return nein("verwendet");
  schreiben(schreibDb, kontext, (s) => s.loeschen("projekte", { projektId }));
  return ok(null);
};
