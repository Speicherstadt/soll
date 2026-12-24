import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/* Who set or reset a password in a business, and when (#208); re-exported by ../schema.ts */

/**
 * One password event of a person in one business: a link made by an owner or by whoever runs the
 * server, a reset by mail, or the person's own change. It never holds the link or its hash: every
 * row goes into the audit chain with its content, so the hash lives in Better Auth's `verification`
 * under the same id (src/auth/passwort.ts). An account in several businesses has a row in each.
 */
export const passwortVorgaenge = sqliteTable(
  "passwort_vorgaenge",
  {
    betriebId: text("betrieb_id").notNull(),
    vorgangId: text("vorgang_id").notNull(),
    nutzerId: text("nutzer_id").notNull(),
    art: text("art", { enum: ["inhaber", "betreiber", "mail", "selbst"] }).notNull(),
    /** The owner's account, `betreiber`, or the person's own account */
    erstelltVon: text("erstellt_von").notNull(),
    erstelltAm: integer("erstellt_am").notNull(),
    /** When a link made for the person expires; null for a reset by mail and an own change */
    gueltigBis: integer("gueltig_bis"),
    /** When the new password was set; null while a link was not used */
    gesetztAm: integer("gesetzt_am"),
  },
  (t) => [
    primaryKey({ columns: [t.betriebId, t.vorgangId] }),
    index("passwort_vorgaenge_person").on(t.betriebId, t.nutzerId),
  ],
);
