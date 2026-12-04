import type { LeseFehler, LeseGrund } from "@soll/import";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import type { PlanArt } from "./typen.ts";
import type { Schritt } from "./zustand.ts";

/* The words of the move page in the language of the app (S-701) */

export const SCHRITT_NAMEN: Record<Schritt, () => string> = {
  werkzeug: () => m.umzug_schritt_werkzeug(),
  datei: () => m.umzug_schritt_datei(),
  zuordnung: () => m.umzug_schritt_zuordnung(),
  vorschau: () => m.umzug_schritt_vorschau(),
  uebernahme: () => m.umzug_schritt_uebernahme(),
};

/** How to export the data of each tool, by its id in packages/import */
export const ANLEITUNG: Record<string, () => string> = {
  "soll-csv": () => m.umzug_anleitung_soll_csv(),
  clockodo: () => m.umzug_anleitung_clockodo(),
  tabelle: () => m.umzug_anleitung_tabelle(),
  kimai: () => m.umzug_anleitung_kimai(),
  personio: () => m.umzug_anleitung_personio(),
  moco: () => m.umzug_anleitung_moco(),
  papershift: () => m.umzug_anleitung_papershift(),
  planday: () => m.umzug_anleitung_planday(),
  crewmeister: () => m.umzug_anleitung_crewmeister(),
  toggl: () => m.umzug_anleitung_toggl(),
  clockify: () => m.umzug_anleitung_clockify(),
};

const LESEGRUND: Record<LeseGrund, () => string> = {
  kein_kopf: () => m.umzug_lese_kein_kopf(),
  zu_viele: () => m.umzug_lese_zu_viele(),
  unlesbar: () => m.umzug_lese_unlesbar(),
  typ_unbekannt: () => m.umzug_lese_typ_unbekannt(),
  kennung_fehlt: () => m.umzug_lese_kennung_fehlt(),
  kennung_doppelt: () => m.umzug_lese_kennung_doppelt(),
  person_fehlt: () => m.umzug_lese_person_fehlt(),
  name_fehlt: () => m.umzug_lese_name_fehlt(),
  zu_lang: () => m.umzug_lese_zu_lang(),
  datum_ungueltig: () => m.umzug_lese_datum_ungueltig(),
  zeit_ungueltig: () => m.umzug_lese_zeit_ungueltig(),
  pause_ungueltig: () => m.umzug_lese_pause_ungueltig(),
  art_fehlt: () => m.umzug_lese_art_fehlt(),
  kunde_unbekannt: () => m.umzug_lese_kunde_unbekannt(),
  laeuft_noch: () => m.umzug_lese_laeuft_noch(),
  korrektur: () => m.umzug_lese_korrektur(),
  teil_tag: () => m.umzug_lese_teil_tag(),
  nicht_genehmigt: () => m.umzug_lese_nicht_genehmigt(),
  spalte_fehlt: () => m.umzug_lese_spalte_fehlt(),
  zeile_doppelt: () => m.umzug_lese_zeile_doppelt(),
  dauer_ungueltig: () => m.umzug_lese_dauer_ungueltig(),
  dauer_abweichend: () => m.umzug_lese_dauer_abweichend(),
  projekt_unbekannt: () => m.umzug_lese_projekt_unbekannt(),
  taetigkeit_unbekannt: () => m.umzug_lese_taetigkeit_unbekannt(),
  stichtag_ungueltig: () => m.umzug_lese_stichtag_ungueltig(),
  saldo_ungueltig: () => m.umzug_lese_saldo_ungueltig(),
};

/** The name of a field in the language of the app, or the field itself */
const feldName = (feld: string): string => FELD_NAMEN[feld]?.() ?? feld;

/** A line the reader refused, with the value it held and the column it stands in (S-702) */
export const lesefehlerText = (fehler: LeseFehler): string => {
  const grund = LESEGRUND[fehler.grund]();
  const benannt =
    fehler.grund === "spalte_fehlt" && fehler.feld ? `${grund}: ${feldName(fehler.feld)}` : grund;
  const mitWert = fehler.wert ? `${benannt} (${fehler.wert})` : benannt;
  const mitSpalte =
    fehler.spalte === undefined
      ? mitWert
      : m.umzug_in_spalte({ grund: mitWert, spalte: fehler.spalte });
  return m.umzug_zeile({ zeile: fehler.zeile, grund: mitSpalte });
};

const PLANGRUND: Record<string, () => string> = {
  person_unbekannt: () => m.umzug_grund_person_unbekannt(),
  modul_aus: () => m.umzug_grund_modul_aus(),
  zeit_gibt_es_nicht: () => m.umzug_grund_zeit_gibt_es_nicht(),
  pause_ungueltig: () => m.umzug_grund_pause_ungueltig(),
  zukunft: () => m.umzug_grund_zukunft(),
  ueberschneidung: () => m.umzug_grund_ueberschneidung(),
  monat_abgeschlossen: () => m.umzug_grund_monat_abgeschlossen(),
  kunde_unbekannt: () => m.umzug_grund_kunde_unbekannt(),
  kunde_fehlt: () => m.umzug_grund_kunde_fehlt(),
  projekt_unbekannt: () => m.umzug_grund_projekt_unbekannt(),
  kunde_ausgelassen: () => m.umzug_grund_kunde_ausgelassen(),
  taetigkeit_unbekannt: () => m.umzug_grund_taetigkeit_unbekannt(),
  zuordnung_abweichend: () => m.umzug_grund_zuordnung_abweichend(),
  geaendert_im_alten_tool: () => m.umzug_grund_geaendert_im_alten_tool(),
  saldo_vorhanden: () => m.umzug_grund_saldo_vorhanden(),
  vor_eintritt: () => m.umzug_grund_vor_eintritt(),
  widerspruch: () => m.umzug_grund_widerspruch(),
};

export const abgelehntText = (zeile: number, grund: string): string =>
  m.umzug_zeile({ zeile, grund: PLANGRUND[grund]?.() ?? grund });

export const ART_NAMEN: Record<PlanArt, () => string> = {
  zeiten: () => m.umzug_art_zeiten(),
  abwesenheiten: () => m.umzug_art_abwesenheiten(),
  kunden: () => m.umzug_art_kunden(),
  projekte: () => m.umzug_art_projekte(),
  taetigkeiten: () => m.umzug_art_taetigkeiten(),
  buchungen: () => m.umzug_art_buchungen(),
  salden: () => m.umzug_art_salden(),
  schichten: () => m.umzug_art_schichten(),
};

export const FELD_NAMEN: Record<string, () => string> = {
  typ: () => m.umzug_feld_typ(),
  kennung: () => m.umzug_feld_kennung(),
  person: () => m.umzug_feld_person(),
  datum: () => m.umzug_feld_datum(),
  beginn: () => m.umzug_feld_beginn(),
  ende: () => m.umzug_feld_ende(),
  pause: () => m.umzug_feld_pause(),
  bis: () => m.umzug_feld_bis(),
  art: () => m.umzug_feld_art(),
  kunde: () => m.umzug_feld_kunde(),
  name: () => m.umzug_feld_name(),
  nummer: () => m.umzug_feld_nummer(),
  dauer: () => m.umzug_feld_dauer(),
  projekt: () => m.umzug_feld_projekt(),
  taetigkeit: () => m.umzug_feld_taetigkeit(),
  ueberstunden: () => m.umzug_feld_ueberstunden(),
  resturlaub: () => m.umzug_feld_resturlaub(),
};

/** Why a fetch over a tool's API failed (routes/importe-abruf.ts, S-703 to S-705), naming the tool */
export const ABRUF_FEHLER: Record<string, (werkzeug: string) => string> = {
  adresse_ungueltig: () => m.umzug_abruf_adresse_ungueltig(),
  adresse_intern: () => m.umzug_abruf_adresse_intern(),
  weiterleitung: () => m.umzug_abruf_weiterleitung(),
  zugang_ungueltig: () => m.umzug_abruf_zugang_ungueltig(),
  zugang_abgelehnt: (werkzeug) => m.umzug_abruf_zugang_abgelehnt({ werkzeug }),
  rechte_fehlen: (werkzeug) =>
    werkzeug === "Personio"
      ? m.umzug_abruf_rechte_fehlen_personio()
      : werkzeug === "MOCO"
        ? m.umzug_abruf_rechte_fehlen_moco()
        : m.umzug_abruf_rechte_fehlen(),
  zu_viele_anfragen: (werkzeug) => m.umzug_abruf_zu_viele_anfragen({ werkzeug }),
  nicht_erreichbar: (werkzeug) => m.umzug_abruf_nicht_erreichbar({ werkzeug }),
  antwort_ungueltig: (werkzeug) => m.umzug_abruf_antwort_ungueltig({ werkzeug }),
  antwort_zu_gross: () => m.umzug_abruf_antwort_zu_gross(),
  zu_viele: () => m.umzug_abruf_zu_viele(),
  zeitraum: () => m.umzug_abruf_zeitraum(),
};

/** A calendar day, read at noon so no time zone moves it */
export const tagKurz = (tag: string): string =>
  new Intl.DateTimeFormat(getLocale(), { timeZone: "UTC", dateStyle: "medium" }).format(
    Date.parse(`${tag}T12:00:00Z`),
  );

/** When an import was taken over, on a clock in Berlin */
export const zeitpunktKurz = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), {
    timeZone: "Europe/Berlin",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(ms);
