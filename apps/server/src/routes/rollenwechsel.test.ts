import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { TEST_URL, testServer } from "../test-server.ts";
import { type Json, json } from "./monat-testhilfen.ts";
import { mitgliedId } from "./zugaenge-testhilfen.ts";

/* Changing a role (#180), and Better Auth's own routes for members, which stay off */

const weber = async () => {
  const server = testServer();
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const anna = await server.eingeladen(jonas, "planer", "anna");
  const sandra = await server.eingeladen(jonas, "mitarbeiter", "sandra");
  const rolleVon = (nutzerId: string) =>
    server.sqlite
      .query(
        "SELECT m.rolle, b.role FROM mitgliedschaften m JOIN member b ON b.user_id = m.nutzer_id WHERE m.nutzer_id = ?",
      )
      .get(nutzerId);
  return { server, jonas, anna, sandra, rolleVon };
};

/** A request whose body arrives only when told, after the server has checked who sends it */
const zurueckgehalten = (
  server: ReturnType<typeof testServer>,
  cookie: string,
  pfad: string,
  inhalt: Json,
) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const body = new ReadableStream({
    pull: async (steuerung) => {
      await promise;
      steuerung.enqueue(new TextEncoder().encode(JSON.stringify(inhalt)));
      steuerung.close();
    },
  });
  const antwort = server.app.request(`${TEST_URL}${pfad}`, {
    method: "PUT",
    headers: { "content-type": "application/json", origin: TEST_URL, cookie },
    body,
    duplex: "half",
  } as RequestInit);
  return { antwort, senden: resolve };
};

describe("a change of role", () => {
  it("holds at once in open sessions and stands on both sides and in the chain", async () => {
    const w = await weber();
    expect((await w.sandra.anfrage("/api/v1/mitglieder")).status).toBe(403);
    expect((await w.server.rolleAendern(w.jonas, w.sandra.nutzerId, "planer")).status).toBe(204);
    expect((await w.sandra.anfrage("/api/v1/mitglieder")).status).toBe(200);
    expect(w.rolleVon(w.sandra.nutzerId)).toEqual({ rolle: "planer", role: "planer" });
    expect((await w.server.rolleAendern(w.jonas, w.sandra.nutzerId, "extern")).status).toBe(204);
    expect((await w.sandra.anfrage("/api/v1/mitglieder")).status).toBe(403);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it("lets a planner do what they may when inviting, and nothing to anyone above", async () => {
    const w = await weber();
    const aendern = async (nutzerId: string, rolle: string) =>
      (await w.server.rolleAendern(w.anna, nutzerId, rolle)).status;
    expect(await aendern(w.sandra.nutzerId, "extern")).toBe(204);
    expect(await aendern(w.sandra.nutzerId, "mitarbeiter")).toBe(204);
    for (const rolle of ["inhaber", "planer", "lohnbuero", "betriebsrat"])
      expect(await aendern(w.sandra.nutzerId, rolle), rolle).toBe(403);
    expect(await aendern(w.jonas.nutzerId, "mitarbeiter")).toBe(403);
    expect(await aendern(w.anna.nutzerId, "inhaber")).toBe(403);
    expect(await aendern(w.anna.nutzerId, "mitarbeiter")).toBe(403);
    // two roles, one of them above the planner's reach
    w.server.aufnehmen(w.sandra.nutzerId, w.jonas.betriebId, "mitarbeiter,lohnbuero");
    expect(await aendern(w.sandra.nutzerId, "mitarbeiter")).toBe(403);
  });

  it("is refused to everyone else, for oneself too, and for someone who left", async () => {
    const w = await weber();
    expect((await w.server.rolleAendern(w.sandra, w.sandra.nutzerId, "inhaber")).status).toBe(403);
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    expect((await w.server.rolleAendern(w.jonas, w.sandra.nutzerId, "extern")).status).toBe(404);
  });

  it("checks the caller again when the body arrives late", async () => {
    const w = await weber();
    const an = await w.server.app.request(`${TEST_URL}/api/auth/sign-in/username`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: TEST_URL },
      body: JSON.stringify({ username: "anna", password: "lange-genug-123" }),
    });
    const cookie = an.headers
      .getSetCookie()
      .map((zeile) => zeile.split(";")[0])
      .join("; ");
    await w.server.app.request(`${TEST_URL}/api/auth/organization/set-active`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: TEST_URL, cookie },
      body: JSON.stringify({ organizationId: w.jonas.betriebId }),
    });
    const pfad = `/api/v1/mitglieder/${w.sandra.nutzerId}/rolle`;
    const spaet = zurueckgehalten(w.server, cookie, pfad, { rolle: "extern" });
    await Bun.sleep(30);
    // her sessions end while the request waits; the membership stays
    w.server.sqlite.run("DELETE FROM session WHERE user_id = ?", [w.anna.nutzerId]);
    spaet.senden();
    expect((await spaet.antwort).status).toBe(403);
    expect(w.rolleVon(w.sandra.nutzerId)).toMatchObject({ rolle: "mitarbeiter" });
  });
});

describe("Better Auth's own routes for members", () => {
  it("are no way around: none of them answers, for the owner either", async () => {
    const w = await weber();
    const organizationId = w.jonas.betriebId;
    const memberId = await mitgliedId(w.jonas, w.sandra.nutzerId);
    const wege: [string, Json][] = [
      ["update-member-role", { memberId, role: "inhaber", organizationId }],
      ["remove-member", { memberIdOrEmail: memberId, organizationId }],
      ["leave", { organizationId }],
      ["invite-member", { email: "max@betrieb.test", role: "inhaber", organizationId }],
      ["cancel-invitation", { invitationId: "x" }],
      ["accept-invitation", { invitationId: "x" }],
      ["reject-invitation", { invitationId: "x" }],
    ];
    for (const [weg, body] of wege)
      for (const wer of [w.jonas, w.anna, w.sandra])
        expect((await wer.anfrage(`/api/auth/organization/${weg}`, { body })).status, weg).toBe(
          404,
        );
    expect(w.rolleVon(w.sandra.nutzerId)).toEqual({ rolle: "mitarbeiter", role: "mitarbeiter" });
  });
});

describe("the list of people", () => {
  it("shows last days, usernames and who left to the owner only", async () => {
    const w = await weber();
    const max = await w.server.eingeladen(w.jonas, "mitarbeiter", "max");
    await w.server.ausscheiden(w.jonas, max.nutzerId);
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, "2099-12-31");
    const liste = async (wer: Pick<typeof w.anna, "anfrage">) =>
      (await json(await wer.anfrage("/api/v1/mitglieder"))).mitglieder as Json[];
    const fuerJonas = await liste(w.jonas);
    expect(fuerJonas.find((m) => m.nutzerId === max.nutzerId)).toMatchObject({
      ausgeschieden: true,
      rolleAenderbar: false,
      benutzername: "max",
    });
    expect(fuerJonas.find((m) => m.nutzerId === w.sandra.nutzerId)).toMatchObject({
      ausgeschieden: false,
      letzterTag: "2099-12-31",
      rolleAenderbar: true,
    });
    const fuerAnna = await liste(w.anna);
    expect(fuerAnna.map((m) => m.nutzerId)).not.toContain(max.nutzerId);
    expect(fuerAnna.find((m) => m.nutzerId === w.sandra.nutzerId)).toMatchObject({
      letzterTag: null,
      benutzername: null,
      rolleAenderbar: true,
    });
    expect(fuerAnna.find((m) => m.nutzerId === w.jonas.nutzerId)).toMatchObject({
      rolleAenderbar: false,
    });
  });
});
