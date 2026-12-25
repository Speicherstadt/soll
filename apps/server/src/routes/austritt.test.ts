import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { testServer } from "../test-server.ts";
import { type Json, json, um } from "./monat-testhilfen.ts";
import { offlineTablet } from "./terminal-offline-testhilfen.ts";
import { betriebMitTerminal, gekoppelt } from "./terminal-testhilfen.ts";
import { mitToken, tokenVon } from "./zugaenge-testhilfen.ts";

/* Leaving a business on a last day, and taking it back (#180) */

const PASSWORT = "lange-genug-123";
const HEUTE = "2026-11-20";
const MORGENS = um("2026-11-20T07:58:00+01:00");
const TAG = "/api/v1/arbeitszeit/tag";
const STEMPELN = "/api/v1/arbeitszeit/stempelungen";

const weber = async () => {
  const server = testServer();
  server.stelleUhr(MORGENS);
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const sandra = await server.eingeladen(jonas, "mitarbeiter", "sandra");
  const anmelden = async (username = "sandra") => {
    const b = server.browser();
    const antwort = await b.anfrage("/api/auth/sign-in/username", {
      body: { username, password: PASSWORT },
    });
    return { ...b, status: antwort.status, inhalt: await json(antwort) };
  };
  const stempeln = (wer: { anfrage: typeof sandra.anfrage }) =>
    wer.anfrage(STEMPELN, { body: { art: "kommen" } });
  return { server, jonas, sandra, anmelden, stempeln };
};

describe("the last day in a business", () => {
  it("leaves everything as it is up to its end, and nothing after it, without any job", async () => {
    const w = await weber();
    const { token } = await tokenVon(w.sandra);
    expect((await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, HEUTE)).status).toBe(204);
    w.server.stelleUhr(um("2026-11-20T23:59:00+01:00"));
    expect((await w.stempeln(w.sandra)).status).toBe(201);
    expect((await w.anmelden()).status).toBe(200);
    expect((await mitToken(w.server, token)("/api/v1/betrieb")).status).toBe(200);

    w.server.stelleUhr(um("2026-11-21T00:00:00+01:00"));
    expect((await mitToken(w.server, token)("/api/v1/betrieb")).status).toBe(403);
    expect((await w.stempeln(w.sandra)).status).toBe(401);
    const { status, inhalt } = await w.anmelden();
    expect([status, inhalt.code]).toEqual([403, "AUSGESCHIEDEN"]);
    expect(
      w.server.sqlite.query("SELECT id FROM session WHERE user_id = ?").all(w.sandra.nutzerId),
    ).toEqual([]);
    // a wrong password learns nothing about it
    const falsch = await w.server.browser().anfrage("/api/auth/sign-in/username", {
      body: { username: "sandra", password: "falsch-falsch-1" },
    });
    expect(falsch.status).toBe(401);
  });

  it("keeps the times and lets the owner complete them", async () => {
    const w = await weber();
    expect((await w.stempeln(w.sandra)).status).toBe(201);
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, HEUTE);
    w.server.stelleUhr(um("2026-11-23T09:00:00+01:00"));
    const gehen = await w.jonas.anfrage(`${STEMPELN}/nachtrag`, {
      body: {
        nutzerId: w.sandra.nutzerId,
        art: "gehen",
        zeitpunkt: um("2026-11-20T16:00:00+01:00"),
        grund: "Handy war aus",
      },
    });
    expect(gehen.status).toBe(201);
    const tag = await json(
      await w.jonas.anfrage(`${TAG}?datum=${HEUTE}&nutzerId=${w.sandra.nutzerId}`),
    );
    expect(tag.stempelungen).toHaveLength(2);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it("can be moved and taken back, each a link of the chain", async () => {
    const w = await weber();
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    expect((await w.anmelden()).status).toBe(403);
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, "2026-12-31");
    expect((await w.anmelden()).status).toBe(200);
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    const zurueck = () =>
      w.jonas.anfrage(`/api/v1/mitglieder/${w.sandra.nutzerId}/austritt`, { method: "DELETE" });
    expect((await zurueck()).status).toBe(204);
    expect((await zurueck()).status).toBe(404);
    const neu = await w.anmelden();
    expect(neu.status).toBe(200);
    await neu.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: w.jonas.betriebId },
    });
    expect((await w.stempeln(neu)).status).toBe(201);
    const aktionen = w.server.sqlite
      .query("SELECT aktion, akteur FROM audit_glieder WHERE tabelle = 'austritte' ORDER BY seq")
      .all() as { aktion: string; akteur: string }[];
    expect(aktionen.map(({ aktion }) => aktion)).toEqual([
      "einfuegen",
      "aendern",
      "aendern",
      "loeschen",
    ]);
    expect(new Set(aktionen.map(({ akteur }) => akteur))).toEqual(new Set([w.jonas.nutzerId]));
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it("ends only this business for an account of two", async () => {
    const w = await weber();
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    w.server.aufnehmen(w.sandra.nutzerId, mia.betriebId, "mitarbeiter");
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    expect((await w.sandra.anfrage("/api/v1/betrieb")).status).toBe(403);
    const zurueck = await w.sandra.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: w.jonas.betriebId },
    });
    expect(zurueck.ok).toBe(false);
    const wechsel = await w.sandra.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: mia.betriebId },
    });
    expect(wechsel.status).toBe(200);
    expect(await json(await w.sandra.anfrage("/api/v1/betrieb"))).toMatchObject({
      name: "Café Elbblick",
    });
    expect((await w.anmelden()).status).toBe(200);
  });

  it("ends open password links, also those from the server's shell and by mail", async () => {
    const w = await weber();
    const link = await json(
      await w.jonas.anfrage(`/api/v1/mitglieder/${w.sandra.nutzerId}/passwortlink`, {
        method: "POST",
      }),
    );
    const token = String(link.link).split("/passwort/")[1];
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    expect((await w.server.browser().anfrage(`/api/v1/passwort/${token}`)).status).toBe(404);
    w.server.sqlite.run("UPDATE verification SET identifier = ?", [
      `passwort-betreiber:${w.sandra.nutzerId}`,
    ]);
    expect((await w.server.browser().anfrage(`/api/v1/passwort/${token}`)).status).toBe(404);
  });

  it("is entered by an owner only, with a session and a date that exists", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "planer", "anna");
    expect((await w.server.ausscheiden(anna, w.sandra.nutzerId)).status).toBe(403);
    expect((await w.server.ausscheiden(w.sandra, w.sandra.nutzerId)).status).toBe(403);
    expect((await w.server.ausscheiden(w.jonas, "niemand")).status).toBe(404);
    expect((await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, "2026-02-30")).status).toBe(400);
    const { token } = await tokenVon(w.jonas);
    const mitZugang = await mitToken(w.server, token)(
      `/api/v1/mitglieder/${w.sandra.nutzerId}/austritt`,
      { method: "PUT", body: { letzterTag: HEUTE } },
    );
    expect(mitZugang.status).toBe(403);
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    expect((await w.server.ausscheiden(mia, w.sandra.nutzerId)).status).toBe(404);
  });
});

describe("the terminal after the last day", { timeout: 20_000 }, () => {
  it("knows nobody any more, but takes what the tablet kept from before", async () => {
    const server = testServer();
    server.stelleUhr(MORGENS);
    const { inhaber, mitarbeiterin: lea } = await betriebMitTerminal(server);
    const geraet = await gekoppelt(server, inhaber);
    const offline = await offlineTablet(geraet);
    await offline.anmelden();
    await server.ausscheiden(inhaber, lea.nutzerId, HEUTE);
    server.stelleUhr(um("2026-11-21T08:00:00+01:00"));
    const ausweis = { pin: "471100" };
    const gesendetAm = server.jetzt();
    const vorher = await offline.stempeln({
      nummer: 1,
      ausweis,
      geraetZeitpunkt: MORGENS + 60_000,
      gesendetAm,
    });
    expect(vorher.status).toBe(201);
    const danach = await offline.stempeln({
      nummer: 2,
      ausweis,
      geraetZeitpunkt: um("2026-11-21T07:00:00+01:00"),
      gesendetAm,
    });
    expect(danach.status).toBeGreaterThanOrEqual(400);
    expect((await geraet.anfrage("/api/v1/kiosk/erkennen", { body: ausweis })).ok).toBe(false);
    const { personen } = (await json(await inhaber.anfrage("/api/v1/terminal/personen"))) as {
      personen: Json[];
    };
    expect(personen.map((p) => p.nutzerId)).not.toContain(lea.nutzerId);
  });
});

describe("the last owner", () => {
  it("can neither leave nor lose the role", async () => {
    const w = await weber();
    const weg = await w.server.ausscheiden(w.jonas, w.jonas.nutzerId, "2027-01-31");
    expect([weg.status, await json(weg)]).toEqual([409, { fehler: "letzter_inhaber" }]);
    expect((await w.server.rolleAendern(w.jonas, w.jonas.nutzerId, "planer")).status).toBe(409);
  });

  it("is also who stays when the other one has a last day", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "inhaber", "anna");
    expect((await w.server.ausscheiden(w.jonas, anna.nutzerId, "2027-01-31")).status).toBe(204);
    expect((await w.server.rolleAendern(w.jonas, w.jonas.nutzerId, "planer")).status).toBe(409);
    expect((await w.server.ausscheiden(anna, w.jonas.nutzerId, "2027-06-30")).status).toBe(409);
  });

  it("stays when two owners act at the same time", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "inhaber", "anna");
    const antworten = await Promise.all([
      w.server.ausscheiden(w.jonas, anna.nutzerId),
      w.server.rolleAendern(anna, w.jonas.nutzerId, "mitarbeiter"),
    ]);
    expect(antworten.filter(({ ok }) => ok)).toHaveLength(1);
    const inhaber = w.server.sqlite
      .query(
        "SELECT nutzer_id FROM mitgliedschaften WHERE rolle = 'inhaber' AND nutzer_id NOT IN (SELECT nutzer_id FROM austritte)",
      )
      .all();
    expect(inhaber).toHaveLength(1);
  });
});
