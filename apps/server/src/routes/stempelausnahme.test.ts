import { describe, expect, it } from "vitest";
import { ROLLEN } from "../auth/rollen.ts";
import { kettePruefen } from "../modules/audit/index.ts";
import { testServer } from "../test-server.ts";
import { type Json, json, um } from "./monat-testhilfen.ts";
import { mitToken, tokenVon } from "./zugaenge-testhilfen.ts";

/*
 * „stempelt nicht“ (#141): only for whoever is an owner and nothing else, set by an owner in a
 * session, and gone as soon as the person is anything else or has left
 */

type Wer = { anfrage: ReturnType<ReturnType<typeof testServer>["browser"]>["anfrage"] };

const weg = (nutzerId: string) => `/api/v1/mitglieder/${nutzerId}/stempelausnahme`;
const an = (wer: Wer, nutzerId: string) => wer.anfrage(weg(nutzerId), { method: "PUT" });
const aus = (wer: Wer, nutzerId: string) => wer.anfrage(weg(nutzerId), { method: "DELETE" });
const stempeltNicht = async (wer: Wer) =>
  (await json(await wer.anfrage("/api/v1/betrieb"))).stempeltNicht;

const weber = async () => {
  const server = testServer();
  server.stelleUhr(um("2026-11-20T09:00:00+01:00"));
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const mia = await server.inhaberMitBetrieb("Café Elbblick", "elbblick");
  const zweite = await server.eingeladen(jonas, "inhaber", "karin");
  const zeilen = () =>
    server.sqlite
      .query("SELECT nutzer_id AS nutzerId, ab, bis FROM stempelausnahmen ORDER BY ab")
      .all();
  return { server, jonas, mia, zweite, zeilen };
};

describe("who may be marked as not stamping", () => {
  it("is an owner, from the day it is entered", async () => {
    const w = await weber();
    expect(await stempeltNicht(w.zweite)).toBe(false);
    expect((await an(w.jonas, w.zweite.nutzerId)).status).toBe(204);
    expect((await an(w.jonas, w.zweite.nutzerId)).status).toBe(204);
    expect(w.zeilen()).toEqual([{ nutzerId: w.zweite.nutzerId, ab: "2026-11-20", bis: null }]);
    expect(await stempeltNicht(w.zweite)).toBe(true);
    expect(await stempeltNicht(w.jonas)).toBe(false);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it.each([
    ...ROLLEN.filter((rolle) => rolle !== "inhaber"),
    ...ROLLEN.filter((rolle) => rolle !== "inhaber").map((rolle) => `inhaber,${rolle}`),
    "mitarbeiter, inhaber",
  ])("is nobody with the role %s", async (rolle) => {
    const w = await weber();
    const max = await w.server.eingeladen(w.jonas, "mitarbeiter", "max");
    w.server.aufnehmen(max.nutzerId, w.jonas.betriebId, rolle);
    const antwort = await an(w.jonas, max.nutzerId);
    expect(antwort.status).toBe(409);
    expect(await json(antwort)).toEqual({ fehler: "nur_inhaber" });
    expect(w.zeilen()).toEqual([]);
  });
});

describe("who may mark them", () => {
  it("is an owner in a session: no other role, no token, nobody signed out", async () => {
    const w = await weber();
    for (const rolle of ["planer", "mitarbeiter", "lohnbuero", "betriebsrat", "extern"]) {
      const wer = await w.server.eingeladen(w.jonas, rolle, rolle);
      expect((await an(wer, w.jonas.nutzerId)).status, rolle).toBe(403);
      expect((await aus(wer, w.jonas.nutzerId)).status, rolle).toBe(403);
    }
    const { token } = await tokenVon(w.jonas);
    for (const method of ["PUT", "DELETE"])
      expect((await mitToken(w.server, token)(weg(w.jonas.nutzerId), { method })).status).toBe(403);
    expect((await an(w.server.browser(), w.jonas.nutzerId)).status).toBe(401);
    expect(w.zeilen()).toEqual([]);
  });

  it("is no owner of another business, and one business says nothing about another", async () => {
    const w = await weber();
    expect((await an(w.mia, w.jonas.nutzerId)).status).toBe(404);
    expect((await an(w.jonas, "niemand")).status).toBe(404);
    // Karin owns both businesses and stamps in one of them
    w.server.aufnehmen(w.zweite.nutzerId, w.mia.betriebId, "inhaber");
    await an(w.jonas, w.zweite.nutzerId);
    expect((await aus(w.mia, w.zweite.nutzerId)).status).toBe(204);
    expect(w.zeilen()).toEqual([{ nutzerId: w.zweite.nutzerId, ab: "2026-11-20", bis: null }]);
    await w.zweite.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: w.mia.betriebId },
    });
    expect(await stempeltNicht(w.zweite)).toBe(false);
  });

  it("shows the day in the list of people to owners only", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "planer", "anna");
    await an(w.jonas, w.jonas.nutzerId);
    const ab = async (wer: Wer) =>
      ((await json(await wer.anfrage("/api/v1/mitglieder"))).mitglieder as Json[]).find(
        (m) => m.nutzerId === w.jonas.nutzerId,
      )?.stempeltNichtAb;
    expect(await ab(w.jonas)).toBe("2026-11-20");
    expect(await ab(anna)).toBeNull();
  });
});

describe("the mark ends", () => {
  it("today when it is taken back, and goes on without a gap when set again", async () => {
    const w = await weber();
    const { nutzerId } = w.zweite;
    await an(w.jonas, nutzerId);
    w.server.stelleUhr(um("2026-12-10T09:00:00+01:00"));
    expect((await aus(w.jonas, nutzerId)).status).toBe(204);
    expect(await stempeltNicht(w.zweite)).toBe(false);
    expect(w.zeilen()).toEqual([{ nutzerId, ab: "2026-11-20", bis: "2026-12-09" }]);
    await an(w.jonas, nutzerId);
    expect(w.zeilen()).toEqual([{ nutzerId, ab: "2026-11-20", bis: null }]);
    await aus(w.jonas, nutzerId);
    w.server.stelleUhr(um("2026-12-12T09:00:00+01:00"));
    await an(w.jonas, nutzerId);
    expect(w.zeilen()).toEqual([
      { nutzerId, ab: "2026-11-20", bis: "2026-12-09" },
      { nutzerId, ab: "2026-12-12", bis: null },
    ]);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it.each(["planer", "mitarbeiter", "lohnbuero", "betriebsrat", "extern"])(
    "with the role of an owner: as %s, and as owner again, the person is recorded",
    async (rolle) => {
      const w = await weber();
      const { nutzerId } = w.zweite;
      await an(w.jonas, nutzerId);
      w.server.stelleUhr(um("2026-12-10T09:00:00+01:00"));
      expect((await w.server.rolleAendern(w.jonas, nutzerId, rolle)).status).toBe(204);
      expect(await stempeltNicht(w.zweite)).toBe(false);
      expect((await w.server.rolleAendern(w.jonas, nutzerId, "inhaber")).status).toBe(204);
      expect(await stempeltNicht(w.zweite)).toBe(false);
      expect(w.zeilen()).toEqual([{ nutzerId, ab: "2026-11-20", bis: "2026-12-09" }]);
    },
  );

  it("when a second role comes beside it", async () => {
    const w = await weber();
    await an(w.jonas, w.zweite.nutzerId);
    w.server.aufnehmen(w.zweite.nutzerId, w.jonas.betriebId, "inhaber,mitarbeiter");
    expect(await stempeltNicht(w.zweite)).toBe(false);
  });

  it("with the last day, also for whoever comes back", async () => {
    const w = await weber();
    const { nutzerId } = w.zweite;
    await an(w.jonas, nutzerId);
    await w.server.ausscheiden(w.jonas, nutzerId, "2026-11-30");
    expect(await stempeltNicht(w.zweite)).toBe(true);
    w.server.stelleUhr(um("2026-12-10T09:00:00+01:00"));
    expect((await an(w.jonas, nutzerId)).status).toBe(404);
    const zurueck = await w.jonas.anfrage(`/api/v1/mitglieder/${nutzerId}/austritt`, {
      method: "DELETE",
    });
    expect(zurueck.status).toBe(204);
    expect(w.zeilen()).toEqual([{ nutzerId, ab: "2026-11-20", bis: "2026-11-30" }]);
    const ab = ((await json(await w.jonas.anfrage("/api/v1/mitglieder"))).mitglieder as Json[]).map(
      (m) => m.stempeltNichtAb,
    );
    expect(ab).toEqual([null, null]);
  });

  it("not with a last day taken back before it came", async () => {
    const w = await weber();
    const { nutzerId } = w.zweite;
    await an(w.jonas, nutzerId);
    await w.server.ausscheiden(w.jonas, nutzerId, "2026-11-30");
    await w.jonas.anfrage(`/api/v1/mitglieder/${nutzerId}/austritt`, { method: "DELETE" });
    expect(w.zeilen()).toEqual([{ nutzerId, ab: "2026-11-20", bis: null }]);
  });
});
