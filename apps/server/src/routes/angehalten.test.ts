import { describe, expect, it } from "vitest";
import { mitClientIp } from "../auth/client-ip.ts";
import { AUFRUFE_JE_MINUTE } from "../modules/zugaenge/index.ts";
import { TEST_URL, testServer } from "../test-server.ts";
import { angehalten } from "./angehalten-testhilfen.ts";
import { betriebMitTerminal, gekoppelt } from "./terminal-testhilfen.ts";
import { mitToken, tokenVon } from "./zugaenge-testhilfen.ts";

/*
 * What a request may do is decided once it has arrived in full: its rights may end while the body is
 * still on its way
 */

const STEMPELN = "/api/v1/arbeitszeit/stempelungen";

const KOMMEN = JSON.stringify({ art: "kommen" });
const KUNDE = JSON.stringify({ name: "Bäckerei Krause" });
const KUNDEN = "/api/v1/projektzeit/kunden";

const weber = async () => {
  const server = testServer();
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const sandra = await server.eingeladen(jonas, "planer", "sandra");
  return { server, jonas, sandra };
};
type Server = Awaited<ReturnType<typeof weber>>["server"];

/** The headers of a browser that signed in as sandra */
const sitzungVon = async (server: Server, betriebId: string) => {
  const kopf = { "content-type": "application/json", origin: TEST_URL };
  const an = await server.app.request(`${TEST_URL}/api/auth/sign-in/username`, {
    method: "POST",
    headers: kopf,
    body: JSON.stringify({ username: "sandra", password: "lange-genug-123" }),
  });
  const cookie = an.headers
    .getSetCookie()
    .map((zeile) => zeile.split(";")[0])
    .join("; ");
  await server.app.request(`${TEST_URL}/api/auth/organization/set-active`, {
    method: "POST",
    headers: { ...kopf, cookie },
    body: JSON.stringify({ organizationId: betriebId }),
  });
  return { ...kopf, cookie };
};

const stempelungen = (server: Server) =>
  server.sqlite.query("SELECT stempel_id FROM stempelungen").all();

describe("a request whose rights end while its body is on the way", () => {
  it("stamps when nothing changed", async () => {
    const { server, jonas } = await weber();
    const kopf = await sitzungVon(server, jonas.betriebId);
    const antwort = await angehalten(
      server,
      { pfad: STEMPELN, kopf, inhalt: KOMMEN },
      async () => {},
    );
    expect(antwort.status).toBe(201);
    expect(stempelungen(server)).toHaveLength(1);
  });

  it("stamps no more once the person has left, with a session", async () => {
    const { server, jonas, sandra } = await weber();
    const kopf = await sitzungVon(server, jonas.betriebId);
    const antwort = await angehalten(server, { pfad: STEMPELN, kopf, inhalt: KOMMEN }, () =>
      server.ausscheiden(jonas, sandra.nutzerId),
    );
    expect(antwort.status).toBe(401);
    expect(stempelungen(server)).toEqual([]);
  });

  it("stamps no more once the person has left, with a token", async () => {
    const { server, jonas, sandra } = await weber();
    const { token } = await tokenVon(sandra);
    const kopf = { "content-type": "application/json", authorization: `Bearer ${token}` };
    const antwort = await angehalten(server, { pfad: STEMPELN, kopf, inhalt: KOMMEN }, () =>
      server.ausscheiden(jonas, sandra.nutzerId),
    );
    expect(antwort.status).toBe(403);
    expect(stempelungen(server)).toEqual([]);
  });

  it("changes no role once the sessions have ended, though the membership stays", async () => {
    const { server, jonas, sandra } = await weber();
    const max = await server.eingeladen(jonas, "mitarbeiter", "max");
    const kopf = await sitzungVon(server, jonas.betriebId);
    const pfad = `/api/v1/mitglieder/${max.nutzerId}/rolle`;
    const antwort = await angehalten(
      server,
      { methode: "PUT", pfad, kopf, inhalt: JSON.stringify({ rolle: "extern" }) },
      async () => server.sqlite.run("DELETE FROM session WHERE user_id = ?", [sandra.nutzerId]),
    );
    expect(antwort.status).toBe(401);
    expect(
      server.sqlite
        .query("SELECT rolle FROM mitgliedschaften WHERE nutzer_id = ?")
        .get(max.nutzerId),
    ).toEqual({ rolle: "mitarbeiter" });
  });

  it("has only the rights of the new role, also to delete with an empty body", async () => {
    const { server, jonas, sandra } = await weber();
    await jonas.anfrage("/api/v1/betrieb/module", { method: "PATCH", body: { projektzeit: true } });
    const kopf = await sitzungVon(server, jonas.betriebId);
    const anlegen = { pfad: KUNDEN, kopf, inhalt: KUNDE };
    const angelegt = await angehalten(server, anlegen, async () => {});
    expect(angelegt.status).toBe(201);
    const { kundeId } = (await angelegt.json()) as { kundeId: string };

    const mitarbeiter = () => server.rolleAendern(jonas, sandra.nutzerId, "mitarbeiter");
    const planer = () => server.rolleAendern(jonas, sandra.nutzerId, "planer");
    expect((await angehalten(server, anlegen, mitarbeiter)).status).toBe(403);
    expect((await planer()).status).toBe(204);
    const loeschen = { methode: "DELETE", pfad: `${KUNDEN}/${kundeId}`, kopf, inhalt: "" };
    expect((await angehalten(server, loeschen, mitarbeiter)).status).toBe(403);
    expect(server.sqlite.query("SELECT kunde_id FROM kunden").all()).toHaveLength(1);
  });
});

describe("a terminal whose pairing ends while the body is on the way", () => {
  const PIN = JSON.stringify({ ausweis: { pin: "471100" }, art: "kommen" });
  const amTerminal = async (
    dazwischen: (w: {
      terminalId: string;
      inhaber: Awaited<ReturnType<typeof betriebMitTerminal>>["inhaber"];
    }) => Promise<Response | undefined>,
  ) => {
    const server = testServer();
    const { inhaber } = await betriebMitTerminal(server);
    const { token, terminalId } = await gekoppelt(server, inhaber);
    const kopf = { "content-type": "application/json", authorization: `Bearer ${token}` };
    const anfrage = { pfad: "/api/v1/kiosk/stempeln", kopf, inhalt: PIN };
    const antwort = await angehalten(server, anfrage, async () => {
      const geaendert = await dazwischen({ terminalId, inhaber });
      if (geaendert) expect(geaendert.ok).toBe(true);
    });
    return { status: antwort.status, stempel: stempelungen(server).length };
  };

  it("has no body read before it is known to be paired", async () => {
    const antwort = await testServer().app.request(`${TEST_URL}/api/v1/kiosk/stempeln`, {
      method: "POST",
      headers: { authorization: "Bearer falsch" },
      body: new Blob([new Uint8Array(8 * 1024 * 1024)]).stream(),
      duplex: "half",
    } as RequestInit);
    expect(antwort.status).toBe(401);
  });

  it("stamps while it stays paired", async () => {
    expect(await amTerminal(async () => undefined)).toEqual({ status: 201, stempel: 1 });
  });

  it("stamps no more once it is revoked", async () => {
    const ergebnis = await amTerminal(({ inhaber, terminalId }) =>
      inhaber.anfrage(`/api/v1/terminal/geraete/${terminalId}`, { method: "DELETE" }),
    );
    expect(ergebnis).toEqual({ status: 401, stempel: 0 });
  });

  it("stamps no more once the module is off", async () => {
    const ergebnis = await amTerminal(({ inhaber }) =>
      inhaber.anfrage("/api/v1/betrieb/module", { method: "PATCH", body: { terminal: false } }),
    );
    expect(ergebnis).toEqual({ status: 403, stempel: 0 });
  });
});

describe("the body of a request", () => {
  it("is refused beyond the largest import, declared or not, and read by nobody signed out", async () => {
    const { server, sandra } = await weber();
    const { token } = await tokenVon(sandra);
    const zuGross = new Uint8Array(8 * 1024 * 1024);
    const senden = (kopf: Record<string, string>, body: BodyInit) =>
      server.app.request(`${TEST_URL}${STEMPELN}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...kopf },
        body,
        duplex: "half",
      } as RequestInit);
    const strom = () => new Blob([zuGross]).stream();
    const mit = { authorization: `Bearer ${token}` };
    const angekuendigt = await senden(
      { ...mit, "content-length": String(zuGross.length) },
      zuGross,
    );
    expect([angekuendigt.status, await angekuendigt.json()]).toEqual([413, { fehler: "zu_gross" }]);
    expect((await senden(mit, strom())).status).toBe(413);
    expect((await senden({ authorization: "Bearer soll_falsch" }, strom())).status).toBe(401);
  });

  // on a real server behind mitClientIp, as in serve.ts: there cancelling a body never settles
  it.each([STEMPELN, "/mcp"])("is refused at %s while it is still being sent", async (pfad) => {
    const { server, sandra } = await weber();
    const { token } = await tokenVon(sandra);
    const bun = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (anfrage) => server.app.fetch(mitClientIp(anfrage, "192.0.2.1")),
    });
    const stuecke = Array.from({ length: 320 }, () => new Uint8Array(64 * 1024)).values();
    const antwort = await fetch(new URL(pfad, bun.url), {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: new ReadableStream({
        pull: async (strom) => {
          await Bun.sleep(1);
          const { done, value } = stuecke.next();
          if (done) strom.close();
          else strom.enqueue(value);
        },
      }),
      signal: AbortSignal.timeout(4000),
      duplex: "half",
    } as RequestInit).then(
      ({ status }) => status,
      (fehler) => String(fehler),
    );
    await bun.stop(true);
    expect(antwort).toBe(413);
  });

  it("counts a call with a token once against its limit", async () => {
    const { server, sandra } = await weber();
    const ruf = mitToken(server, (await tokenVon(sandra)).token);
    const antworten = await Promise.all(
      Array.from({ length: AUFRUFE_JE_MINUTE - 1 }, async () => ruf(STEMPELN, { body: {} })),
    );
    expect(new Set(antworten.map((a) => a.status))).toEqual(new Set([400]));
  });
});
