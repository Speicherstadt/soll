import { createSignal } from "solid-js";
import type { betriebRouten } from "../../../server/src/routes/betrieb.ts";
import { abfrageCache } from "../abfragen/client.ts";
import { type Antwort, anfrage, api, route } from "../api.ts";
import { KURZE_FRIST_MS, mitFrist } from "../frist.ts";
import { ALLE_MODULE } from "../rahmen/module.ts";
import { type AbmeldenErgebnis, abmeldenAblauf } from "./abmelden.ts";
import type { Betrieb, Zustand } from "./ziel.ts";

/**
 * The person and business of this browser: asked of the server once, again after signing in, setting
 * up or switching modules. The business as last seen stays on the device (a convenience for opening
 * the app offline), never what the server decides: every route checks the session there again.
 */
const SCHLUESSEL = "soll.betrieb";

const ablage = (): Storage | undefined => {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
};

const gemerkt = (): Betrieb | null => {
  try {
    return JSON.parse(ablage()?.getItem(SCHLUESSEL) ?? "null") as Betrieb | null;
  } catch {
    return null;
  }
};

const merken = (betrieb: Betrieb | null): void => {
  try {
    if (betrieb) ablage()?.setItem(SCHLUESSEL, JSON.stringify(betrieb));
    else ablage()?.removeItem(SCHLUESSEL);
  } catch {
    // storage blocked: the app asks the server next time
  }
};

const [zustand, setZustand] = createSignal<Zustand>({ art: "offline", betrieb: gemerkt() });

export const sitzung = zustand;

/** Whose data the app shows: the person in a business, or nobody */
const person = (z: Zustand): string =>
  (z.art === "bereit" || z.art === "offline") && z.betrieb
    ? `${z.betrieb.betriebId}/${z.betrieb.nutzerId}`
    : "";

/**
 * The cached answers belong to one person in one business: another one (signed out, another
 * account, another business) never sees them, not even for the moment a page loads again
 */
const setze = (neu: Zustand): void => {
  if (person(neu) !== person(zustand())) abfrageCache.clear();
  setZustand(neu);
};

/** The modules whose areas the navigation shows */
export const aktuelleModule = () => {
  const z = zustand();
  return z.art === "bereit"
    ? z.betrieb.module
    : z.art === "offline"
      ? (z.betrieb?.module ?? ALLE_MODULE)
      : ALLE_MODULE;
};

export const aktuellerBetrieb = (): Betrieb | null => {
  const z = zustand();
  return z.art === "bereit" || z.art === "offline" ? z.betrieb : null;
};

/**
 * A member signing in has no business chosen yet (Better Auth leaves it empty): the first business of
 * the account becomes the active one
 */
const ersterBetriebAktiv = async (): Promise<boolean> => {
  const liste = await api("/api/auth/organization/list");
  const erster = liste.ok ? ersteId(liste.daten) : undefined;
  if (erster === undefined) return false;
  return (await api("/api/auth/organization/set-active", { body: { organizationId: erster } })).ok;
};

/**
 * The id of the first business in Better Auth's list. Better Auth answers outside the routes of Soll,
 * with no type to bind it to: its answer is read as it comes.
 */
const ersteId = (daten: unknown): string | undefined => {
  const erster: unknown = Array.isArray(daten) ? daten[0] : undefined;
  return typeof erster === "object" &&
    erster !== null &&
    "id" in erster &&
    typeof erster.id === "string"
    ? erster.id
    : undefined;
};

const BETRIEB = route<typeof betriebRouten, "/">("/api/v1/betrieb");

/** What an answer of the server says about the session; no answer leaves the business kept here */
const deuten = async (antwort: Antwort<Betrieb>, nochmal = true): Promise<Zustand> => {
  if (antwort.ok) return { art: "bereit", betrieb: antwort.daten };
  if (antwort.status === 401) return { art: "abgemeldet" };
  if (antwort.status === 403 && ["kein_betrieb", "kein_mitglied"].includes(antwort.fehler)) {
    return nochmal && (await ersterBetriebAktiv())
      ? deuten(await anfrage(BETRIEB), false)
      : { art: "ohne_betrieb" };
  }
  return { art: "offline", betrieb: gemerkt() };
};

let laufend: Promise<Zustand> | null = null;

// let: main.tsx sets it once the router exists
let nichtMehrOffen: () => void = () => undefined;

/**
 * What to do when an answer that came late says that nobody is signed in here (or in no business):
 * the page was opened with the business kept on the device, so the router has to choose anew
 */
export const beiSpaeterAbsage = (tun: () => void): void => {
  nichtMehrOffen = tun;
};

const uebernehmen = (neu: Zustand): void => {
  setze(neu);
  if (neu.art !== "offline") merken(neu.art === "bereit" ? neu.betrieb : null);
};

/**
 * Asks for the session and takes the answer, unless it was asked again since: an older answer was
 * read before what changed. With a business kept on the device (`kurz`) the app opens with it on a
 * network that hangs, and the answer that comes after all is taken then.
 */
const fragen = (kurz: boolean): Promise<Zustand> => {
  const frage = anfrage(BETRIEB);
  const spaetNoch = async () => {
    const neu = await deuten(await frage);
    if (neu.art === "offline" || laufend !== diese) return;
    laufend = Promise.resolve(neu);
    uebernehmen(neu);
    if (neu.art !== "bereit") nichtMehrOffen();
  };
  const diese: Promise<Zustand> = (kurz ? mitFrist(frage, KURZE_FRIST_MS) : frage)
    .then((antwort) => deuten(antwort))
    .then((neu) => {
      if (laufend !== diese) return laufend ?? neu;
      uebernehmen(neu);
      if (kurz && neu.art === "offline") void spaetNoch();
      return neu;
    });
  laufend = diese;
  return diese;
};

/** The session, asked of the server once per page load */
export const sitzungLaden = (): Promise<Zustand> => laufend ?? fragen(gemerkt() !== null);

/**
 * Asks the server again, after signing in or out, setting up or switching modules. It waits for the
 * answer: the business kept on the device may be that of the person before.
 */
export const sitzungNeu = (): Promise<Zustand> => fragen(false);

/**
 * The server ended the session: what this device stored of the business goes now, whatever the
 * next question to the server brings, so the next person here never sees it, not even offline
 */
export const abgemeldet = (): void => {
  merken(null);
  const neu: Zustand = { art: "abgemeldet" };
  setze(neu);
  laufend = Promise.resolve(neu);
};

/** Signs out via Better Auth with network/retry safety shared by Settings and Sidebar */
export const abmeldenAusfuehren = (): Promise<AbmeldenErgebnis> =>
  abmeldenAblauf({
    senden: () => api("/api/auth/sign-out", { body: {} }),
    loeschen: abgemeldet,
    pruefen: sitzungNeu,
  });
