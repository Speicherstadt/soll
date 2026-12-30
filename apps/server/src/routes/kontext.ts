import { createOriginCheck } from "@speicherstadt/auth-security/origin";
import type { Context, MiddlewareHandler } from "hono";
import type { Auth } from "../auth/auth.ts";
import { darf, type Recht } from "../auth/rollen.ts";
import type { Db } from "../db/oeffnen.ts";
import { type Modul, modulAktiv } from "../modules/betrieb/index.ts";
import { aktivesMitglied } from "../modules/mitglieder/index.ts";
import { koerperLesen, MAX_KOERPER } from "./koerper.ts";
import {
  type Abgelehnt,
  type Angemeldet,
  bearer,
  MCP_INTERN,
  tokenAnmelden,
  type ZugangDeps,
} from "./zugang-anmeldung.ts";

/**
 * Who calls, for which business, in which role: set by `angemeldet` for every route of /api/v1.
 * `zugangId` names the personal access token of the call, null for a session; `sitzungId` the
 * session, null for a token.
 */
export type Anfrage = {
  Variables: {
    nutzerId: string;
    betriebId: string;
    rolle: string;
    zugangId: string | null;
    sitzungId: string | null;
    /**
     * Whether the caller still has this right in this business, for a route that waited on another
     * server: that one may take as long as it likes
     */
    darfNoch: (benoetigt: Recht) => Promise<boolean>;
  };
};

const sitzungAnmelden = async (
  auth: Auth,
  db: Db,
  headers: Headers,
  jetzt: number,
): Promise<Angemeldet | Abgelehnt> => {
  const sitzung = await auth.sitzung(headers);
  if (!sitzung) return { ok: false, status: 401, fehler: "nicht_angemeldet" };
  if (!sitzung.betriebId) return { ok: false, status: 403, fehler: "kein_betrieb" };
  const mitglied = aktivesMitglied(db, sitzung.betriebId, sitzung.nutzerId, jetzt);
  if (!mitglied) return { ok: false, status: 403, fehler: "kein_mitglied" };
  return {
    ok: true,
    nutzerId: sitzung.nutzerId,
    betriebId: sitzung.betriebId,
    rolle: mitglied.rolle,
    zugangId: null,
    sitzungId: sitzung.sitzungId,
  };
};

export const abgelehnt = (c: Context, anmeldung: Abgelehnt) => {
  for (const [name, wert] of Object.entries(anmeldung.kopf ?? {})) c.header(name, wert);
  return c.json({ fehler: anmeldung.fehler }, anmeldung.status);
};

/** Reads the body in full and hands it on; false without one, an answer when it is refused */
export const koerperVorab = async (c: Context, grenze = MAX_KOERPER) => {
  if (!c.req.raw.body) return false;
  const koerper = await koerperLesen(c.req.raw, grenze).catch(() => null);
  if (koerper === null) return c.json({ fehler: "ungueltig" }, 400);
  if (koerper === "zu_gross") return c.json({ fehler: "zu_gross" }, 413);
  const { url, method, headers, signal } = c.req.raw;
  c.req.raw = new Request(url, { method, headers, signal, body: koerper });
  return true;
};

/** For the routes without a sign-in: refuses a body over `grenze` before the route reads it */
export const koerperBis =
  (grenze: number): MiddlewareHandler =>
  async (c, next) => {
    const gelesen = await koerperVorab(c, grenze);
    if (typeof gelesen !== "boolean") return gelesen;
    await next();
  };

/**
 * A signed-in member of the business chosen in the session, or the person of a personal access
 * token in the token's business. State-changing cookie requests must pass the origin check
 * (Sec-Fetch-Site: same-origin, or Origin/Referer matching the instance URL) to stop cross-site
 * and sibling-subdomain CSRF. The role comes from Soll's mirror of the membership at every call,
 * so a new role holds at once and whoever left the business has no access after their last day, and
 * a token never carries more than its person's role. A wrong token is refused, never answered from a
 * session beside it.
 *
 * A body may arrive long after its headers, and the person may have left or lost the role by then.
 * So it is read here, up to `MAX_KOERPER`, and who calls is asked again once it is complete; before
 * it only so that nobody signed out makes the server keep a body.
 */
export const angemeldet = (
  auth: Auth,
  db: Db,
  zugang: ZugangDeps,
  url: string,
): MiddlewareHandler<Anfrage> => {
  const herkunftPruefen = createOriginCheck({ allowed: [url] });
  return async (c, next) => {
    const token = bearer(c.req.header("authorization"));
    if (token === null && !herkunftPruefen(c.req.raw).ok) {
      return c.json({ fehler: "herkunft_verboten" }, 403);
    }
    const intern = (c.env as Record<symbol, unknown> | undefined)?.[MCP_INTERN] === true;
    const anmelden = (zaehlen: boolean) =>
      token === null
        ? sitzungAnmelden(auth, db, c.req.raw.headers, zugang.jetzt())
        : tokenAnmelden(db, zugang, token, { zaehlen });
    const vorab = await anmelden(!intern);
    if (!vorab.ok) return abgelehnt(c, vorab);
    const gelesen = await koerperVorab(c);
    if (typeof gelesen !== "boolean") return gelesen;
    // also after an empty body: it may have been held back just the same
    const anmeldung = gelesen ? await anmelden(false) : vorab;
    if (!anmeldung.ok) return abgelehnt(c, anmeldung);
    c.set("nutzerId", anmeldung.nutzerId);
    c.set("betriebId", anmeldung.betriebId);
    c.set("rolle", anmeldung.rolle);
    c.set("zugangId", anmeldung.zugangId);
    c.set("sitzungId", anmeldung.sitzungId);
    c.set("darfNoch", async (benoetigt) => {
      if (!(await anmelden(false)).ok) return false;
      // the business of this call: the session may have chosen another one since
      const { betriebId, nutzerId } = anmeldung;
      const mitglied = aktivesMitglied(db, betriebId, nutzerId, zugang.jetzt());
      return mitglied !== undefined && darf(mitglied.rolle, benoetigt);
    });
    await next();
  };
};

export const recht =
  (benoetigt: Recht): MiddlewareHandler<Anfrage> =>
  async (c, next) => {
    if (!darf(c.get("rolle"), benoetigt)) return c.json({ fehler: "keine_berechtigung" }, 403);
    await next();
  };

/**
 * Only with a session: a token makes no way in of its own (token, invitation, tablet, card, PIN, device for messages) and
 * changes none, or a leaked one would outlive its revocation
 */
export const nurSitzung: MiddlewareHandler<Anfrage> = async (c, next) => {
  if (c.get("zugangId") !== null) return c.json({ fehler: "nur_sitzung" }, 403);
  await next();
};

/** A route of a module the business switched off is refused by the server, not only hidden */
export const modul =
  (db: Db, name: Modul): MiddlewareHandler<Anfrage> =>
  async (c, next) => {
    if (!modulAktiv(db, c.get("betriebId"), name))
      return c.json({ fehler: "modul_aus", modul: name }, 403);
    await next();
  };
