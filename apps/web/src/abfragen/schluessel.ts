import type { abwesenheitRouten } from "../../../server/src/routes/abwesenheiten.ts";
import type { anmeldungRouten } from "../../../server/src/routes/anmeldung.ts";
import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { auslastungRouten } from "../../../server/src/routes/auslastung.ts";
import type { auswertungRouten } from "../../../server/src/routes/auswertung.ts";
import type { betriebRouten } from "../../../server/src/routes/betrieb.ts";
import type { datevRouten } from "../../../server/src/routes/datev.ts";
import type { dienstplanRouten } from "../../../server/src/routes/dienstplan.ts";
import type { einladungRouten } from "../../../server/src/routes/einladungen.ts";
import type { erinnerungRouten } from "../../../server/src/routes/erinnerungen.ts";
import type { habenRouten } from "../../../server/src/routes/haben.ts";
import type { importRouten } from "../../../server/src/routes/importe.ts";
import type { kartenRouten } from "../../../server/src/routes/karten.ts";
import type { kontenRouten } from "../../../server/src/routes/konten.ts";
import type { kundenRouten } from "../../../server/src/routes/kunden.ts";
import type { mitgliederRouten } from "../../../server/src/routes/mitglieder.ts";
import type { modellRouten } from "../../../server/src/routes/modelle.ts";
import type { monatRouten } from "../../../server/src/routes/monat.ts";
import type { passkeyRouten } from "../../../server/src/routes/passkeys.ts";
import type { personenRouten } from "../../../server/src/routes/personen.ts";
import type { projektRouten } from "../../../server/src/routes/projekte.ts";
import type { satzRouten } from "../../../server/src/routes/saetze.ts";
import type { sollquellenRouten } from "../../../server/src/routes/sollquellen.ts";
import type { standortRouten } from "../../../server/src/routes/standorte.ts";
import type { stoppuhrRouten } from "../../../server/src/routes/stoppuhr.ts";
import type { stundennachweisRouten } from "../../../server/src/routes/stundennachweise.ts";
import type { taetigkeitRouten } from "../../../server/src/routes/taetigkeiten.ts";
import type { terminalRouten } from "../../../server/src/routes/terminals.ts";
import type { verfahrensdokuRouten } from "../../../server/src/routes/verfahrensdoku.ts";
import type { zeitRouten } from "../../../server/src/routes/zeiten.ts";
import type { zugangRouten } from "../../../server/src/routes/zugaenge.ts";
import { type Route, route } from "../api.ts";

/**
 * The resources the client asks the API for, each with the key it is cached under and the path it is
 * loaded from (docs/entwicklung.md, "Daten laden"). A key starts with the resource's path, so a write
 * invalidates every variant of a resource (each month, each week) with `alle(PFAD.…)`.
 */
export type Schluessel = readonly unknown[];
declare const antwortTyp: unique symbol;
/** The key of a resource; it carries the type of the answer cached under it (for tsc only) */
export type SchluesselMitTyp<T> = Schluessel & { readonly [antwortTyp]?: (daten: T) => T };
/** A resource: the route it is loaded from, with its answer's type, and the key it is cached under */
export type Ressource<T> = Route<T> & { schluessel: SchluesselMitTyp<T> };
/** What a resource or a route answers: `Daten<typeof ressourcen.personen>`, `Daten<typeof NEU>` */
export type Daten<R> = R extends (...argumente: never[]) => Route<infer T>
  ? T
  : R extends Route<infer T>
    ? T
    : never;

const AZ = "/api/v1/arbeitszeit";
const ABW = `${AZ}/abwesenheiten`;
const PLAN = "/api/v1/dienstplan";
const PZ = "/api/v1/projektzeit";
const TERMINAL = "/api/v1/terminal";

export const PFAD = {
  personen: `${AZ}/personen`,
  modelle: `${AZ}/modelle`,
  sollquellen: `${AZ}/sollquellen`,
  tag: `${AZ}/tag`,
  monat: `${AZ}/monat`,
  erinnerungen: `${AZ}/erinnerungen`,
  datev: `${AZ}/datev`,
  abwesenheiten: ABW,
  abwesenheitenOffen: `${ABW}/offen`,
  abwesenheitenTeam: `${ABW}/team`,
  konten: `${AZ}/konten`,
  standorte: "/api/v1/standorte",
  pruefung: "/api/v1/betrieb/pruefung",
  // the key of every person's data for the rules; each is loaded from /personen/:nutzerId/angaben
  angaben: "/api/v1/personen/angaben",
  woche: `${PLAN}/woche`,
  vorlagen: `${PLAN}/vorlagen`,
  bedarf: `${PLAN}/bedarf`,
  kalender: `${PLAN}/kalender`,
  tausch: `${PLAN}/tausch`,
  kunden: `${PZ}/kunden`,
  projekte: `${PZ}/projekte`,
  taetigkeiten: `${PZ}/taetigkeiten`,
  saetze: `${PZ}/saetze`,
  satzPersonen: `${PZ}/saetze/personen`,
  zugaenge: "/api/v1/zugaenge",
  passkeys: "/api/v1/konto/passkeys",
  // the business's people with name and role, for inviting after the setup (#152)
  mitglieder: "/api/v1/mitglieder",
  // the open invitations, without their links (#180)
  einladungen: "/api/v1/einladungen",
  // what the sign-in page offers, asked without a session
  anmeldung: "/api/v1/anmeldung",
  terminalGeraete: `${TERMINAL}/geraete`,
  terminalPersonen: `${TERMINAL}/personen`,
  terminalKarten: `${TERMINAL}/karten`,
  stoppuhr: `${PZ}/stoppuhr`,
  notizen: `${PZ}/stoppuhr/notizen`,
  // the kiosk's own state, asked with its device token instead of a session (terminal/ablauf.ts)
  kiosk: "/api/v1/kiosk",
  nachweise: `${PZ}/stundennachweise`,
  nachweisVorschau: `${PZ}/stundennachweise/vorschau`,
  auslastung: `${PZ}/auslastung`,
  auslastungPersonen: `${PZ}/auslastung/personen`,
  auslastungIch: `${PZ}/auslastung/ich`,
  auslastungGebucht: `${PZ}/auslastung/gebucht`,
  auswertung: `${PZ}/auswertung`,
  habenZugang: `${PZ}/haben/zugang`,
  habenKontakte: `${PZ}/haben/kontakte`,
  habenBuchungen: `${PZ}/haben/buchungen`,
  habenUebergabe: `${PZ}/haben/uebergabe`,
  // the Verfahrensdokumentation with the business's statements, for the owner
  verfahrensdoku: "/api/v1/verfahrensdoku",
  // imports from other tools, for the owner
  importe: "/api/v1/importe",
} as const;

type Parameter = Record<string, string | undefined>;

/** A resource with query parameters; one left empty is neither asked nor part of the key */
const mitParametern = <T>(ziel: Route<T>, parameter: Parameter): Ressource<T> => {
  const gesetzt = Object.entries(parameter).filter(
    (eintrag): eintrag is [string, string] => eintrag[1] !== undefined && eintrag[1] !== "",
  );
  const frage = new URLSearchParams(gesetzt).toString();
  return {
    ...ziel,
    schluessel: [ziel.pfad, Object.fromEntries(gesetzt)],
    pfad: frage ? `${ziel.pfad}?${frage}` : ziel.pfad,
  };
};

const einfach = <T>(ziel: Route<T>): Ressource<T> => ({ ...ziel, schluessel: [ziel.pfad] });

/*
 * Each resource names the route on the server that answers it (`route<typeof zeitRouten,
 * "/personen">`): the type of its data comes from there (docs/entwicklung.md, "Daten laden").
 */
export const ressourcen = {
  anmeldung: () => einfach(route<typeof anmeldungRouten, "/">(PFAD.anmeldung)),
  passkeys: () => einfach(route<typeof passkeyRouten, "/">(PFAD.passkeys)),
  personen: () => einfach(route<typeof zeitRouten, "/personen">(PFAD.personen)),
  modelle: () => einfach(route<typeof modellRouten, "/">(PFAD.modelle)),
  sollquellen: () => einfach(route<typeof sollquellenRouten, "/">(PFAD.sollquellen)),
  tag: (parameter: { datum?: string | undefined; nutzerId?: string | undefined }) =>
    mitParametern(route<typeof zeitRouten, "/tag">(PFAD.tag), parameter),
  monat: (parameter: { monat: string; nutzerId?: string | undefined }) =>
    mitParametern(route<typeof monatRouten, "/">(PFAD.monat), parameter),
  /** everyone's month (#213); its key lies below the month's, as whatever changes one changes the list */
  monatsuebersicht: (monat: string) => {
    const ressource = mitParametern(
      route<typeof monatRouten, "/uebersicht">(`${PFAD.monat}/uebersicht`),
      { monat },
    );
    return {
      ...ressource,
      schluessel: [PFAD.monat, ...ressource.schluessel] as typeof ressource.schluessel,
    };
  },
  /** today in the business (#138); its key lies below the month's, so a change of times loads it again */
  betriebHeute: () => {
    const ressource = einfach(route<typeof zeitRouten, "/heute">(`${AZ}/heute`));
    return {
      ...ressource,
      schluessel: [PFAD.monat, ...ressource.schluessel] as typeof ressource.schluessel,
    };
  },
  /** a week of a person (#139); its key lies below the month's, as whatever changes a month changes its weeks */
  arbeitswoche: (parameter: { tag: string; nutzerId?: string | undefined }) => {
    const ressource = mitParametern(route<typeof zeitRouten, "/woche">(`${AZ}/woche`), parameter);
    return {
      ...ressource,
      schluessel: [PFAD.monat, ...ressource.schluessel] as typeof ressource.schluessel,
    };
  },
  erinnerungen: () => einfach(route<typeof erinnerungRouten, "/">(PFAD.erinnerungen)),
  datev: () => einfach(route<typeof datevRouten, "/">(PFAD.datev)),
  abwesenheiten: () => einfach(route<typeof abwesenheitRouten, "/">(PFAD.abwesenheiten)),
  abwesenheitenOffen: () =>
    einfach(route<typeof abwesenheitRouten, "/offen">(PFAD.abwesenheitenOffen)),
  abwesenheitenTeam: (parameter: { von: string; bis: string; standortId?: string | undefined }) =>
    mitParametern(route<typeof abwesenheitRouten, "/team">(PFAD.abwesenheitenTeam), parameter),
  konten: (parameter: { nutzerId?: string | undefined }) =>
    mitParametern(route<typeof kontenRouten, "/">(PFAD.konten), parameter),
  standorte: () => einfach(route<typeof standortRouten, "/">(PFAD.standorte)),
  pruefung: () => einfach(route<typeof betriebRouten, "/pruefung">(PFAD.pruefung)),
  angaben: (
    nutzerId: string,
  ): Ressource<RoutenAntwort<typeof personenRouten, "/:nutzerId/angaben">> => ({
    schluessel: [PFAD.angaben, { nutzerId }],
    ...route<typeof personenRouten, "/:nutzerId/angaben">(
      `/api/v1/personen/${encodeURIComponent(nutzerId)}/angaben`,
    ),
  }),
  woche: (parameter: { standortId: string; tag: string }) =>
    mitParametern(route<typeof dienstplanRouten, "/woche">(PFAD.woche), parameter),
  vorlagen: () => einfach(route<typeof dienstplanRouten, "/vorlagen">(PFAD.vorlagen)),
  bedarf: (standortId: string) =>
    mitParametern(route<typeof dienstplanRouten, "/bedarf">(PFAD.bedarf), { standortId }),
  kalender: () => einfach(route<typeof dienstplanRouten, "/kalender">(PFAD.kalender)),
  tausch: () => einfach(route<typeof dienstplanRouten, "/tausch">(PFAD.tausch)),
  kunden: () => einfach(route<typeof kundenRouten, "/">(PFAD.kunden)),
  projekte: () => einfach(route<typeof projektRouten, "/">(PFAD.projekte)),
  taetigkeiten: () => einfach(route<typeof taetigkeitRouten, "/">(PFAD.taetigkeiten)),
  saetze: () => einfach(route<typeof satzRouten, "/">(PFAD.saetze)),
  satzPersonen: () => einfach(route<typeof satzRouten, "/personen">(PFAD.satzPersonen)),
  zugaenge: () => einfach(route<typeof zugangRouten, "/">(PFAD.zugaenge)),
  mitglieder: () => einfach(route<typeof mitgliederRouten, "/">(PFAD.mitglieder)),
  einladungen: () => einfach(route<typeof einladungRouten, "/">(PFAD.einladungen)),
  terminalGeraete: () => einfach(route<typeof terminalRouten, "/geraete">(PFAD.terminalGeraete)),
  terminalPersonen: () => einfach(route<typeof terminalRouten, "/personen">(PFAD.terminalPersonen)),
  terminalKarten: () => einfach(route<typeof kartenRouten, "/">(PFAD.terminalKarten)),
  stoppuhr: (parameter: { tag?: string | undefined }) =>
    mitParametern(route<typeof stoppuhrRouten, "/">(PFAD.stoppuhr), parameter),
  /** the notes the person wrote on earlier bookings (#195) */
  notizen: () => einfach(route<typeof stoppuhrRouten, "/notizen">(PFAD.notizen)),
  nachweise: () => einfach(route<typeof stundennachweisRouten, "/">(PFAD.nachweise)),
  nachweisVorschau: (parameter: {
    projektId: string;
    von: string;
    bis: string;
    nutzerId?: string | undefined;
  }) =>
    mitParametern(
      route<typeof stundennachweisRouten, "/vorschau">(PFAD.nachweisVorschau),
      parameter,
    ),
  auslastung: (monat: string) =>
    mitParametern(route<typeof auslastungRouten, "/">(PFAD.auslastung), { monat }),
  auslastungPersonen: (monat: string) =>
    mitParametern(route<typeof auslastungRouten, "/personen">(PFAD.auslastungPersonen), { monat }),
  auslastungIch: (monat: string) =>
    mitParametern(route<typeof auslastungRouten, "/ich">(PFAD.auslastungIch), { monat }),
  /** one's own booked month, for a business without Arbeitszeit (#146) */
  auslastungGebucht: (monat: string) =>
    mitParametern(route<typeof auslastungRouten, "/gebucht">(PFAD.auslastungGebucht), { monat }),
  /** the evaluation of project time (#140): the finished bookings of a span, filtered */
  auswertung: (parameter: {
    von: string;
    bis: string;
    kundeId?: string | undefined;
    projektId?: string | undefined;
    taetigkeitId?: string | undefined;
    nutzerId?: string | undefined;
    stand?: "offen" | "im_nachweis" | "abgerechnet" | undefined;
  }) => mitParametern(route<typeof auswertungRouten, "/">(PFAD.auswertung), parameter),
  habenZugang: () => einfach(route<typeof habenRouten, "/zugang">(PFAD.habenZugang)),
  habenKontakte: () => einfach(route<typeof habenRouten, "/kontakte">(PFAD.habenKontakte)),
  habenBuchungen: (parameter: { projektId: string; von: string; bis: string }) =>
    mitParametern(route<typeof habenRouten, "/buchungen">(PFAD.habenBuchungen), parameter),
  verfahrensdoku: () => einfach(route<typeof verfahrensdokuRouten, "/">(PFAD.verfahrensdoku)),
  importe: () => einfach(route<typeof importRouten, "/">(PFAD.importe)),
};

/** The key of every variant of a resource, for invalidating after a write */
export const alle = (pfad: string): Schluessel => [pfad];
