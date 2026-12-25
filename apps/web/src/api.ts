import type {
  RoutenAntwort,
  RoutenMethode,
  RoutenPfad,
} from "../../server/src/routes/antworttyp.ts";
import { demoAntwort } from "./demo/demoApi.ts";

/**
 * Calls of the API under the app's own origin (Vite forwards /api in development, the server serves
 * both in production). Errors come back as values (CLAUDE.md): status 0 means no answer at all.
 */
export type Antwort<T> =
  | { ok: true; status: number; daten: T }
  /** `koerper`: the whole answer, for refusals that say more than why (e.g. until when) */
  | { ok: false; status: number; fehler: string; koerper?: unknown };

type Anfrage = { method?: string; body?: unknown; headers?: Record<string, string> };

/** Answers the API with what it sent, of no type yet: `anfrage()` gives it its route's type */
export const api = async (pfad: string, init: Anfrage = {}): Promise<Antwort<unknown>> => {
  if (import.meta.env.VITE_DEMO === "1") return demoAntwort(pfad, init);
  let antwort: Response;
  try {
    antwort = await fetch(pfad, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      headers: {
        ...init.headers,
        ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
  } catch {
    return { ok: false, status: 0, fehler: "netz" };
  }
  const text = await antwort.text().catch(() => "");
  // an empty 200 is a proxy without a route to Soll (Caddy), which says 204 when it has nothing to tell
  if (antwort.status === 200 && !text) return { ok: false, status: 0, fehler: "netz" };
  let daten: unknown = null;
  try {
    daten = text ? JSON.parse(text) : null;
  } catch {
    // a proxy's error page or nothing at all: no answer from the API
    return { ok: false, status: antwort.ok ? 0 : antwort.status, fehler: "netz" };
  }
  if (antwort.ok) return { ok: true, status: antwort.status, daten };
  const fehler = (daten as { fehler?: string; code?: string } | null) ?? {};
  return {
    ok: false,
    status: antwort.status,
    fehler: fehler.fehler ?? fehler.code ?? "unbekannt",
    koerper: daten,
  };
};

/**
 * Whether Soll itself answered: JSON, a refusal with its reason. A reverse proxy answers too while
 * the server starts again (Traefik with 404, others with a page or an empty 200), and says nothing
 * about what was sent
 */
export const vonSoll = (antwort: Antwort<unknown>): boolean =>
  antwort.ok
    ? antwort.daten !== null
    : typeof (antwort.koerper as { fehler?: unknown } | null | undefined)?.fehler === "string";

/**
 * A path of the API with the type its route answers with, made by `route()` only: `antwort` passes
 * the answer on as it is and binds the type exactly, so a bare `{ pfad }` is no route
 */
export type Route<T> = { readonly pfad: string; readonly antwort: (daten: T) => T };

/** How a path below a route ends: each `:parameter` stands for any text, the group's `/` for none */
type Ende<P extends string> = P extends `${infer Vor}:${string}/${infer Nach}`
  ? `${Vor}${string}/${Ende<Nach>}`
  : P extends `${infer Vor}:${string}`
    ? `${Vor}${string}`
    : P extends "/"
      ? ""
      : P;

/**
 * Binds a path of the API to the route on the server that answers it: the group of routes
 * (`typeof zeitRouten`, by `import type`), the path within the group, which the path has to end
 * like, and the method (`$get` unless given). The answer's type is read from the route there
 * (docs/entwicklung.md, "Daten laden"). A route that gives its answer no type (a plain `Response`,
 * or a method it does not answer) takes no path: its answer would be `never`, which fits any use.
 */
export const route = <
  Routen,
  Pfad extends RoutenPfad<Routen>,
  Methode extends RoutenMethode<Routen, Pfad> = "$get" & RoutenMethode<Routen, Pfad>,
>(
  pfad: [RoutenAntwort<Routen, Pfad, Methode>] extends [never] ? never : `${string}${Ende<Pfad>}`,
): Route<RoutenAntwort<Routen, Pfad, Methode>> => ({ pfad, antwort: (daten) => daten });

/** Calls a route of the API; its answer has the type the route on the server declares */
export const anfrage = async <T>(ziel: Route<T>, init: Anfrage = {}): Promise<Antwort<T>> =>
  // The one place the JSON of an answer gets a type (#135): `route()` takes it from the server's
  // route, which tsc checks there; at run time the answer is not checked again.
  (await api(ziel.pfad, init)) as Antwort<T>;
