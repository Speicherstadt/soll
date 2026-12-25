import { tagInBerlin } from "@soll/arbeitszeit";
import { eq } from "drizzle-orm";
import { member } from "../db/auth-schema.ts";
import type { Db } from "../db/oeffnen.ts";
import { austritte, mitgliedschaften } from "../db/schema.ts";
import { istDabei, mitgliedschaftVon } from "../modules/mitglieder/index.ts";

/* The businesses of an account, for what Soll writes itself beside Better Auth (#180, #208) */

/**
 * Every business an account is stored in, by Better Auth's members and Soll's mirror: a business
 * that is being created stands in the first before it stands in the second. One the person left
 * counts too, as taking the last day back opens it to the account again.
 */
export const alleBetriebeVon = (db: Db, nutzerId: string): string[] => [
  ...new Set([
    ...db
      .select({ id: member.organizationId })
      .from(member)
      .where(eq(member.userId, nutzerId))
      .all()
      .map(({ id }) => id),
    ...db
      .select({ id: mitgliedschaften.betriebId })
      .from(mitgliedschaften)
      .where(eq(mitgliedschaften.nutzerId, nutzerId))
      .all()
      .map(({ id }) => id),
  ]),
];

/** Every business an account belongs to now, without those the person left */
export const betriebeVon = (db: Db, nutzerId: string, jetzt: number): string[] => {
  const heute = tagInBerlin(jetzt);
  return alleBetriebeVon(db, nutzerId).filter((id) => {
    const mitglied = mitgliedschaftVon(db, id, nutzerId);
    return !mitglied || istDabei(mitglied, heute);
  });
};

/** Whether an account has left every business it was in: it signs in nowhere and gets no link */
export const ausgeschieden = (db: Db, nutzerId: string, jetzt: number): boolean =>
  db.select().from(austritte).where(eq(austritte.nutzerId, nutzerId)).get() !== undefined &&
  betriebeVon(db, nutzerId, jetzt).length === 0;
