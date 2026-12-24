import type { Daten, ressourcen } from "../abfragen/schluessel.ts";
import { demoAuswertung, demoGebucht } from "./demoAuswertung.ts";
import { DEMO_PERSONEN, heuteTag } from "./demoDaten.ts";

/** The resources of the app: each answer of the demo has the type the server answers with */
type R = typeof ressourcen;

const auslastungTeam = (query: URLSearchParams): Daten<R["auslastung"]> => ({
  monat: query.get("monat") ?? "2026-10",
  jePersonSeit: null,
  team: {
    art: "team",
    personen: 5,
    anwesendMinuten: 35044,
    abrechenbarMinuten: 17677,
    internMinuten: 2640,
    ohneBuchungMinuten: 14727,
    abrechenbarProzent: 50,
  },
});

const auslastungPersonen = (query: URLSearchParams): Daten<R["auslastungPersonen"]> => ({
  monat: query.get("monat") ?? "2026-10",
  jePersonSeit: null,
  personen: [
    {
      nutzerId: "jonas",
      name: "Jonas Weber",
      anwesendMinuten: 9360,
      abrechenbarMinuten: 6840,
      internMinuten: 1080,
      ohneBuchungMinuten: 1440,
      abrechenbarProzent: 73,
    },
    {
      nutzerId: "miriam",
      name: "Miriam Koch",
      anwesendMinuten: 8940,
      abrechenbarMinuten: 5940,
      internMinuten: 1320,
      ohneBuchungMinuten: 1680,
      abrechenbarProzent: 66,
    },
    {
      nutzerId: "tarek",
      name: "Tarek Al-Mansour",
      anwesendMinuten: 9120,
      abrechenbarMinuten: 4897,
      internMinuten: 960,
      ohneBuchungMinuten: 3263,
      abrechenbarProzent: 54,
    },
  ],
});

const erinnerungen = (): Daten<R["erinnerungen"]> => ({
  vapidSchluessel: "",
  wuensche: { ausstempeln: true, pause: true, monat: true, mail: true },
  regeln: { gehenMinuten: 1200, pauseVorlauf: 15, monatTag: 3 },
  mail: true,
  geraete: 0,
});

const datev = (): Daten<R["datev"]> => ({
  beraterNr: "12345",
  mandantenNr: "67890",
  lohnarten: {},
  // every item the export knows, as the server lists them (packages/export, POSTENARTEN)
  postenarten: [
    "stunden",
    "minijob",
    "feiertag",
    "urlaub",
    "krank",
    "kind_krank",
    "sonderurlaub",
    "ueberstunden",
    "nacht_steuerfrei",
    "nacht_steuerpflichtig",
    "sonntag_steuerfrei",
    "sonntag_steuerpflichtig",
    "feiertag_steuerfrei",
    "feiertag_steuerpflichtig",
  ],
  personen: DEMO_PERSONEN.map((p, i) => ({
    nutzerId: p.nutzerId,
    name: p.name,
    personalnummer: String(100 + i),
  })),
});

const standorte = (): Daten<R["standorte"]> => ({
  standorte: [
    {
      standortId: "st1",
      betriebId: "weber-demo",
      name: "Hamburg",
      adresse: "",
      land: "HH",
      regionen: [],
      angelegtAm: 0,
    },
  ],
});

const team = (): Daten<R["abwesenheitenTeam"]> => ({
  von: "2026-11-25",
  bis: "2026-12-22",
  standortId: "st1",
  feiertage: [],
  abwesenheiten: [
    {
      abwesenheitId: "t-1",
      nutzerId: "miriam",
      name: "Miriam Koch",
      art: "abwesend",
      von: "2026-11-30",
      bis: "2026-12-04",
      ersterHalb: false,
      letzterHalb: false,
      stornierbar: true,
    },
    {
      abwesenheitId: "t-2",
      nutzerId: "tarek",
      name: "Tarek Al-Mansour",
      art: "abwesend",
      von: "2026-12-10",
      bis: "2026-12-11",
      ersterHalb: false,
      letzterHalb: true,
      stornierbar: true,
    },
  ],
});

/** A month's overtime: what it added, the changes by hand, the balance after it */
const monatsSaldo = (monat: string, differenzMinuten: number, saldoMinuten: number) => ({
  monat,
  differenzMinuten,
  anpassungMinuten: 0,
  saldoMinuten,
});

const konten = (query: URLSearchParams): Daten<R["konten"]> => ({
  nutzerId: query.get("nutzerId") ?? "jonas",
  name: "Jonas Weber",
  heute: heuteTag(),
  urlaub: {
    ok: true,
    restHalbtage: 40,
    geplantHalbtage: 6,
    startJahr: 2026,
    toepfe: [
      {
        jahr: 2026,
        anspruchHalbtage: 56,
        genommenHalbtage: 10,
        verfallenHalbtage: 0,
        restHalbtage: 40,
        verfallstag: "2027-03-31",
        hinweisBis: "2026-12-31",
        hinweis: null,
        verfaelltAm: null,
      },
    ],
    befunde: [],
  },
  ueberstunden: {
    ok: true,
    saldoMinuten: 215,
    verlauf: [
      monatsSaldo("2026-06", 45, 45),
      monatsSaldo("2026-07", 75, 120),
      monatsSaldo("2026-08", -25, 95),
      monatsSaldo("2026-09", 70, 165),
      monatsSaldo("2026-10", 25, 190),
      monatsSaldo("2026-11", 25, 215),
    ],
    luecken: [],
  },
  hinweise: [],
  anpassungen: [],
  rechte: { pflegen: true },
});

/** The demo's answers of the areas that keep no state while the demo runs, by path */
const ANTWORTEN: Record<string, (query: URLSearchParams) => unknown> = {
  "/api/v1/projektzeit/auslastung": auslastungTeam,
  "/api/v1/projektzeit/auslastung/personen": auslastungPersonen,
  "/api/v1/projektzeit/auslastung/gebucht": demoGebucht,
  "/api/v1/projektzeit/auswertung": demoAuswertung,
  "/api/v1/projektzeit/haben/zugang": () => ({ zugang: null }) satisfies Daten<R["habenZugang"]>,
  "/api/v1/arbeitszeit/erinnerungen": erinnerungen,
  "/api/v1/arbeitszeit/datev": datev,
  "/api/v1/terminal/geraete": () => ({ terminals: [] }) satisfies Daten<R["terminalGeraete"]>,
  "/api/v1/terminal/personen": () => ({ personen: [] }) satisfies Daten<R["terminalPersonen"]>,
  "/api/v1/terminal/karten": () => ({ karten: [] }) satisfies Daten<R["terminalKarten"]>,
  "/api/v1/zugaenge": () => ({ zugaenge: [] }) satisfies Daten<R["zugaenge"]>,
  "/api/v1/standorte": standorte,
  "/api/v1/arbeitszeit/abwesenheiten/team": team,
  "/api/v1/arbeitszeit/konten": konten,
};

/** The answer of the demo to a GET of such an area; nothing for another path */
export const demoBereichGet = (pfad: string, query: URLSearchParams): unknown =>
  Object.hasOwn(ANTWORTEN, pfad) ? ANTWORTEN[pfad]?.(query) : undefined;
