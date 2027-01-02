import { type Kontext, schreiben } from "../audit/index.ts";
import { kundeLesen, kundenSpiegeln } from "../projektzeit/index.ts";
import { kontakteLesen } from "./haben-api.ts";
import { alsKunde, type KontaktFehler } from "./kontakte.ts";
import { type DarfNoch, HABEN, type HabenDeps } from "./uebergabe.ts";
import { abgleichZeile, anschlussVon, zugangZeile } from "./zugang.ts";

/** `neu`: how many customers the run created */
type Gelaufen = { ok: true; neu: number };
export type AbgleichErgebnis = Gelaufen | KontaktFehler | { ok: false; grund: "abgleich_aus" };

/** Keeps why the sync did not run, once per reason: a Haben down for weeks does not fill the chain */
const fehlerMerken = (deps: HabenDeps, kontext: Kontext, fehler: string) => {
  if (abgleichZeile(deps.db, kontext.betriebId)?.fehler === fehler) return;
  schreiben(deps.schreibDb, kontext, (s) =>
    s.aendern("habenAbgleiche", { betriebId: kontext.betriebId }, { fehler }),
  );
};

/** Whether a run started after this one has already written while this one waited for Haben */
const ueberholt = (vorher: number | null, nachher: number | null, start: number) =>
  nachher !== null && nachher !== vorher && nachher > start;

/**
 * One sync of the customers, Haben to Soll. The whole list is read first; a failure changes no
 * customer. All changes and the time of the run are one transaction, so in the audit chain they stand
 * together with the sync's row: what marks them as the sync. After waiting for Haben nothing is
 * written unless the access is still the same, the sync on and `darfNoch`, nor over what a run
 * started later brought meanwhile.
 */
export const abgleichen = async (
  deps: HabenDeps,
  kontext: Kontext,
  darfNoch: DarfNoch,
): Promise<AbgleichErgebnis> => {
  const vorher = zugangZeile(deps.db, kontext.betriebId);
  if (!vorher) return { ok: false, grund: "haben_fehlt" };
  const standVorher = abgleichZeile(deps.db, kontext.betriebId);
  if (!standVorher?.aktiv) return { ok: false, grund: "abgleich_aus" };
  const anschluss = anschlussVon(deps.db, deps.schluessel, kontext.betriebId, deps.holen);
  if (!anschluss.ok) {
    fehlerMerken(deps, kontext, anschluss.grund);
    return anschluss;
  }
  const antwort = await kontakteLesen(anschluss.wert, true);
  if (!(await darfNoch())) return { ok: false, grund: "keine_berechtigung" };
  const nachher = zugangZeile(deps.db, kontext.betriebId);
  const stand = abgleichZeile(deps.db, kontext.betriebId);
  if (nachher?.token !== vorher.token || nachher.adresse !== vorher.adresse || !stand?.aktiv)
    return { ok: false, grund: "abgleich_aus" };
  if (ueberholt(standVorher.abgeglichenAm, stand.abgeglichenAm, kontext.jetzt))
    return { ok: true, neu: 0 };
  if (!antwort.ok) {
    fehlerMerken(deps, kontext, antwort.fehler);
    return { ok: false, grund: "haben", fehler: antwort.fehler, meldung: antwort.meldung };
  }
  const neu = schreiben(deps.schreibDb, kontext, (s) => {
    const angelegt = kundenSpiegeln(
      deps.db,
      s,
      kontext,
      HABEN,
      antwort.wert.map((k) => ({
        externId: k.id,
        ...alsKunde(k),
        archiviert: k.archived === true,
      })),
    );
    s.aendern(
      "habenAbgleiche",
      { betriebId: kontext.betriebId },
      { abgeglichenAm: kontext.jetzt, fehler: null },
    );
    return angelegt;
  });
  return { ok: true, neu };
};

/** The owner's switch; false without an access */
export const abgleichSchalten = (deps: HabenDeps, kontext: Kontext, aktiv: boolean): boolean => {
  if (!zugangZeile(deps.db, kontext.betriebId)) return false;
  const zeile = abgleichZeile(deps.db, kontext.betriebId);
  if ((zeile?.aktiv ?? false) !== aktiv)
    schreiben(deps.schreibDb, kontext, (s) =>
      zeile
        ? s.aendern("habenAbgleiche", { betriebId: kontext.betriebId }, { aktiv })
        : s.einfuegen("habenAbgleiche", { betriebId: kontext.betriebId, aktiv }),
    );
  return true;
};

/** Whether this customer's name and number are Haben's to change */
export const gefuehrtVonHaben = (deps: Pick<HabenDeps, "db">, betriebId: string, kundeId: string) =>
  abgleichZeile(deps.db, betriebId)?.aktiv === true &&
  kundeLesen(deps.db, betriebId, kundeId)?.externQuelle === HABEN;
