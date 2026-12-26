import { budgetStand, farbwert, PROJEKT_FARBEN } from "@soll/arbeitszeit";
import { Hono } from "hono";
import { z } from "zod";
import { darf } from "../auth/rollen.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import {
  type Projekt,
  projektAendern,
  projektAnlegen,
  projektEntfernen,
  projekteLesen,
  type Verbrauch,
  verbrauchJeProjekt,
} from "../modules/projektzeit/index.ts";
import { type Anfrage, recht } from "./kontext.ts";
import {
  antwort,
  archiviert,
  beideOderKeins,
  extern,
  koerper,
  kontextVon,
  name,
  nichtLeer,
  nummer,
  ungueltig,
} from "./projektzeit-gemeinsam.ts";

/**
 * Whole minutes and whole cents above zero, or null for no budget (CLAUDE.md, "Never"); a color of
 * the palette or null for none (#156)
 */
const budget = {
  budgetMinuten: z.number().int().min(1).max(10_000_000).nullable(),
  budgetCent: z.number().int().min(1).max(100_000_000_000).nullable(),
  warnungProzent: z.number().int().min(1).max(100),
  farbe: z.enum(PROJEKT_FARBEN).nullable(),
};

export const neuSchema = z
  .object({ kundeId: z.string().min(1), name, nummer, ...budget })
  .partial({
    nummer: true,
    budgetMinuten: true,
    budgetCent: true,
    warnungProzent: true,
    farbe: true,
  })
  .extend(extern)
  .strict()
  .refine(beideOderKeins);

export const aenderungSchema = z
  .object({ name, nummer, ...budget, archiviert })
  .partial()
  .strict()
  .refine(nichtLeer);

/**
 * An order with what its bookings used of its budget, a line per budget that is set, and the
 * value of its color (#156)
 */
const mitBudget = (projekt: Projekt, verbrauch: Verbrauch | undefined) => ({
  ...projekt,
  farbwert: farbwert(projekt.farbe),
  budget: budgetStand(projekt, verbrauch ?? { minuten: 0, cent: 0 }),
});

/** Money is for whoever keeps the orders; the others see the order and its budget in minutes */
const ohneGeld = ({ budgetCent: _cent, budget, ...projekt }: ReturnType<typeof mitBudget>) => ({
  ...projekt,
  budget: budget.filter((zeile) => zeile.art === "minuten"),
});

/**
 * An order in the list: its budget in euros only for whoever keeps the orders. Named, so the type
 * of the answer keeps `budgetCent` (a union of both lists would drop it for the web)
 */
type Gelistet = ReturnType<typeof ohneGeld> & { budgetCent?: number | null };

/** The orders of the caller's business, below /api/v1/projektzeit */
export const projektRouten = (db: Db, schreibDb: SchreibDb, jetzt: () => number) =>
  new Hono<Anfrage>()
    .get("/", recht("projekte:lesen"), (c) => {
      const verbrauch = verbrauchJeProjekt(db, c.get("betriebId"), jetzt());
      const projekte = projekteLesen(db, c.get("betriebId")).map((projekt) =>
        mitBudget(projekt, verbrauch.get(projekt.projektId)),
      );
      const geld = darf(c.get("rolle"), "projekte:verwalten");
      const liste: Gelistet[] = geld ? projekte : projekte.map(ohneGeld);
      return c.json({ projekte: liste });
    })
    .post("/", recht("projekte:verwalten"), async (c) => {
      const eingabe = neuSchema.safeParse(await koerper(c));
      if (!eingabe.success) return ungueltig(c);
      return antwort(c, projektAnlegen(db, schreibDb, kontextVon(c, jetzt), eingabe.data), 201);
    })
    .patch("/:projektId", recht("projekte:verwalten"), async (c) => {
      const eingabe = aenderungSchema.safeParse(await koerper(c));
      if (!eingabe.success) return ungueltig(c);
      const id = c.req.param("projektId");
      return antwort(c, projektAendern(db, schreibDb, kontextVon(c, jetzt), id, eingabe.data));
    })
    .delete("/:projektId", recht("projekte:verwalten"), (c) =>
      antwort(c, projektEntfernen(db, schreibDb, kontextVon(c, jetzt), c.req.param("projektId"))),
    );
