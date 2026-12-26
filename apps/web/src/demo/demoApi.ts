import {
  arbeitstage,
  aufMinute,
  monatVon,
  plusTage,
  type Stempelart,
  tagesstand,
  wochenbeginn,
} from "@soll/arbeitszeit";
import { type Daten, PFAD, type ressourcen } from "../abfragen/schluessel.ts";
import type { Antwort } from "../api.ts";
import { demoAuswertung, demoGebucht } from "./demoAuswertung.ts";
import { demoBereichGet } from "./demoBereiche.ts";
import {
  DEMO_KUNDEN,
  DEMO_MODELLE,
  DEMO_PERSONEN,
  DEMO_PROJEKTE,
  DEMO_TAETIGKEITEN,
  demoStartzustand,
  heuteTag,
} from "./demoDaten.ts";
import { demoDienstplanGet, demoDienstplanWrite } from "./demoDienstplan.ts";
import { demoAbschliessen, demoHeute, demoUebersicht } from "./demoMonat.ts";
import { demoPasskeys, demoPasskeyWrite } from "./demoPasskeys.ts";
import { demoStoppuhr } from "./demoStoppuhr.ts";

const zustand = demoStartzustand();

/** The resources of the app: each answer of the demo has the type the server answers with */
type R = typeof ressourcen;

const ok = <T>(daten: T, status = 200): Antwort<T> => ({ ok: true, status, daten });

const tagDaten = (tag: string): Daten<R["tag"]> => {
  const jetzt = Date.now();
  const umfeld = zustand.stempelungen;
  const stand = tagesstand(umfeld, jetzt, tag);
  return {
    tag,
    jetzt,
    nutzerId: zustand.betrieb.nutzerId,
    name: "Jonas Weber",
    sollMinuten: 468,
    feiertag: null,
    gutschriftMinuten: 0,
    pausenabzug: false,
    luecken: [],
    aenderungen: [],
    umfeld,
    stempelungen: zustand.stempelungen,
    stand: stand.ok
      ? stand.wert
      : {
          tag,
          zustand: "aus",
          seit: null,
          istMinuten: 0,
          pausenMinuten: 0,
          pausenabzugMinuten: 0,
          beginn: null,
          ende: null,
          befunde: [],
          ausblick: null,
          nichtHinterlegt: false,
        },
  };
};

const MONAT_MUSTER: readonly [string, number, string, string, string, string][] = [
  ["01", 468, "07:05", "12:00", "12:32", "15:18"],
  ["02", 468, "07:01", "12:00", "12:34", "15:24"],
  ["05", 468, "07:10", "12:05", "12:38", "15:52"],
  ["06", 468, "06:55", "12:00", "12:30", "15:35"],
  ["07", 468, "07:15", "12:00", "12:30", "14:55"],
  ["08", 468, "07:02", "12:00", "12:35", "15:40"],
  ["09", 468, "07:00", "12:10", "12:40", "15:20"],
  ["12", 468, "07:08", "12:00", "12:30", "16:05"],
  ["13", 468, "07:04", "12:00", "12:32", "15:22"],
  ["14", 468, "07:12", "12:00", "12:30", "14:48"],
  ["15", 468, "06:58", "12:00", "12:30", "15:30"],
  ["16", 468, "07:05", "12:00", "12:35", "15:45"],
  ["19", 468, "07:00", "12:00", "12:30", "15:12"],
  ["20", 468, "07:10", "12:05", "12:35", "15:55"],
  ["21", 468, "07:00", "12:00", "12:30", "15:08"],
  ["22", 468, "07:03", "12:00", "12:32", "15:28"],
  ["23", 468, "06:55", "12:00", "12:30", "15:42"],
  ["26", 468, "07:06", "12:00", "12:30", "15:19"],
];

const monatDaten = (monat: string): Daten<R["monat"]> => ({
  monat,
  nutzerId: zustand.betrieb.nutzerId,
  name: "Jonas Weber",
  eigen: true,
  vorbei: false,
  abschliessbarAb: null,
  offeneTage: [],
  geaenderteTage: [],
  bestaetigung: null,
  abschluss: null,
  ausgesondert: null,
  tageswerte: MONAT_MUSTER.map(([tag, sollMinuten]) => ({
    tag: `${monat}-${tag}`,
    sollMinuten,
    feiertag: null,
    gutschriftMinuten: 0,
  })),
  inhalt: {
    fassung: 1,
    nutzerId: zustand.betrieb.nutzerId,
    monat,
    summen: {
      sollMinuten: 8424,
      gearbeitetMinuten: 8612,
      gutschriftMinuten: 0,
      istMinuten: 8612,
      saldoMinuten: 188,
    },
    nichtHinterlegt: [],
    befunde: [],
    tage: MONAT_MUSTER.map(([tag, modellMinuten, k, pa, pe, g]) => ({
      tag: `${monat}-${tag}`,
      modellMinuten,
      stempel: [
        ["kommen", Date.parse(`${monat}-${tag}T${k}:00+01:00`)],
        ["pause_beginn", Date.parse(`${monat}-${tag}T${pa}:00+01:00`)],
        ["pause_ende", Date.parse(`${monat}-${tag}T${pe}:00+01:00`)],
        ["gehen", Date.parse(`${monat}-${tag}T${g}:00+01:00`)],
      ],
    })),
    gegeneintraege: [],
    startsalden: [],
  },
});

/** The week of the demo from the days of its months, each weekday with the model's 7:48 */
const wocheDaten = (tag: string): Daten<R["arbeitswoche"]> => {
  const montag = wochenbeginn(tag);
  const tage = Array.from({ length: 7 }, (_, index) => plusTage(montag, index));
  const aufzeichnungen = tage.map(
    (t) =>
      monatDaten(monatVon(t)).inhalt.tage.find((a) => a.tag === t) ?? {
        tag: t,
        modellMinuten: null,
        stempel: [],
      },
  );
  const gelesen = arbeitstage(
    aufzeichnungen.flatMap((a) => a.stempel.map(([art, zeitpunkt]) => ({ art, zeitpunkt }))),
    Date.now(),
  );
  const istMinuten = (gelesen.ok ? gelesen.wert : []).reduce((s, t) => s + t.arbeitsMinuten, 0);
  const sollMinuten = 5 * 468;
  return {
    montag,
    nutzerId: zustand.betrieb.nutzerId,
    name: "Jonas Weber",
    aufzeichnungen,
    befunde: [],
    tage: tage.map((t, index) => ({
      tag: t,
      sollMinuten: index < 5 ? 468 : 0,
      feiertag: null,
      gutschriftMinuten: 0,
    })),
    summen: { sollMinuten, istMinuten, saldoMinuten: istMinuten - sollMinuten },
    nichtHinterlegt: [],
    geaenderteTage: [],
  };
};

const getProjektzeitAntwort = (pfad: string, query: URLSearchParams): unknown => {
  if (pfad === "/api/v1/projektzeit/kunden")
    return { kunden: DEMO_KUNDEN } satisfies Daten<R["kunden"]>;
  if (pfad === "/api/v1/projektzeit/projekte")
    return { projekte: DEMO_PROJEKTE } satisfies Daten<R["projekte"]>;
  if (pfad === "/api/v1/projektzeit/taetigkeiten")
    return { taetigkeiten: DEMO_TAETIGKEITEN } satisfies Daten<R["taetigkeiten"]>;
  if (pfad === "/api/v1/projektzeit/saetze") return { saetze: [] } satisfies Daten<R["saetze"]>;
  if (pfad === "/api/v1/projektzeit/saetze/personen")
    return { personen: [] } satisfies Daten<R["satzPersonen"]>;
  if (pfad === "/api/v1/projektzeit/stoppuhr") return demoStoppuhr(zustand, query);
  if (pfad === "/api/v1/projektzeit/auswertung")
    return demoAuswertung(query, zustand.stoppuhr.buchungen);
  if (pfad === "/api/v1/projektzeit/auslastung/gebucht")
    return demoGebucht(query, zustand.stoppuhr.buchungen);
  if (pfad === "/api/v1/projektzeit/stoppuhr/notizen")
    return {
      notizen: zustand.stoppuhr.buchungen
        .filter((buchung) => buchung.notiz !== "")
        .map(({ notiz, projektId }) => ({ notiz, projektId })),
    } satisfies Daten<R["notizen"]>;
  if (pfad === "/api/v1/projektzeit/stundennachweise")
    return { nachweise: [] } satisfies Daten<R["nachweise"]>;
  if (pfad === "/api/v1/projektzeit/stundennachweise/vorschau") {
    const params = Object.fromEntries(query);
    const projekt = DEMO_PROJEKTE.find((p) => p.projektId === params.projektId) ?? DEMO_PROJEKTE[0];
    const kunde = DEMO_KUNDEN.find((k) => k.kundeId === projekt?.kundeId) ?? DEMO_KUNDEN[0];
    const start = params.von ?? heuteTag();
    const ende = params.bis ?? heuteTag();
    return {
      kunde: { name: kunde?.name ?? "Kunde", nummer: kunde?.nummer ?? "" },
      auftrag: { name: projekt?.name ?? "Auftrag", nummer: projekt?.nummer ?? "" },
      von: start,
      bis: ende,
      zeilen: [],
      summeMinuten: 0,
      stand: "demo-stand",
    } satisfies Daten<R["nachweisVorschau"]>;
  }
  return undefined;
};

const getBereichAntwort = (pfad: string, query: URLSearchParams): unknown => {
  const dienstplan = demoDienstplanGet(pfad, query, heuteTag());
  if (dienstplan !== undefined) return dienstplan;
  const projektzeit = getProjektzeitAntwort(pfad, query);
  if (projektzeit !== undefined) return projektzeit;
  const bereich = demoBereichGet(pfad, query);
  if (bereich !== undefined) return bereich;
  if (pfad === PFAD.passkeys) return demoPasskeys();
  if (pfad === "/api/v1/betrieb/pruefung") return zustand.pruefung satisfies Daten<R["pruefung"]>;
  return {};
};

const getAntwort = (pfad: string, query: URLSearchParams): unknown => {
  if (pfad === "/api/v1/betrieb") return zustand.betrieb;
  if (pfad === "/api/v1/arbeitszeit/personen")
    return { personen: DEMO_PERSONEN } satisfies Daten<R["personen"]>;
  if (pfad === "/api/v1/arbeitszeit/modelle")
    return { modelle: DEMO_MODELLE } satisfies Daten<R["modelle"]>;
  if (pfad === "/api/v1/arbeitszeit/sollquellen")
    return { quellen: [], fruehestens: null } satisfies Daten<R["sollquellen"]>;
  if (pfad === "/api/v1/arbeitszeit/heute") return demoHeute();
  if (pfad === "/api/v1/arbeitszeit/tag") return tagDaten(query.get("datum") ?? heuteTag());
  if (pfad === "/api/v1/arbeitszeit/monat") return monatDaten(query.get("monat") ?? "2026-11");
  if (pfad === "/api/v1/arbeitszeit/monat/uebersicht")
    return demoUebersicht(query.get("monat") ?? "2026-11");
  if (pfad === "/api/v1/arbeitszeit/woche") return wocheDaten(query.get("tag") ?? heuteTag());
  if (pfad === "/api/v1/arbeitszeit/abwesenheiten")
    return {
      nutzerId: "jonas",
      name: "Jonas Weber",
      jahr: 2026,
      heute: heuteTag(),
      bescheinigungAbTag: zustand.bescheinigungAbTag,
      urlaub: {
        jahr: 2026,
        anspruchHalbtage: 56,
        genommenHalbtage: 10,
        beantragtHalbtage: 0,
        restHalbtage: 46,
      },
      kinderkrank: {
        ok: true,
        wert: {
          jahr: 2026,
          jeKind: {},
          gesamt: 0,
          anspruchJeKind: 15,
          hoechstens: 35,
          befunde: [],
        },
      },
      rechte: { freigeben: true, gesundheit: true, einstellen: true },
      abwesenheiten: zustand.abwesenheiten,
    } satisfies Daten<R["abwesenheiten"]>;
  if (pfad === "/api/v1/arbeitszeit/abwesenheiten/offen")
    return { antraege: [], erinnerungen: [] } satisfies Daten<R["abwesenheitenOffen"]>;
  return getBereichAntwort(pfad, query);
};

const schreiben = (pfad: string, body: Record<string, unknown>, methode: string): unknown => {
  if (pfad === "/api/v1/arbeitszeit/stempelungen" || pfad === "/api/v1/arbeitszeit/stempel") {
    const art = (body.art as Stempelart) ?? "kommen";
    zustand.stempelungen = [
      ...zustand.stempelungen,
      {
        stempelId: `s-${Date.now()}`,
        nutzerId: "jonas",
        art,
        zeitpunkt: Date.now(),
        geraetZeitpunkt: null,
        quelle: "app",
        offline: false,
        nummer: null,
        korrigiert: false,
      },
    ];
    return { ok: true };
  }
  if (pfad === "/api/v1/arbeitszeit/monat/abschliessen" && body.gesammelt)
    return demoAbschliessen(body);
  if (pfad === "/api/v1/betrieb/module") {
    zustand.betrieb = {
      ...zustand.betrieb,
      module: { ...zustand.betrieb.module, ...(body as Partial<typeof zustand.betrieb.module>) },
    };
    return zustand.betrieb;
  }
  if (pfad === "/api/v1/betrieb/pruefung") {
    zustand.pruefung = { ...zustand.pruefung, ...(body as typeof zustand.pruefung) };
    return zustand.pruefung;
  }
  if (pfad === "/api/v1/projektzeit/stoppuhr/start") {
    zustand.stoppuhr.laufend = {
      buchungId: `b-${Date.now()}`,
      nutzerId: "jonas",
      projektId: body.projektId ? String(body.projektId) : null,
      taetigkeitId: String(body.taetigkeitId ?? "fahrt"),
      beginn: aufMinute(Date.now()),
      ende: null,
      tag: heuteTag(),
      notiz: String(body.notiz ?? ""),
      abgerechnetAm: null,
      minuten: 0,
      kommen: null,
      externId: null,
      externQuelle: null,
      importId: null,
    };
    return { ok: true };
  }
  if (pfad === "/api/v1/projektzeit/stoppuhr/stopp" && zustand.stoppuhr.laufend) {
    const { laufend } = zustand.stoppuhr;
    const ende = aufMinute(Date.now());
    const minuten = (ende - laufend.beginn) / 60_000;
    // as the server: a booking without a minute yet is not booked
    const beendet = minuten > 0 ? { ...laufend, ende, minuten } : null;
    if (beendet) zustand.stoppuhr.buchungen = [beendet, ...zustand.stoppuhr.buchungen];
    zustand.stoppuhr.laufend = null;
    return { beendet };
  }
  const dienstplan = demoDienstplanWrite(pfad, body, methode);
  if (dienstplan !== undefined) return dienstplan;
  demoPasskeyWrite(pfad, body, methode);
  return { ok: true };
};

/** Answers a call of the API in the demo, as `api()` answers it: of no type yet */
export const demoAntwort = async (
  roherPfad: string,
  init: { method?: string; body?: unknown } = {},
): Promise<Antwort<unknown>> => {
  const [pfad, queryText = ""] = roherPfad.split("?");
  const query = new URLSearchParams(queryText);
  const methode = init.method ?? (init.body === undefined ? "GET" : "POST");
  if (methode === "GET") return ok(getAntwort(pfad ?? "", query));
  const body = (init.body && typeof init.body === "object" ? init.body : {}) as Record<
    string,
    unknown
  >;
  return ok(schreiben(pfad ?? "", body, methode));
};
