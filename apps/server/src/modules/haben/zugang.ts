import { eq } from "drizzle-orm";
import type { Db, SchreibDb } from "../../db/oeffnen.ts";
import { habenZugaenge } from "../../db/schema.ts";
import { type Kontext, schreiben } from "../audit/index.ts";
import { entschluesseln, verschluesseln } from "../geheim/index.ts";
import { apiBasis } from "./adresse.ts";
import type { HabenAnschluss } from "./haben-api.ts";

/** The purpose of the encrypted token: a value cannot be moved into another column */
const ZWECK = "haben_zugaenge:token";

/** The access as the app shows it: the address and whether a token is kept, never the token */
export type HabenZugang = {
  adresse: string;
  tokenGesetzt: true;
  geaendertAm: number;
  abgleich: boolean;
  abgeglichenAm: number | null;
  abgleichFehler: string | null;
};

export const zugangZeile = (db: Db, betriebId: string) =>
  db.select().from(habenZugaenge).where(eq(habenZugaenge.betriebId, betriebId)).get();

export const zugangLesen = (db: Db, betriebId: string): HabenZugang | null => {
  const zeile = zugangZeile(db, betriebId);
  if (!zeile) return null;
  const { adresse, geaendertAm, abgleich, abgeglichenAm, abgleichFehler } = zeile;
  return { adresse, tokenGesetzt: true, geaendertAm, abgleich, abgeglichenAm, abgleichFehler };
};

/**
 * Keeps the address and the token (encrypted with SOLL_SECRET_KEY). Without a new token the one kept
 * stays only for the address it was typed for: another one would receive a secret nobody gave it
 * (`token_fehlt`). Another address also switches the sync of customers off: its contacts have other
 * ids, so the owner decides again.
 */
export const zugangSetzen = (
  db: Db,
  schreibDb: SchreibDb,
  schluessel: Uint8Array,
  kontext: Kontext,
  eingabe: { adresse: string; token?: string | undefined },
): { ok: true; wert: HabenZugang } | { ok: false; grund: "token_fehlt" } => {
  const vorhanden = zugangZeile(db, kontext.betriebId);
  if (vorhanden?.adresse !== eingabe.adresse && eingabe.token === undefined)
    return { ok: false, grund: "token_fehlt" };
  const werte = {
    adresse: eingabe.adresse,
    geaendertAm: kontext.jetzt,
    ...(eingabe.token === undefined
      ? {}
      : { token: verschluesseln(schluessel, ZWECK, eingabe.token) }),
    ...(vorhanden && vorhanden.adresse !== eingabe.adresse
      ? { abgleich: false, abgeglichenAm: null, abgleichFehler: null }
      : {}),
  };
  schreiben(schreibDb, kontext, (s) =>
    vorhanden
      ? s.aendern("habenZugaenge", { betriebId: kontext.betriebId }, werte)
      : s.einfuegen("habenZugaenge", {
          betriebId: kontext.betriebId,
          token: werte.token ?? "",
          adresse: werte.adresse,
          geaendertAm: werte.geaendertAm,
        }),
  );
  return { ok: true, wert: zugangLesen(db, kontext.betriebId) as HabenZugang };
};

/** Forgets the access; what was handed over stays (false: there was none) */
export const zugangEntfernen = (db: Db, schreibDb: SchreibDb, kontext: Kontext): boolean => {
  if (!zugangZeile(db, kontext.betriebId)) return false;
  schreiben(schreibDb, kontext, (s) =>
    s.loeschen("habenZugaenge", { betriebId: kontext.betriebId }),
  );
  return true;
};

/**
 * The connection to the business's Haben with the token decrypted, or why there is none:
 * `haben_fehlt` without an access, `schluessel_falsch` when SOLL_SECRET_KEY changed since
 */
export const anschlussVon = (
  db: Db,
  schluessel: Uint8Array,
  betriebId: string,
  holen: typeof fetch,
):
  | { ok: true; wert: HabenAnschluss }
  | { ok: false; grund: "haben_fehlt" | "schluessel_falsch" } => {
  const zeile = zugangZeile(db, betriebId);
  if (!zeile) return { ok: false, grund: "haben_fehlt" };
  const token = entschluesseln(schluessel, ZWECK, zeile.token);
  if (!token.ok) return { ok: false, grund: "schluessel_falsch" };
  return { ok: true, wert: { fetch: holen, basis: apiBasis(zeile.adresse), token: token.wert } };
};
