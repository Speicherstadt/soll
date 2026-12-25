import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api.ts";
import { folge } from "./offline/warteschlange.ts";
import { KIOSK, kioskAnfrage } from "./terminal/geraet.ts";
import { kioskAblageImSpeicher } from "./terminal/offline/ablage.ts";
import { kioskSchlange } from "./terminal/offline/dienst.ts";
import { folge as folgeAmTerminal } from "./terminal/offline/schlange.ts";

/*
 * A reverse proxy answers in place of Soll while the server starts again: nothing it says may decide
 * over a stamp
 */
const PROXY: [string, () => Response][] = [
  ["404 as text (Traefik)", () => new Response("404 page not found\n", { status: 404 })],
  ["404 without a body", () => new Response(null, { status: 404 })],
  ["404 as JSON of its own", () => Response.json({ message: "no route" }, { status: 404 })],
  ["401 of its own", () => new Response("Unauthorized", { status: 401 })],
  ["413 as a page", () => new Response("<h1>413</h1>", { status: 413 })],
  ["an empty 200 (Caddy)", () => new Response(null, { status: 200 })],
  ["a page with 200", () => new Response("<h1>Wartung</h1>", { status: 200 })],
];
const TERMINAL = "0b7c2f1e-1d4f-4c7e-9a43-2c1f0e9b7d10";

afterEach(() => vi.unstubAllGlobals());

describe("a reverse proxy answering in place of Soll", () => {
  it.each(PROXY)("lets a stamp wait on the phone and the tablet: %s", async (_, antwort) => {
    vi.stubGlobal("fetch", async () => antwort());
    const gelesen = await api("/api/v1/kiosk/offline", { body: {} });
    expect([folge(gelesen), folgeAmTerminal(gelesen)]).toEqual(["spaeter", "spaeter"]);
  });

  it.each(PROXY)("is no network to the kiosk, so it keeps the stamp: %s", async (_, antwort) => {
    vi.stubGlobal("fetch", async () => antwort());
    expect(await kioskAnfrage("token", KIOSK.stempeln, {})).toEqual({
      ok: false,
      status: 0,
      fehler: "netz",
    });
  });

  it.each([
    ["409 as a page", () => new Response("Conflict", { status: 409 })],
    ["an empty 201", () => new Response(null, { status: 201 })],
  ])("does not take the tablet's key for registered or taken: %s", async (_, antwort) => {
    const schlange = kioskSchlange({
      ablage: kioskAblageImSpeicher(),
      subtle: crypto.subtle,
      jetzt: Date.now,
      sperre: (arbeit) => arbeit(),
      api,
    });
    vi.stubGlobal("fetch", async () => antwort());
    const server = { kty: "EC", crv: "P-256", x: "", y: "" };
    expect(await schlange.vorbereiten("token", TERMINAL, server)).toMatchObject({
      angemeldet: "nein",
    });
  });

  it("keeps every entry on the tablet, sends it once Soll is back", async () => {
    const schlange = kioskSchlange({
      ablage: kioskAblageImSpeicher(),
      subtle: crypto.subtle,
      jetzt: Date.now,
      sperre: (arbeit) => arbeit(),
      api,
    });
    const paar = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ]);
    const { x = "", y = "" } = await crypto.subtle.exportKey("jwk", paar.publicKey);
    vi.stubGlobal("fetch", async () => new Response("404 page not found\n", { status: 404 }));
    await schlange.vorbereiten("token", TERMINAL, { kty: "EC", crv: "P-256", x, y });
    await schlange.aufnehmen(TERMINAL, { pin: "471100" }, "kommen");
    await schlange.aufnehmen(TERMINAL, { pin: "220900" }, "kommen");
    vi.stubGlobal("fetch", async (pfad: string) =>
      pfad.endsWith("/schluessel")
        ? Response.json({ terminalId: TERMINAL }, { status: 201 })
        : new Response("404 page not found\n", { status: 404 }),
    );
    expect(await schlange.uebertragen("token", TERMINAL)).toMatchObject({ wartend: 2 });
    vi.stubGlobal("fetch", async () => Response.json({ stempelId: "s" }, { status: 201 }));
    expect(await schlange.uebertragen("token", TERMINAL)).toMatchObject({
      erledigt: 2,
      wartend: 0,
    });
  });
});
