import type { Kontext } from "../audit/index.ts";
import {
  kundeAnlegen,
  kundenLesen,
  kundeVerbinden,
  moeglicherDoppelter,
} from "../projektzeit/index.ts";
import { type HabenFehler, type HabenKontakt, kontakteLesen, kontaktLesen } from "./haben-api.ts";
import { type DarfNoch, HABEN, type HabenDeps } from "./uebergabe.ts";
import { anschlussVon } from "./zugang.ts";

/** Why reading or linking a contact failed: no access, the key, Haben's failure, or Soll's refusal */
export type KontaktFehler =
  | {
      ok: false;
      grund:
        | "keine_berechtigung"
        | "haben_fehlt"
        | "schluessel_falsch"
        | "kontakt_unbekannt"
        | "unbekannt"
        | "doppelt";
    }
  | { ok: false; grund: "haben"; fehler: HabenFehler; meldung: string };

/** A contact of Haben as Soll lists it, with the customer of the business it is linked to */
export type Kontakt = {
  id: string;
  name: string;
  kundennummer: string | null;
  kundeId: string | null;
  /** for an unlinked contact: the customer that is probably the same one */
  vorschlag: string | null;
};

/** Soll's limits for a customer's name and number (routes/projektzeit-gemeinsam.ts) */
const NAME = 100;
const NUMMER = 40;

/**
 * Text cut to Soll's limit, never inside a surrogate pair: SQLite would give the half back as U+FFFD,
 * and every run of the sync would take the name over again
 */
const gekuerzt = (text: string, hoechstens: number) =>
  text
    .trim()
    .toWellFormed()
    .slice(0, hoechstens)
    .replace(/[\ud800-\udbff]$/, "")
    .trim();

/** A contact's name and customer number as a customer of Soll takes them */
export const alsKunde = (k: HabenKontakt) => ({
  name: gekuerzt(k.name, NAME) || k.id,
  nummer: gekuerzt(k.kundennummer ?? "", NUMMER),
});

/** The customers in the business's Haben that are not archived, each with its linked customer */
export const habenKontakte = async (
  deps: HabenDeps,
  betriebId: string,
  darfNoch: DarfNoch,
): Promise<{ ok: true; wert: Kontakt[] } | KontaktFehler> => {
  const anschluss = anschlussVon(deps.db, deps.schluessel, betriebId, deps.holen);
  if (!anschluss.ok) return anschluss;
  // the archived ones too: a customer linked to one of them is no possible double
  const antwort = await kontakteLesen(anschluss.wert, true);
  if (!antwort.ok)
    return { ok: false, grund: "haben", fehler: antwort.fehler, meldung: antwort.meldung };
  if (!(await darfNoch())) return { ok: false, grund: "keine_berechtigung" };
  const kunden = kundenLesen(deps.db, betriebId);
  const verbunden = new Map(
    kunden
      .filter((k) => k.externQuelle === HABEN && k.externId !== null)
      .map((k) => [k.externId, k.kundeId]),
  );
  const bekannt = new Set(antwort.wert.map((k) => k.id));
  return {
    ok: true,
    wert: antwort.wert.flatMap((k) => {
      if (k.archived) return [];
      const kundeId = verbunden.get(k.id) ?? null;
      return {
        id: k.id,
        name: k.name,
        kundennummer: k.kundennummer,
        kundeId,
        vorschlag:
          kundeId === null
            ? (moeglicherDoppelter(kunden, HABEN, bekannt, alsKunde(k))?.kundeId ?? null)
            : null,
      };
    }),
  };
};

/**
 * Links a contact of Haben with a customer of the business ("Kunden lesen"): with `kundeId`
 * the existing customer, without one a new customer with the contact's name and customer number.
 * The contact is read first, so only one Haben knows is linked (`kontakt_unbekannt`).
 */
export const kontaktVerbinden = async (
  deps: HabenDeps,
  kontext: Kontext,
  kontaktId: string,
  kundeId: string | undefined,
  darfNoch: DarfNoch,
) => {
  const anschluss = anschlussVon(deps.db, deps.schluessel, kontext.betriebId, deps.holen);
  if (!anschluss.ok) return anschluss;
  const kontakt = await kontaktLesen(anschluss.wert, kontaktId);
  if (!kontakt.ok)
    return kontakt.fehler === "abgelehnt"
      ? ({ ok: false, grund: "kontakt_unbekannt" } as const)
      : ({ ok: false, grund: "haben", fehler: kontakt.fehler, meldung: kontakt.meldung } as const);
  if (!(await darfNoch())) return { ok: false, grund: "keine_berechtigung" } as const;
  const extern = { externQuelle: HABEN, externId: kontakt.wert.id };
  return kundeId === undefined
    ? kundeAnlegen(deps.schreibDb, kontext, {
        ...alsKunde(kontakt.wert),
        ...extern,
      })
    : kundeVerbinden(deps.db, deps.schreibDb, kontext, kundeId, extern);
};
