import { createMcpEndpoint } from "@speicherstadt/mcp";
import { Hono } from "hono";
import type { Db } from "../db/oeffnen.ts";
import { type Api, mcpServerFuer } from "../mcp/server.ts";
import type { Aufruf } from "../mcp/werkzeuge.ts";
import { abgelehnt } from "./kontext.ts";
import { bearer, MCP_INTERN, tokenAnmelden, type ZugangDeps } from "./zugang-anmeldung.ts";

export type McpAngaben = {
  db: Db;
  zugang: ZugangDeps;
  version: string;
  /** Where the instance is reached: the only Origin a browser may send (DNS rebinding) */
  url: string;
  /** The app itself, for the API calls of the tools */
  fetch: (anfrage: Request, env: Record<symbol, unknown>) => Response | Promise<Response>;
};

const MAX_KOERPER_BYTES = 4 * 1024 * 1024;

const rpcFehler = (code: number, message: string) => ({
  jsonrpc: "2.0" as const,
  error: { code, message },
  id: null,
});

/** A tool's call into the API, with the caller's token, marked as made by the MCP server */
const apiMit =
  (angaben: McpAngaben, token: string): Api =>
  async ({ methode, pfad, koerper }: Aufruf) => {
    const antwort = await angaben.fetch(
      new Request(new URL(pfad, angaben.url), {
        method: methode,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        ...(koerper === undefined ? {} : { body: JSON.stringify(koerper) }),
      }),
      { [MCP_INTERN]: true },
    );
    return { status: antwort.status, daten: await antwort.json().catch(() => null) };
  };

/** Reads the POST body up to `grenze` bytes, also for chunked streams without Content-Length. */
const koerperLesen = async (
  anfrage: Request,
  grenze: number,
): Promise<Uint8Array<ArrayBuffer> | "zu_gross"> => {
  const angekuendigt = Number(anfrage.headers.get("content-length") ?? 0);
  if (angekuendigt > grenze) return "zu_gross";
  if (!anfrage.body) return new Uint8Array(0);
  const leser = anfrage.body.getReader();
  const teile: Uint8Array[] = [];
  let gesamt = 0;
  try {
    while (true) {
      const { done, value } = await leser.read();
      if (done) break;
      gesamt += value.byteLength;
      if (gesamt > grenze) {
        await leser.cancel().catch(() => {});
        return "zu_gross";
      }
      teile.push(value);
    }
  } finally {
    leser.releaseLock();
  }
  const ausgabe = new Uint8Array(gesamt);
  let versatz = 0;
  for (const teil of teile) {
    ausgabe.set(teil, versatz);
    versatz += teil.byteLength;
  }
  return ausgabe;
};

/**
 * Rejects JSON-RPC batch arrays (so one HTTP request always stays one call against the rate limit)
 * and `subscriptions/listen` (Soll is stateless JSON-only and never opens persistent SSE streams).
 */
const abgelehnteNachricht = (
  koerper: Uint8Array,
  fassung: string | undefined,
): { status: 200 | 400 | 404; antwort: Record<string, unknown> } | null => {
  let wert: unknown;
  try {
    wert = JSON.parse(new TextDecoder().decode(koerper));
  } catch {
    return null;
  }
  if (Array.isArray(wert))
    return {
      status: 400,
      antwort: rpcFehler(-32600, "Invalid Request: JSON-RPC batches are not supported"),
    };
  if (
    typeof wert === "object" &&
    wert !== null &&
    (wert as { method?: unknown }).method === "subscriptions/listen"
  ) {
    const rohId = (wert as { id?: unknown }).id;
    const id = typeof rohId === "string" || typeof rohId === "number" ? rohId : null;
    return {
      status: fassung === "2026-07-28" ? 404 : 200,
      antwort: {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: "Method not found: subscriptions/listen" },
      },
    };
  }
  return null;
};

/**
 * The MCP server at /mcp (S-607), Streamable HTTP without sessions, backed by @speicherstadt/mcp
 * (MCP 2026-07-28 and earlier revisions as JSON). Only with a personal access token; a browser
 * session is not accepted here, so no other site can make a signed-in browser call it. Its tools
 * call /api/v1 with the same token.
 */
export const mcpRouten = (angaben: McpAngaben) => {
  const erlaubteHerkunft = new URL(angaben.url).origin;
  const endpunkt = createMcpEndpoint({
    allowedOrigins: [angaben.url],
    maxRequestBodySize: MAX_KOERPER_BYTES,
    server: ({ authInfo }) => {
      const token = authInfo?.token;
      if (!token) throw new Error("MCP call without token");
      return mcpServerFuer({ version: angaben.version, api: apiMit(angaben, token) });
    },
  });

  return (
    new Hono()
      .post("/", async (c) => {
        const herkunft = c.req.header("origin");
        if (herkunft !== undefined && herkunft !== erlaubteHerkunft)
          return c.json(rpcFehler(-32000, "Forbidden: Origin not allowed"), 403);
        const token = bearer(c.req.header("authorization"));
        if (token === null) {
          c.header("WWW-Authenticate", "Bearer");
          return c.json({ fehler: "nicht_angemeldet" }, 401);
        }
        const anmeldung = tokenAnmelden(angaben.db, angaben.zugang, token, { zaehlen: true });
        if (!anmeldung.ok) return abgelehnt(c, anmeldung);
        const koerper = await koerperLesen(c.req.raw, MAX_KOERPER_BYTES);
        if (koerper === "zu_gross") return c.json(rpcFehler(-32000, "Payload Too Large"), 413);
        const abgewiesen = abgelehnteNachricht(koerper, c.req.header("mcp-protocol-version"));
        if (abgewiesen) return c.json(abgewiesen.antwort, abgewiesen.status);
        const weiter = new Request(c.req.raw.url, {
          method: c.req.raw.method,
          headers: c.req.raw.headers,
          body: koerper,
          signal: c.req.raw.signal,
        });
        return endpunkt(weiter, {
          authInfo: { token, clientId: anmeldung.zugangId ?? anmeldung.nutzerId, scopes: [] },
        });
      })
      // no stream of the server's own and no sessions to end (streamable-http.mdx, "Backward Compatibility")
      .on(["GET", "DELETE"], "/", (c) => c.body(null, 405, { Allow: "POST" }))
  );
};
