import { AsyncLocalStorage } from "node:async_hooks";
import { and, eq } from "drizzle-orm";
import { account, passkey, session } from "../db/auth-schema.ts";
import type { Db } from "../db/oeffnen.ts";

/*
 * Checking a password or a passkey takes a while. When the password changes in the meantime, the
 * request was let in by something that no longer opens the account, and its session or passkey would
 * outlive the reset (#208). So what let it in is looked at once more after Better Auth has written.
 */

/** A request to /api/auth being served, and what let it in */
export type AuthAnfrage = {
  /** The session the request came with */
  sitzungId: string | null;
  /** The stored hash the password of the request matched */
  hash?: string;
};

export const anfragen = new AsyncLocalStorage<AuthAnfrage>();

type Pruefen = (daten: { hash: string; password: string }) => Promise<boolean>;

/** Remembers the hash a password matched, so it need not be checked a second time */
export const mitGemerktemHash =
  (pruefen: Pruefen): Pruefen =>
  async (daten) => {
    const stimmt = await pruefen(daten);
    const anfrage = anfragen.getStore();
    if (stimmt && anfrage) anfrage.hash = daten.hash;
    return stimmt;
  };

/** Whether the password, passkey or session that let the request in has gone while it ran */
export const ueberholt = (
  db: Db,
  { path, body, nutzerId }: { path: string; body: unknown; nutzerId: string | undefined },
): boolean => {
  const anfrage = anfragen.getStore();
  if (path === "/passkey/verify-registration")
    return (
      db
        .select({ id: session.id })
        .from(session)
        .where(eq(session.id, anfrage?.sitzungId ?? ""))
        .get() === undefined
    );
  if (nutzerId === undefined) return false;
  if (path === "/passkey/verify-authentication") {
    const { response } = body as { response: { id: string } };
    return (
      db
        .select({ id: passkey.id })
        .from(passkey)
        .where(eq(passkey.credentialID, response.id))
        .get() === undefined
    );
  }
  if (path !== "/sign-in/email" && path !== "/sign-in/username") return false;
  const zugang = db
    .select({ hash: account.password })
    .from(account)
    .where(and(eq(account.userId, nutzerId), eq(account.providerId, "credential")))
    .get();
  return !anfrage?.hash || zugang?.hash !== anfrage.hash;
};
