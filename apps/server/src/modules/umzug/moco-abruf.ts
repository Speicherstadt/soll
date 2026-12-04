import type { Tag } from "@soll/arbeitszeit";
import { MAX_DATENSAETZE, type MocoAbzug } from "@soll/import";
import { type KimaiFehler, KOPFWERT, statusFehler } from "./kimai-abruf.ts";
import type { Holen, VerbindungsFehler } from "./kimai-holen.ts";

/*
 * The fetch from MOCO's API v1 after its OpenAPI document (docs.mocoapp.com/api/docs/v1.yaml,
 * "MOCO API v1 (beta)"): `https://{account}.mocoapp.com/api/v1`, the key as
 * `Authorization: Token token=…`, 100 records a page and the next page in the `Link` header
 * (rel="next"). Users with the archived ones, presences of the period, schedules of the period
 * without public holidays (absence_code 2, Soll keeps its own). The host is always a subdomain of
 * mocoapp.com, never one the owner types in full; the key goes with this one fetch and is kept
 * nowhere (docs/plan.md, "API-Zugang eines Werkzeugs"). One request after the other, no retry.
 */

/** Where MOCO's API is; `{domain}` is the account's subdomain. Tests point it at a stand-in */
export const MOCO_API = "https://{domain}.mocoapp.com";

/** MOCO allows 120 requests in 2 minutes (OpenAPI, "Rate Limiting"): one a second at most */
export const MOCO_PAUSE_MS = 1000;

/** `pauseMs` between two requests; MOCO_PAUSE_MS when missing, 0 only against a stand-in */
export type MocoDeps = { holen: Holen; basis: string; pauseMs?: number };
export type MocoZugang = { domain: string; schluessel: string };
type Ergebnis<T> = { ok: true; wert: T } | ({ ok: false } & KimaiFehler);

/** The whole fetch: 20,000 records are 200 pages, a second apart, and their answers */
const GESAMT_MS = 10 * 60_000;
/** A subdomain: what DNS allows for one label */
const SUBDOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** The subdomain of what the owner typed: "firma", "firma.mocoapp.com" or its whole address */
export const mocoDomain = (eingabe: string): string | null => {
  const text = eingabe
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/\.mocoapp\.com$/, "");
  return SUBDOMAIN.test(text) ? text : null;
};

/** The next page of MOCO's `Link` header, if it stays on the first page's origin and path */
const naechste = (
  link: string | null,
  erste: URL,
  gesehen: Set<string>,
): URL | null | "ungueltig" => {
  const href = link?.split(",").find((teil) => /;\s*rel="?next"?/.test(teil));
  if (href === undefined) return null;
  const roh = /<([^>]*)>/.exec(href)?.[1];
  const url = roh !== undefined && URL.canParse(roh, erste) ? new URL(roh, erste) : null;
  if (url === null || url.origin !== erste.origin || url.pathname !== erste.pathname)
    return "ungueltig";
  return gesehen.has(url.href) ? "ungueltig" : url;
};

const alsFehler = (grund: VerbindungsFehler) =>
  ({ ok: false, grund: grund === "zu_gross" ? "antwort_zu_gross" : grund }) as const;

type Kontext = {
  deps: MocoDeps;
  basis: string;
  kopf: Record<string, string>;
  frist: number;
  /** whether a request was sent already: the pause comes between two, not before the first */
  gesendet: boolean;
};

const warten = (ms: number) => new Promise((fertig) => setTimeout(fertig, ms));

/** Every record of a list, page by page; `bisher` counts the records of the lists before */
const liste = async (
  k: Kontext,
  pfad: string,
  abfrage: Record<string, string>,
  bisher: number,
): Promise<Ergebnis<unknown[]>> => {
  const erste = new URL(`/api/v1${pfad}`, k.basis);
  for (const [name, wert] of Object.entries(abfrage)) erste.searchParams.set(name, wert);
  const gesehen = new Set<string>();
  const saetze: unknown[] = [];
  for (let url: URL | null = erste; url !== null; ) {
    if (Date.now() > k.frist) return { ok: false, grund: "nicht_erreichbar" };
    gesehen.add(url.href);
    if (k.gesendet) await warten(k.deps.pauseMs ?? MOCO_PAUSE_MS);
    k.gesendet = true;
    const abgerufen = await k.deps.holen(url, k.kopf, k.deps.basis === MOCO_API);
    if (!abgerufen.ok) return alsFehler(abgerufen.grund);
    const fehler = statusFehler(abgerufen.wert);
    if (fehler) return { ok: false, ...fehler };
    let seite: unknown;
    try {
      seite = JSON.parse(abgerufen.wert.text);
    } catch {
      return { ok: false, grund: "antwort_ungueltig" };
    }
    if (!Array.isArray(seite)) return { ok: false, grund: "antwort_ungueltig" };
    saetze.push(...seite);
    if (bisher + saetze.length > MAX_DATENSAETZE) return { ok: false, grund: "zu_viele" };
    const weiter =
      seite.length === 0 ? null : naechste(abgerufen.wert.kopf("link"), erste, gesehen);
    if (weiter === "ungueltig") return { ok: false, grund: "antwort_ungueltig" };
    url = weiter;
  }
  return { ok: true, wert: saetze };
};

/** Users, presences and absences of the period */
export const mocoAbrufen = async (
  deps: MocoDeps,
  zugang: MocoZugang,
  zeitraum: { von: Tag; bis: Tag },
): Promise<Ergebnis<MocoAbzug>> => {
  const domain = mocoDomain(zugang.domain);
  if (domain === null) return { ok: false, grund: "adresse_ungueltig" };
  if (!KOPFWERT.test(zugang.schluessel)) return { ok: false, grund: "zugang_ungueltig" };
  const k: Kontext = {
    deps,
    basis: deps.basis.replace("{domain}", domain),
    kopf: {
      Accept: "application/json",
      "User-Agent": "Soll",
      Authorization: `Token token=${zugang.schluessel}`,
    },
    frist: Date.now() + GESAMT_MS,
    gesendet: false,
  };
  const zeit = { from: zeitraum.von, to: zeitraum.bis };
  const listen = [
    ["user", "/users", { include_archived: "true" }],
    ["presence", "/users/presences", zeit],
    ["schedule", "/schedules", { ...zeit, absence_code: "1,3,4,5" }],
  ] as const;
  const abzug: MocoAbzug = { ...zeitraum, user: [], presence: [], schedule: [] };
  let bisher = 0;
  for (const [art, pfad, abfrage] of listen) {
    const geholt = await liste(k, pfad, abfrage, bisher);
    if (!geholt.ok) return geholt;
    abzug[art] = geholt.wert;
    bisher += geholt.wert.length;
  }
  return { ok: true, wert: abzug };
};
