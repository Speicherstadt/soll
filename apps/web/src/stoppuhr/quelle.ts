import { useQuery } from "@tanstack/solid-query";
import { createMemo, createSignal, onSettled } from "solid-js";
import {
  type Abgefragt,
  abfrage,
  aenderung,
  behalten,
  daten,
  schreiben,
} from "../abfragen/abfrage.ts";
import { alle, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { type Antwort, anfrage, api } from "../api.ts";
import type { Buchung, StoppuhrTag, Wahl } from "./typen.ts";

const PZ = "/api/v1/projektzeit";

/** How often the running booking counts on: its minutes change once a minute */
const TAKT_MS = 15_000;

/** How often the running booking's seconds count on: only the display reads them */
export const SEKUNDE_MS = 1_000;

/** A booking changes the stopwatch's days and the budgets of the orders */
const BUCHUNG_AENDERT = [
  alle(PFAD.stoppuhr),
  alle(PFAD.notizen),
  alle(PFAD.projekte),
  alle(PFAD.auswertung),
  alle(PFAD.auslastungGebucht),
];

/** Refusals that say the orders and activities on screen are out of date */
export const VERALTET = ["archiviert", "projekt_unbekannt", "taetigkeit_unbekannt"];
const AUSWAHL = [alle(PFAD.projekte), alle(PFAD.kunden), alle(PFAD.taetigkeiten)];

/** A day as the query keeps it, with the distance of the device's clock to the server's */
type Geladen = { antwort: Abgefragt<StoppuhrTag>; abstand: number };

/**
 * The stopwatch's day. The distance to the server's clock is taken when the server answers and stays
 * with the day: the day may be read from the cache hours later, or be kept through a failed load.
 */
export const stoppuhrStand = (tag: () => string | undefined) =>
  useQuery(() => {
    const r = ressourcen.stoppuhr({ tag: tag() });
    return {
      queryKey: r.schluessel,
      queryFn: async ({ client, queryKey }): Promise<Geladen> => {
        const neu = await anfrage(r);
        const vorher = client.getQueryData<Geladen>(queryKey);
        return {
          antwort: behalten(neu, vorher?.antwort),
          abstand: neu.ok ? neu.daten.jetzt - Date.now() : (vorher?.abstand ?? 0),
        };
      },
    };
  });

/**
 * The stopwatch's day (a query per day) with the orders, customers and activities to choose from,
 * and the server's clock: the device's may be wrong, so the app keeps only its distance to the
 * server's to count the running booking on. Read under `<Loading>`.
 */
export const stoppuhrQuelle = (tag: () => string | undefined) => {
  // what runs and was booked last comes with the day of now, so a chosen day that does not load
  // takes neither with it; without a chosen day both are one query
  const jetzig = stoppuhrStand(() => undefined);
  const stand = stoppuhrStand(tag);
  const projekte = abfrage(ressourcen.projekte);
  const kunden = abfrage(ressourcen.kunden);
  const taetigkeiten = abfrage(ressourcen.taetigkeiten);
  const notizen = abfrage(ressourcen.notizen);
  const [jetzt, setJetzt] = createSignal(Date.now());
  const [genau, setGenau] = createSignal(Date.now());
  const ansicht = createMemo(() => daten(stand.data.antwort) ?? null);
  const aktuell = createMemo(() => daten(jetzig.data.antwort) ?? null);
  const abstand = createMemo(() => jetzig.data.abstand);
  const mitServer = (geraet: number) => Math.max(geraet, aktuell()?.jetzt ?? 0);
  onSettled(() => {
    const takt = setInterval(() => setJetzt(Date.now() + abstand()), TAKT_MS);
    const sekunden = setInterval(() => setGenau(Date.now() + abstand()), SEKUNDE_MS);
    return () => {
      clearInterval(takt);
      clearInterval(sekunden);
    };
  });
  return {
    /** the day of now: the one of the running booking, else today */
    aktuell,
    /** the chosen day, else that of now; null when it did not load */
    ansicht,
    /** what adding a booking reads has answered; until then the read waits, so it belongs under `<Loading>` */
    geladen: () =>
      [stand.data, projekte.data, kunden.data, taetigkeiten.data].every(
        (antwort) => antwort !== undefined,
      ),
    /** the server's clock, at least the instant of the answer */
    jetzt: () => mitServer(jetzt()),
    /** the same before the first answer too, then by the device's clock: nothing waits */
    jetztVorab: () => (jetzig.isPending ? jetzt() : mitServer(jetzt())),
    /** the server's clock to the second, for the display of the running time only */
    jetztGenau: () => mitServer(genau()),
    projekte: () => daten(projekte.data)?.projekte ?? [],
    kunden: () => daten(kunden.data)?.kunden ?? [],
    taetigkeiten: () => daten(taetigkeiten.data)?.taetigkeiten ?? [],
    /** the person's earlier notes; until they are there the note is typed as ever, nothing waits */
    notizen: () => (notizen.isPending ? [] : (daten(notizen.data)?.notizen ?? [])),
    fehler: () => !jetzig.data.antwort.ok || !projekte.data.ok || !taetigkeiten.data.ok,
  };
};

export type StoppuhrQuelle = ReturnType<typeof stoppuhrQuelle>;

/** The booking a stop ended; null when it had no minute yet, so nothing is booked */
export type Gestoppt = { beendet: Buchung | null };

/** A booking's fields as the dialog sends them */
export type BuchungFelder = Wahl & { beginn: number; ende?: number; notiz: string };

/**
 * The writes of the stopwatch: start (a switch while one runs), stop, change, add and remove; the
 * day and the budgets load again after each, and a refusal comes back as the answer
 */
export const stoppuhrAktionen = () => {
  const senden = aenderung<() => Promise<Antwort<unknown>>>(
    (auftrag) => auftrag(),
    (_, antwort) => {
      if (antwort.ok) return BUCHUNG_AENDERT;
      return VERALTET.includes(antwort.fehler) ? AUSWAHL : [];
    },
    { immer: true },
  );
  const stoppen = aenderung<Record<never, never>, Gestoppt>(
    (body) => api(`${PZ}/stoppuhr/stopp`, { body }) as Promise<Antwort<Gestoppt>>,
    // refused because none runs any more (stopped on another device): what is shown is out of date
    (_, antwort) => (antwort.ok || antwort.fehler === "laeuft_nicht" ? BUCHUNG_AENDERT : []),
    { immer: true },
  );
  // the note of the running booking on its own, so saving it while a button is pressed does not
  // disable the buttons (`arbeitet`): a press that began before the field lost its focus would be lost
  const notizSenden = schreiben(() => BUCHUNG_AENDERT);
  return {
    arbeitet: () => senden.isPending || stoppen.isPending,
    starten: (wahl: Wahl, notiz = "") =>
      senden.mutate(() =>
        api(`${PZ}/stoppuhr/start`, { body: notiz === "" ? wahl : { ...wahl, notiz } }),
      ),
    stoppen: () => stoppen.mutate({}),
    aendern: (buchungId: string, felder: Partial<BuchungFelder>) =>
      senden.mutate(() => api(`${PZ}/buchungen/${buchungId}`, { method: "PATCH", body: felder })),
    notizAendern: (buchungId: string, notiz: string) =>
      notizSenden.mutate(() =>
        api(`${PZ}/buchungen/${buchungId}`, { method: "PATCH", body: { notiz } }),
      ),
    nachtragen: (felder: BuchungFelder) =>
      senden.mutate(() => api(`${PZ}/buchungen`, { body: felder })),
    entfernen: (buchungId: string) =>
      senden.mutate(() => api(`${PZ}/buchungen/${buchungId}`, { method: "DELETE" })),
  };
};

export type StoppuhrAktionen = ReturnType<typeof stoppuhrAktionen>;
