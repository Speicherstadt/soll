import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/* From when to when an owner does not stamp (#141); re-exported by ../schema.ts */

/**
 * The days an owner records no working time, first and last included; open while `bis` is null.
 * Beside `mitgliedschaften`, not in it, as a new column there would break the content hash of every
 * membership written before. Periods stay when they end, so a past month still says why nobody
 * confirmed it.
 */
export const stempelausnahmen = sqliteTable(
  "stempelausnahmen",
  {
    betriebId: text("betrieb_id").notNull(),
    nutzerId: text("nutzer_id").notNull(),
    ab: text("ab").notNull(),
    bis: text("bis"),
    eingetragenVon: text("eingetragen_von").notNull(),
    eingetragenAm: integer("eingetragen_am").notNull(),
  },
  (t) => [primaryKey({ columns: [t.betriebId, t.nutzerId, t.ab] })],
);
