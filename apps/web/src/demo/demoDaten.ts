import { plusTage, tagInBerlin } from "@soll/arbeitszeit";
import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { betriebRouten } from "../../../server/src/routes/betrieb.ts";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";
import type { Liste } from "../abwesenheiten/typen.ts";
import type { Buchung } from "../stoppuhr/typen.ts";
import type { TagAnsicht } from "../zeiten/typen.ts";

const TAG_MS = 24 * 60 * 60_000;

export const heuteTag = () => tagInBerlin(Date.now());

export const mitUhr = (stunde: number, minute: number): number => {
  const jetzt = new Date();
  jetzt.setHours(stunde, minute, 0, 0);
  return jetzt.getTime();
};

/** What the demo keeps while it runs, each part of the type the server answers with */
export type DemoZustand = {
  betrieb: RoutenAntwort<typeof betriebRouten, "/">;
  stempelungen: TagAnsicht["stempelungen"];
  stoppuhr: { laufend: Buchung | null; buchungen: Buchung[] };
  abwesenheiten: Liste["abwesenheiten"];
  pruefung: Daten<typeof ressourcen.pruefung>;
  bescheinigungAbTag: Daten<typeof ressourcen.abwesenheiten>["bescheinigungAbTag"];
};

export const demoStartzustand = (): DemoZustand => ({
  betrieb: {
    betriebId: "weber-demo",
    nutzerId: "jonas",
    nutzerName: "Jonas Weber",
    name: "Weber Haustechnik",
    land: "DE-HH",
    eingerichtet: true,
    rolle: "inhaber",
    module: { arbeitszeit: true, dienstplan: true, projektzeit: true, terminal: true },
    hinweis: null,
    auswertungJePersonSeit: null,
    stempeltNicht: false,
  },
  stempelungen: [
    {
      stempelId: "s1",
      nutzerId: "jonas",
      art: "kommen",
      zeitpunkt: mitUhr(7, 3),
      geraetZeitpunkt: null,
      quelle: "app",
      offline: false,
      nummer: null,
      korrigiert: false,
    },
  ],
  stoppuhr: {
    laufend: null,
    buchungen: [
      {
        buchungId: "b0",
        nutzerId: "jonas",
        projektId: "p1",
        taetigkeitId: "t2",
        // shortcut: 24 hours back; the day after the clock changes shows an hour off
        beginn: mitUhr(7, 0) - TAG_MS,
        ende: mitUhr(11, 30) - TAG_MS,
        tag: plusTage(heuteTag(), -1),
        notiz: "Vorwand gesetzt",
        abgerechnetAm: null,
        minuten: 270,
        kommen: { stempelId: "s0", zeitpunkt: mitUhr(7, 0) - TAG_MS },
        externId: null,
        externQuelle: null,
        importId: null,
      },
      {
        buchungId: "b1",
        nutzerId: "jonas",
        projektId: "p1",
        taetigkeitId: "t2",
        beginn: mitUhr(7, 15),
        ende: mitUhr(9, 45),
        tag: heuteTag(),
        notiz: "Rohinstallation 3. OG",
        abgerechnetAm: null,
        minuten: 150,
        kommen: { stempelId: "s1", zeitpunkt: mitUhr(7, 3) },
        externId: null,
        externQuelle: null,
        importId: null,
      },
    ],
  },
  abwesenheiten: [
    {
      abwesenheitId: "a1",
      nutzerId: "jonas",
      art: "urlaub",
      von: "2026-09-14",
      bis: "2026-09-18",
      ersterHalb: false,
      letzterHalb: false,
      status: "genehmigt",
      kind: null,
      bescheinigung: null,
      grund: null,
      entschiedenVon: "jonas",
      entschiedenAm: Date.parse("2026-08-03T09:00:00+02:00"),
      erstelltAm: Date.parse("2026-08-01T10:00:00+02:00"),
      urlaubHalbtage: 10,
      frist: null,
    },
  ],
  pruefung: {
    branche: null,
    sonntagsausnahme: null,
    ausgleichszeitraum: null,
    ausgleichBeginn: null,
  },
  bescheinigungAbTag: 4,
});

export const DEMO_PERSONEN = [
  { nutzerId: "jonas", name: "Jonas Weber", rolle: "inhaber", modellId: "m1", frueher: false },
  { nutzerId: "anna", name: "Anna Brandt", rolle: "planer", modellId: "m1", frueher: false },
  {
    nutzerId: "sandra",
    name: "Sandra Kowalski",
    rolle: "mitarbeiter",
    modellId: "m1",
    frueher: false,
  },
  { nutzerId: "max", name: "Max Petersen", rolle: "mitarbeiter", modellId: "m1", frueher: false },
  { nutzerId: "leon", name: "Leon Schulz", rolle: "mitarbeiter", modellId: "m2", frueher: false },
] satisfies Daten<typeof ressourcen.personen>["personen"];

export const DEMO_MODELLE = [
  {
    betriebId: "weber-demo",
    modellId: "m1",
    name: "Vollzeit 39 h",
    sollMinuten: [480, 480, 468, 468, 444, 0, 0],
    lohnArt: "monat",
    lohnCent: null,
    minijob: false,
    pausenabzug: false,
    zuschlagssaetze: {},
    urlaubHalbtage: null,
    gueltigAb: "2026-01-01",
    angelegtAm: Date.parse("2026-01-01T00:00:00+01:00"),
  },
  {
    betriebId: "weber-demo",
    modellId: "m2",
    name: "Ausbildung 39 h",
    sollMinuten: [480, 480, 468, 468, 444, 0, 0],
    lohnArt: "monat",
    lohnCent: null,
    minijob: false,
    pausenabzug: false,
    zuschlagssaetze: {},
    urlaubHalbtage: null,
    gueltigAb: "2026-01-01",
    angelegtAm: Date.parse("2026-01-01T00:00:00+01:00"),
  },
] satisfies Daten<typeof ressourcen.modelle>["modelle"];

export const DEMO_KUNDEN = [
  {
    kundeId: "k1",
    name: "Elbhof Wohnungsbau",
    nummer: "K-1001",
    archiviertAm: null,
    angelegtAm: 0,
    betriebId: "weber-demo",
    externId: null,
    externQuelle: null,
    importId: null,
  },
  {
    kundeId: "k2",
    name: "Familie Petersen",
    nummer: "K-1002",
    archiviertAm: null,
    angelegtAm: 0,
    betriebId: "weber-demo",
    externId: null,
    externQuelle: null,
    importId: null,
  },
  {
    kundeId: "k3",
    name: "Hotel Speicherblick",
    nummer: "K-1003",
    archiviertAm: null,
    angelegtAm: 0,
    betriebId: "weber-demo",
    externId: null,
    externQuelle: null,
    importId: null,
  },
] satisfies Daten<typeof ressourcen.kunden>["kunden"];

export const DEMO_PROJEKTE = [
  {
    projektId: "p1",
    kundeId: "k1",
    name: "Elbhof, 3. OG",
    nummer: "A-2026-14",
    budgetMinuten: 24000,
    budgetCent: null,
    warnungProzent: 80,
    farbe: "blau",
    farbwert: null,
    archiviertAm: null,
    angelegtAm: 0,
    betriebId: "weber-demo",
    externId: null,
    externQuelle: null,
    importId: null,
    budget: [
      {
        art: "minuten",
        verbraucht: 19440,
        budget: 24000,
        rest: 4560,
        stufe: "warnung",
      },
    ],
  },
  {
    projektId: "p2",
    kundeId: "k2",
    name: "Heizungstausch Petersen",
    nummer: "A-2026-19",
    budgetMinuten: 6000,
    budgetCent: null,
    warnungProzent: 80,
    farbe: "orange",
    farbwert: null,
    archiviertAm: null,
    angelegtAm: 0,
    betriebId: "weber-demo",
    externId: null,
    externQuelle: null,
    importId: null,
    budget: [
      {
        art: "minuten",
        verbraucht: 2820,
        budget: 6000,
        rest: 3180,
        stufe: "ok",
      },
    ],
  },
  {
    projektId: "p3",
    kundeId: "k3",
    name: "Wartung Speicherblick",
    nummer: "A-2026-22",
    budgetMinuten: null,
    budgetCent: null,
    warnungProzent: 80,
    farbe: null,
    farbwert: null,
    archiviertAm: null,
    angelegtAm: 0,
    betriebId: "weber-demo",
    externId: null,
    externQuelle: null,
    importId: null,
    budget: [],
  },
] satisfies Daten<typeof ressourcen.projekte>["projekte"];

export const DEMO_TAETIGKEITEN = [
  {
    taetigkeitId: "fahrt",
    name: "Fahrt",
    abrechenbar: true,
    fest: true,
    archiviertAm: null,
    externId: null,
    externQuelle: null,
    importId: null,
  },
  {
    taetigkeitId: "t2",
    name: "Montage",
    abrechenbar: true,
    fest: false,
    archiviertAm: null,
    externId: null,
    externQuelle: null,
    importId: null,
  },
  {
    taetigkeitId: "t3",
    name: "Wartung",
    abrechenbar: true,
    fest: false,
    archiviertAm: null,
    externId: null,
    externQuelle: null,
    importId: null,
  },
] satisfies Daten<typeof ressourcen.taetigkeiten>["taetigkeiten"];
