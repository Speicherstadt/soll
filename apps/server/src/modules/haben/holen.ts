import { type Holen, sicherHolen } from "../umzug/index.ts";

/** Thrown by `habenHolen`, and read in haben-api.ts: the address is not one the server may call */
export const ADRESSE_INTERN = "adresse_intern";

/**
 * How the server calls the address an owner typed for their Haben, with the guard of the imports
 * against server-side request forgery (umzug/kimai-holen.ts): public addresses over https only,
 * checked while connecting, redirects never followed. An origin the operator lists in
 * SOLL_IMPORT_ALLOWED_ORIGINS (a Haben in the own network) may be http and private.
 */
export const habenHolen = (
  erlaubt: ReadonlySet<string>,
  holen: Holen = sicherHolen(),
): typeof fetch =>
  (async (ziel: string, init: RequestInit = {}) => {
    const url = new URL(ziel);
    const frei = erlaubt.has(url.origin);
    if (!frei && url.protocol !== "https:") throw new TypeError(ADRESSE_INTERN);
    const koerper = typeof init.body === "string" ? init.body : undefined;
    const kopf = Object.fromEntries(new Headers(init.headers).entries());
    const abbruch = new Promise<never>((_, ablehnen) => {
      init.signal?.addEventListener("abort", () => ablehnen(new TypeError("nicht_erreichbar")));
    });
    const antwort = await Promise.race([holen(url, kopf, !frei, koerper), abbruch]);
    if (!antwort.ok) throw new TypeError(antwort.grund);
    const { status, text } = antwort.wert;
    // these carry no body, and Response refuses one
    return new Response(status === 204 || status === 205 ? null : text, { status });
  }) as unknown as typeof fetch;
