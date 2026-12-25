import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/* Who left a business, and when (#180); re-exported by ../schema.ts */

/**
 * The last day of a person in a business. Beside `mitgliedschaften`, not in it: a new column there
 * would no longer match the content hash of every membership written before. Up to and including the
 * day (Europe/Berlin) the membership holds, after it nothing does; who, role and joining stay in the
 * membership, and the retention of the person's data starts at `letzter_tag` (docs/loeschkonzept.md,
 * Klasse P). Taking the leaving back deletes the row, which is a link of its own.
 */
export const austritte = sqliteTable(
  "austritte",
  {
    betriebId: text("betrieb_id").notNull(),
    nutzerId: text("nutzer_id").notNull(),
    letzterTag: text("letzter_tag").notNull(),
    eingetragenVon: text("eingetragen_von").notNull(),
    eingetragenAm: integer("eingetragen_am").notNull(),
  },
  (t) => [primaryKey({ columns: [t.betriebId, t.nutzerId] })],
);
