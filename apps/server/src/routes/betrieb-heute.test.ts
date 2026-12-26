import { describe, expect, it } from "vitest";
import {
  angelegt,
  antrag,
  genehmigt,
  krank,
  weberMitAbwesenheiten,
} from "./abwesenheit-testhilfen.ts";
import { type Json, json, nachtrag, type Person, um } from "./monat-testhilfen.ts";

const PFAD = "/api/v1/arbeitszeit/heute";
const lesen = async (wer: Pick<Person, "anfrage">) => json(await wer.anfrage(PFAD));
type Weber = Awaited<ReturnType<typeof weberMitAbwesenheiten>>;

const stempel = async (wer: Person, art: string, zeit: string) =>
  expect((await nachtrag(wer, { art, zeitpunkt: um(zeit), grund: "Zettel" })).status).toBe(201);
const stand = async (w: Weber, wer: Person) =>
  ((await lesen(w.jonas)).personen as Json[]).find((p) => p.nutzerId === wer.nutzerId);

/** A published shift from 22:00 to 6:00 */
const nachtschicht = async (w: Weber, wer: Person, tag: string) => {
  await w.jonas.anfrage("/api/v1/betrieb/module", { method: "PATCH", body: { dienstplan: true } });
  const standorte = await json(await w.jonas.anfrage("/api/v1/standorte"));
  const standortId = (standorte.standorte as Json[])[0]?.standortId;
  const zeiten = { beginnMinute: 22 * 60, endeMinute: 6 * 60, pauseMinuten: 30 };
  await w.jonas.anfrage("/api/v1/dienstplan/schichten", {
    body: { standortId, nutzerId: wer.nutzerId, tag, ...zeiten, rolle: "Montage" },
  });
  await w.jonas.anfrage("/api/v1/dienstplan/veroeffentlichen", { body: { standortId, tag } });
};

/** Friday, 20 November 2026, 9:00 */
describe("today in the business (#138)", () => {
  it("says for everyone who stamps where they stand, sorted by name", async () => {
    const w = await weberMitAbwesenheiten();
    await stempel(w.sandra, "kommen", "2026-11-20T07:30:00+01:00");
    await stempel(w.anna, "kommen", "2026-11-20T06:00:00+01:00");
    await stempel(w.anna, "pause_beginn", "2026-11-20T08:45:00+01:00");
    await stempel(w.lohn, "kommen", "2026-11-20T05:00:00+01:00");
    await stempel(w.lohn, "gehen", "2026-11-20T08:00:00+01:00");

    const personen = (await lesen(w.jonas)).personen as Json[];
    expect(personen.map((p) => p.name)).toEqual(
      [...personen.map((p) => p.name)].sort((a, b) => String(a).localeCompare(String(b), "de")),
    );
    expect(await stand(w, w.sandra)).toMatchObject({
      stand: "arbeitet",
      zeit: um("2026-11-20T07:30:00+01:00"),
    });
    expect(await stand(w, w.anna)).toMatchObject({
      stand: "pause",
      zeit: um("2026-11-20T08:45:00+01:00"),
    });
    expect(await stand(w, w.lohn)).toMatchObject({
      stand: "gegangen",
      zeit: um("2026-11-20T08:00:00+01:00"),
    });
    expect(await stand(w, w.max)).toMatchObject({ stand: "nicht_da", zeit: null });
  });

  it("shows a sickness only as absent, never its kind (Art. 9 DSGVO)", async () => {
    const w = await weberMitAbwesenheiten();
    await angelegt(krank(w.sandra));
    expect(await stand(w, w.sandra)).toEqual({
      nutzerId: w.sandra.nutzerId,
      name: "sandra",
      stand: "abwesend",
      zeit: null,
    });
    expect(JSON.stringify(await lesen(w.jonas))).not.toContain("krank");
  });

  it("names who is planned but not there once the shift has begun, published shifts only", async () => {
    const w = await weberMitAbwesenheiten();
    await w.jonas.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { dienstplan: true },
    });
    const standorte = await json(await w.jonas.anfrage("/api/v1/standorte"));
    const standortId = (standorte.standorte as Json[])[0]?.standortId;
    const schicht = { standortId, nutzerId: w.max.nutzerId, tag: "2026-11-20" };
    const angelegte = await w.jonas.anfrage("/api/v1/dienstplan/schichten", {
      body: {
        ...schicht,
        beginnMinute: 8 * 60,
        endeMinute: 16 * 60,
        pauseMinuten: 30,
        rolle: "Montage",
      },
    });
    expect(angelegte.status).toBe(201);
    expect(await stand(w, w.max)).toMatchObject({ stand: "nicht_da" });
    await w.jonas.anfrage("/api/v1/dienstplan/veroeffentlichen", {
      body: { standortId, tag: "2026-11-20" },
    });
    expect(await stand(w, w.max)).toMatchObject({
      stand: "erwartet",
      zeit: um("2026-11-20T08:00:00+01:00"),
    });
  });

  it("lists what there is to do: open stamps, findings, requests, unconfirmed months", async () => {
    const w = await weberMitAbwesenheiten();
    // Wednesday: eleven hours without a break; Thursday: never left
    await stempel(w.max, "kommen", "2026-11-18T07:00:00+01:00");
    await stempel(w.max, "gehen", "2026-11-18T18:00:00+01:00");
    await stempel(w.sandra, "kommen", "2026-11-19T08:00:00+01:00");
    await angelegt(antrag(w.sandra, { art: "urlaub", von: "2026-12-01", bis: "2026-12-02" }));

    const heute = await lesen(w.jonas);
    expect(heute.offen).toEqual([
      { nutzerId: w.sandra.nutzerId, name: "sandra", tag: "2026-11-19" },
    ]);
    // with what it is and its norm (DESIGN.md, "Befund mit Norm")
    expect(heute.befunde).toContainEqual({
      nutzerId: w.max.nutzerId,
      name: "max",
      tag: "2026-11-18",
      befunde: expect.arrayContaining([
        expect.objectContaining({ schwere: "verstoss", norm: expect.stringContaining("ArbZG") }),
      ]),
    });
    // a day with an open stamp stands there once, not again among the findings
    expect(heute.befunde).not.toContainEqual(expect.objectContaining({ tag: "2026-11-19" }));
    expect(heute.antraege).toBe(1);
    // October: Sandra's night shift and the 6th are not confirmed
    expect(heute.unbestaetigt).toEqual({ monat: "2026-10", anzahl: 1 });
  });

  it("has nothing to do for a business without open points", async () => {
    const w = await weberMitAbwesenheiten();
    await w.sandra.anfrage("/api/v1/arbeitszeit/monat/bestaetigen", { body: { monat: "2026-10" } });
    expect(await lesen(w.jonas)).toMatchObject({
      offen: [],
      befunde: [],
      antraege: 0,
      unbestaetigt: { anzahl: 0 },
    });
  });

  it("does not call a night shift that still runs an open stamp", async () => {
    const w = await weberMitAbwesenheiten();
    await stempel(w.sandra, "kommen", "2026-11-19T22:00:00+01:00");
    expect((await lesen(w.jonas)).offen).toEqual([]);
    expect(await stand(w, w.sandra)).toMatchObject({ stand: "arbeitet" });
  });

  it("reads a night shift that ended this morning as gone, not as never there", async () => {
    const w = await weberMitAbwesenheiten();
    await stempel(w.max, "kommen", "2026-11-19T22:00:00+01:00");
    await stempel(w.max, "gehen", "2026-11-20T06:00:00+01:00");
    expect(await stand(w, w.max)).toMatchObject({
      stand: "gegangen",
      zeit: um("2026-11-20T06:00:00+01:00"),
    });
  });

  it("keeps a night shift planned yesterday as expected while it runs", async () => {
    const w = await weberMitAbwesenheiten();
    await nachtschicht(w, w.max, "2026-11-19");
    w.server.stelleUhr(um("2026-11-20T01:00:00+01:00"));
    expect(await stand(w, w.max)).toMatchObject({ stand: "erwartet" });
    // once it is over, it is nobody's "not here yet" any more
    w.server.stelleUhr(um("2026-11-20T07:00:00+01:00"));
    expect(await stand(w, w.max)).toMatchObject({ stand: "nicht_da" });
  });

  it("expects for tonight's shift one who worked last night", async () => {
    const w = await weberMitAbwesenheiten();
    await stempel(w.max, "kommen", "2026-11-19T22:00:00+01:00");
    await stempel(w.max, "gehen", "2026-11-20T06:00:00+01:00");
    await nachtschicht(w, w.max, "2026-11-20");
    w.server.stelleUhr(um("2026-11-20T23:00:00+01:00"));
    expect(await stand(w, w.max)).toMatchObject({ stand: "erwartet" });
  });

  it("does not expect after midnight one who was there and left before it", async () => {
    const w = await weberMitAbwesenheiten();
    await nachtschicht(w, w.max, "2026-11-19");
    w.server.stelleUhr(um("2026-11-20T01:00:00+01:00"));
    await stempel(w.max, "kommen", "2026-11-19T22:00:00+01:00");
    await stempel(w.max, "gehen", "2026-11-19T23:30:00+01:00");
    expect(await stand(w, w.max)).toMatchObject({ stand: "nicht_da" });
  });

  it("keeps what one who has left still leaves to do: open stamp and unconfirmed month", async () => {
    const w = await weberMitAbwesenheiten();
    await stempel(w.max, "kommen", "2026-11-17T08:00:00+01:00");
    const austritt = async (wer: Person, letzterTag: string) =>
      w.jonas.anfrage(`/api/v1/mitglieder/${wer.nutzerId}/austritt`, {
        method: "PUT",
        body: { letzterTag },
      });
    await austritt(w.max, "2026-11-18");
    await austritt(w.sandra, "2026-11-01");
    const heute = await lesen(w.jonas);
    expect(heute.offen).toContainEqual(expect.objectContaining({ tag: "2026-11-17" }));
    expect(heute.unbestaetigt).toEqual({ monat: "2026-10", anzahl: 1 });
    // they are not there today
    expect((heute.personen as Json[]).map((p) => p.nutzerId)).not.toContain(w.max.nutzerId);
  });

  it("names a finding across the turn of the month once", async () => {
    const w = await weberMitAbwesenheiten();
    w.server.stelleUhr(um("2026-11-03T09:00:00+01:00"));
    await stempel(w.max, "kommen", "2026-10-31T16:00:00+01:00");
    await stempel(w.max, "gehen", "2026-10-31T23:00:00+01:00");
    await stempel(w.max, "kommen", "2026-11-01T08:30:00+01:00");
    await stempel(w.max, "gehen", "2026-11-01T12:00:00+01:00");
    const zeilen = ((await lesen(w.jonas)).befunde as Json[]).flatMap((tag) =>
      (tag.befunde as Json[]).map((b) => `${tag.tag} ${b.regel} ${b.norm}`),
    );
    expect(zeilen).toContain("2026-11-01 R-05 § 5 Abs. 1 ArbZG");
    expect(zeilen).toEqual([...new Set(zeilen)]);
  });

  it("keeps a finding that comes from a sickness from the planner (Art. 9 DSGVO)", async () => {
    const w = await weberMitAbwesenheiten();
    await genehmigt(w, w.sandra, { von: "2026-11-16", bis: "2026-11-19" });
    w.server.stelleUhr(um("2026-11-18T09:00:00+01:00"));
    await angelegt(krank(w.sandra, { art: "krank", bis: "2026-11-19" }));
    w.server.stelleUhr(um("2026-11-20T09:00:00+01:00"));
    const regeln = async (wer: Person) =>
      ((await lesen(wer)).befunde as Json[]).flatMap((tag) =>
        (tag.befunde as Json[]).map((b) => b.regel),
      );
    expect(await regeln(w.jonas)).toContain("R-24");
    expect(await regeln(w.anna)).not.toContain("R-24");
  });

  it("shows one on approved leave as absent, not as planned and missing", async () => {
    const w = await weberMitAbwesenheiten();
    await w.jonas.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { dienstplan: true },
    });
    const standorte = await json(await w.jonas.anfrage("/api/v1/standorte"));
    const standortId = (standorte.standorte as Json[])[0]?.standortId;
    const zeiten = { beginnMinute: 8 * 60, endeMinute: 16 * 60, pauseMinuten: 30 };
    await w.jonas.anfrage("/api/v1/dienstplan/schichten", {
      body: {
        standortId,
        nutzerId: w.max.nutzerId,
        tag: "2026-11-20",
        ...zeiten,
        rolle: "Montage",
      },
    });
    await w.jonas.anfrage("/api/v1/dienstplan/veroeffentlichen", {
      body: { standortId, tag: "2026-11-20" },
    });
    await genehmigt(w, w.max, { von: "2026-11-20", bis: "2026-11-20" });
    expect(await stand(w, w.max)).toMatchObject({ stand: "abwesend" });
  });

  it("answers owner and planner, nobody else, and only about their own business", async () => {
    const w = await weberMitAbwesenheiten();
    expect((await w.anna.anfrage(PFAD)).status).toBe(200);
    for (const wer of [w.sandra, w.lohn]) expect((await wer.anfrage(PFAD)).status).toBe(403);
    expect((await w.server.browser().anfrage(PFAD)).status).toBe(401);
    const fremd = await w.server.inhaberMitBetrieb("Elbblick", "mia");
    const personen = (await lesen(fremd)).personen as Json[];
    expect(personen.map((p) => p.nutzerId)).toEqual([fremd.nutzerId]);
  });
});
