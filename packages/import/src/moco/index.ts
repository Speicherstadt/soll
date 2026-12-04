import { einmal, kennungVon, kurzerText, objekt, personen } from "../abzug-gemeinsam.ts";
import {
  type Gelesen,
  type ImportAbwesenheit,
  type ImportZeit,
  type LeseFehler,
  leer,
  MAX_DATENSAETZE,
} from "../modell.ts";
import { aufMinute, ortszeitLesen, zeitpunktIn } from "../personio/werte.ts";
import { type Spanne, spanneAlsZeit, zusammenfassen } from "../spanne.ts";
import { textAusBytes } from "../text.ts";
import { type BerlinerUhr, berlinerUhr } from "../uhr.ts";
import { MOCO_FORMAT, MOCO_VERSION } from "./abzug.ts";

/*
 * MOCO: the file a fetch from its API v1 became (abzug.ts), read into the common model. Users are
 * the persons of the mapping; presences ("Arbeitszeiten": a day, `from` and `to` as "HH:MM" on the
 * company's clock) the pieces of work, the gaps between them the breaks, as Personio's periods
 * (personio/zeiten.ts); schedules (absences, one record a day with its morning `am` and afternoon
 * `pm`) the absences, a day with only one half a half day. Public holidays (code 2) are Soll's own
 * (feiertage) and never read. A schedule is an absence entered in MOCO; a request still pending lives in
 * /users/absence_requests and is not fetched.
 */

export { MOCO_FELDER, MOCO_FORMAT, type MocoAbzug, type MocoArt, mocoAbzugText } from "./abzug.ts";

type Satz = Record<string, unknown>;
type Person = { zeile: number; id: string; name: string };
type Stueck = Spanne & { person: string };

const FELDER = { beginn: "from", ende: "to" };
const UHRZEIT = /^([01]\d|2[0-3]):[0-5]\d$/;
const FEIERTAG = "2";

const person = (zeile: number, s: Satz): Person | LeseFehler => {
  const id = kennungVon(s.id);
  if (id === null) return { zeile, grund: "kennung_fehlt", feld: "id" };
  const teile = [s.firstname, s.lastname].map((t) => (t == null ? "" : kurzerText(t)));
  if (teile.includes(null)) return { zeile, grund: "zu_lang", feld: "lastname" };
  const name = teile.join(" ").trim();
  return name ? { zeile, id, name } : { zeile, grund: "name_fehlt", feld: "firstname" };
};

/** A local instant of a day and a "HH:MM", or null */
const ortszeit = (tag: unknown, uhr: unknown) =>
  typeof tag === "string" && typeof uhr === "string" && UHRZEIT.test(uhr)
    ? ortszeitLesen(`${tag}T${uhr}:00`)
    : null;

const stueck = (zeile: number, s: Satz, uhr: BerlinerUhr): Stueck | LeseFehler => {
  const id = kennungVon(s.id);
  if (id === null) return { zeile, grund: "kennung_fehlt", feld: "id" };
  const wer = kennungVon(s["user.id"]);
  if (wer === null) return { zeile, grund: "person_fehlt", feld: "user.id" };
  const von = ortszeit(s.date, s.from);
  if (von === null) return { zeile, grund: "zeit_ungueltig", feld: "from" };
  if (s.to == null || s.to === "") return { zeile, grund: "laeuft_noch", feld: "to" };
  const bis = ortszeit(s.date, s.to);
  if (bis === null) return { zeile, grund: "zeit_ungueltig", feld: "to" };
  const beginn = zeitpunktIn(uhr, aufMinute(von, "ab"));
  const ende = zeitpunktIn(uhr, aufMinute(bis, "auf"));
  if (typeof beginn === "string") return { zeile, grund: "zeit_ungueltig", feld: "from" };
  if (typeof ende === "string" || ende <= beginn)
    return { zeile, grund: "zeit_ungueltig", feld: "to" };
  return { zeile, id, person: wer, beginn, ende };
};

/** One day of absence: whole, or half when only the morning or only the afternoon is taken */
const abwesenheit = (
  zeile: number,
  s: Satz,
): (ImportAbwesenheit & { id: string }) | LeseFehler | null => {
  const id = kennungVon(s.id);
  if (id === null) return { zeile, grund: "kennung_fehlt", feld: "id" };
  if (String(s["assignment.code"]) === FEIERTAG) return null;
  const wer = kennungVon(s["user.id"]);
  if (wer === null) return { zeile, grund: "person_fehlt", feld: "user.id" };
  const art = kurzerText(s["assignment.name"]);
  if (!art) return { zeile, grund: "art_fehlt", feld: "assignment.name" };
  const tag = ortszeitLesen(`${s.date}T00:00:00`);
  if (tag === null) return { zeile, grund: "datum_ungueltig", feld: "date" };
  if (s.am !== true && s.pm !== true) return { zeile, grund: "datum_ungueltig", feld: "am" };
  // shortcut: one absence per day as MOCO keeps it; a fortnight of leave is ten rows in Soll
  return {
    id,
    externalId: id,
    zeile,
    person: wer,
    art,
    von: s.date as string,
    bis: s.date as string,
    ...(s.am === true && s.pm === true ? {} : { ersterHalb: true }),
  };
};

type Bestand = {
  personen: Person[];
  stuecke: Stueck[];
  abwesenheiten: (ImportAbwesenheit & { id: string })[];
  fehler: LeseFehler[];
};

const aufnehmen = (b: Bestand, zeile: number, s: Satz, uhr: BerlinerUhr) => {
  const ergebnis =
    s.kind === "user"
      ? person(zeile, s)
      : s.kind === "presence"
        ? stueck(zeile, s, uhr)
        : s.kind === "schedule"
          ? abwesenheit(zeile, s)
          : ({ zeile, grund: "typ_unbekannt", feld: "kind" } as const);
  if (ergebnis === null) return;
  if ("grund" in ergebnis) b.fehler.push(ergebnis);
  else if (s.kind === "user") b.personen.push(ergebnis as Person);
  else if (s.kind === "presence") b.stuecke.push(ergebnis as Stueck);
  else b.abwesenheiten.push(ergebnis as ImportAbwesenheit & { id: string });
};

const zeitfolge = (a: Stueck, b: Stueck) =>
  a.beginn - b.beginn || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The blocks of each person: presences that touch or overlap become one time */
const zeitenAus = (
  stuecke: readonly Stueck[],
  name: (id: string) => string,
  uhr: BerlinerUhr,
  fehler: LeseFehler[],
) => {
  const jePerson = Map.groupBy(stuecke, (s) => s.person);
  const zeiten: ImportZeit[] = [];
  for (const [id, eigene] of jePerson)
    for (const block of zusammenfassen(eigene, zeitfolge)) {
      const zeit = spanneAlsZeit(block, name(id), uhr, FELDER);
      if ("grund" in zeit) fehler.push(zeit);
      else zeiten.push(zeit);
    }
  return zeiten.sort((a, b) => a.zeile - b.zeile);
};

/** Reads the file of a fetch from MOCO; anything else is refused at its first line */
export const mocoLesen = (bytes: Uint8Array): Gelesen => {
  const zeilen = textAusBytes(bytes).split("\n");
  const kopf = objekt(zeilen[0] ?? "");
  const ohne = { daten: leer(), kopf: [], spalten: {} };
  if (kopf?.format !== MOCO_FORMAT || kopf.version !== MOCO_VERSION)
    return { ...ohne, fehler: [{ zeile: 1, grund: "kein_kopf" }] };
  const saetze = zeilen.length - 1 - (zeilen.at(-1) === "" ? 1 : 0);
  if (saetze > MAX_DATENSAETZE)
    return { ...ohne, fehler: [{ zeile: MAX_DATENSAETZE + 2, grund: "zu_viele" }] };
  const b: Bestand = { personen: [], stuecke: [], abwesenheiten: [], fehler: [] };
  const uhr = berlinerUhr();
  zeilen.forEach((zeile, index) => {
    if (index === 0 || zeile.trim() === "") return;
    const satz = objekt(zeile);
    if (satz === null) b.fehler.push({ zeile: index + 1, grund: "unlesbar" });
    else aufnehmen(b, index + 1, satz, uhr);
  });
  const name = personen(einmal(b.personen, b.fehler));
  const zeiten = zeitenAus(einmal(b.stuecke, b.fehler), name, uhr, b.fehler);
  const abwesenheiten = einmal(b.abwesenheiten, b.fehler).map(({ id: _, ...a }) => ({
    ...a,
    person: name(a.person),
  }));
  return {
    ...ohne,
    daten: { ...leer(), zeiten, abwesenheiten },
    fehler: b.fehler.sort((x, y) => x.zeile - y.zeile),
  };
};
