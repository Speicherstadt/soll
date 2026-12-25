import { describe, expect, it } from "vitest";
import { lohndaten } from "../modules/arbeitszeit/index.ts";
import { genehmigt, weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import { cafe, um as cafeUm, TAG } from "./erinnerungen-testhilfen.ts";
import { testGeraet } from "./geraet-test-hilfen.ts";
import { type Json, json, nachtrag, um, weber } from "./monat-testhilfen.ts";
import { buchen, stand, stempeln, werkstatt } from "./stoppuhr-testhilfen.ts";
import { offlineTablet } from "./terminal-offline-testhilfen.ts";
import { betriebMitTerminal, gekoppelt, neuerServer, pinSetzen } from "./terminal-testhilfen.ts";
import { mitToken, tokenVon } from "./zugaenge-testhilfen.ts";

/* What „stempelt nicht“ (#141) changes for the owner's days, months, payroll and reminders */

const MONAT = "/api/v1/arbeitszeit/monat";
type Welt = Awaited<ReturnType<typeof weber>>;

const setzen = async (
  w: Pick<Welt, "jonas">,
  inhaber: Pick<Welt["jonas"], "anfrage"> = w.jonas,
) => {
  const pfad = `/api/v1/mitglieder/${w.jonas.nutzerId}/stempelausnahme`;
  expect((await inhaber.anfrage(pfad, { method: "PUT" })).status).toBe(204);
};
const uebersicht = async (w: Welt, monat: string) => {
  const liste = await json(await w.jonas.anfrage(`${MONAT}/uebersicht?monat=${monat}`));
  return (liste.personen as Json[]).map((p) => p.nutzerId);
};
const lohn = (w: Welt, monat: string) =>
  lohndaten(w.server.db, w.jonas.betriebId, monat, "2027-02-02");
const eigenerMonat = async (w: Welt, monat: string) =>
  json(await w.jonas.anfrage(`${MONAT}?monat=${monat}`));

/** Payroll waits for the month, so it is in the list, its page offers to close it, and that works */
const offenUndAbschliessbar = async (w: Welt, monat: string) => {
  expect(lohn(w, monat).offen).toContain(w.jonas.nutzerId);
  expect(await uebersicht(w, monat)).toContain(w.jonas.nutzerId);
  expect((await eigenerMonat(w, monat)).ohneStempeln).toBe(false);
  const antwort = await w.jonas.anfrage(`${MONAT}/abschliessen`, {
    body: { monat, nutzerId: w.jonas.nutzerId, grund: "Abschluss für die Lohnabrechnung" },
  });
  expect(antwort.status, await antwort.text()).toBeLessThan(300);
  expect(lohn(w, monat).offen).not.toContain(w.jonas.nutzerId);
};

describe("the months of an owner who does not stamp", () => {
  it("are neither listed nor waited for from the first whole one, not before", async () => {
    const w = await weber();
    await setzen(w);
    w.server.stelleUhr(um("2027-02-02T09:00:00+01:00"));
    // November began before the mark: it stays as it was
    expect(await uebersicht(w, "2026-11")).toContain(w.jonas.nutzerId);
    expect(lohn(w, "2026-11").offen).toContain(w.jonas.nutzerId);
    expect((await eigenerMonat(w, "2026-11")).ohneStempeln).toBe(false);
    for (const monat of ["2026-12", "2027-01"]) {
      expect(await uebersicht(w, monat)).not.toContain(w.jonas.nutzerId);
      expect(await uebersicht(w, monat)).toContain(w.sandra.nutzerId);
      expect(lohn(w, monat).offen).not.toContain(w.jonas.nutzerId);
      expect(lohn(w, monat).ohneModell).toEqual([]);
      expect((await eigenerMonat(w, monat)).ohneStempeln).toBe(true);
    }
  });

  it("come back with a stamp in them, which is taken, checked and exported as ever", async () => {
    const w = await weber();
    await setzen(w);
    w.server.stelleUhr(um("2026-12-07T07:00:00+01:00"));
    const kommen = await w.jonas.anfrage("/api/v1/arbeitszeit/stempelungen", {
      body: { art: "kommen" },
    });
    expect(kommen.status).toBe(201);
    w.server.stelleUhr(um("2026-12-07T18:30:00+01:00"));
    const { token } = await tokenVon(w.jonas);
    const gehen = await mitToken(w.server, token)("/api/v1/arbeitszeit/stempelungen", {
      body: { art: "gehen" },
    });
    expect(gehen.status).toBe(201);
    w.server.stelleUhr(um("2027-01-04T09:00:00+01:00"));
    expect(await uebersicht(w, "2026-12")).toContain(w.jonas.nutzerId);
    expect(lohn(w, "2026-12").offen).toContain(w.jonas.nutzerId);
    const monat = await eigenerMonat(w, "2026-12");
    expect(monat.ohneStempeln).toBe(false);
    // 11:30 hours without a break
    const normen = ((monat.inhalt as Json).befunde as Json[]).map((b) => b.regel ?? b.norm);
    expect(normen.length).toBeGreaterThan(1);
    const csv = await w.jonas.anfrage(
      "/api/v1/arbeitszeit/pruefexport?von=2026-12-01&bis=2026-12-31&format=csv",
    );
    expect(csv.status).toBe(200);
    expect(await csv.text()).toContain("07:00");
  });

  it("keep the records from before", async () => {
    const w = await weber();
    await nachtrag(w.jonas, {
      art: "kommen",
      zeitpunkt: um("2026-10-05T08:00:00+02:00"),
      grund: "x",
    });
    await nachtrag(w.jonas, {
      art: "gehen",
      zeitpunkt: um("2026-10-05T12:00:00+02:00"),
      grund: "x",
    });
    const vorher = await eigenerMonat(w, "2026-10");
    await setzen(w);
    expect(await eigenerMonat(w, "2026-10")).toEqual(vorher);
    expect(await uebersicht(w, "2026-10")).toContain(w.jonas.nutzerId);
  });

  it("come back with approved leave in them, and payroll names an owner without a model", async () => {
    const w = await weberMitAbwesenheiten();
    const karin = await w.server.eingeladen(w.jonas, "inhaber", "karin");
    for (const person of [w.jonas, karin]) {
      await setzen({ jonas: person } as unknown as Welt, w.jonas);
      await genehmigt(w, person, { von: "2026-12-07", bis: "2026-12-11" });
    }
    w.server.stelleUhr(um("2027-02-02T09:00:00+01:00"));
    expect(await uebersicht(w, "2026-12")).toEqual(
      expect.arrayContaining([w.jonas.nutzerId, karin.nutzerId]),
    );
    expect((await eigenerMonat(w, "2026-12")).ohneStempeln).toBe(false);
    expect(lohn(w, "2026-12").offen).toContain(w.jonas.nutzerId);
    expect(lohn(w, "2026-12").ohneModell).toEqual([karin.nutzerId]);
    // the month after has nothing in it again
    expect(await uebersicht(w, "2027-01")).not.toContain(karin.nutzerId);
    expect((await eigenerMonat(w, "2027-01")).ohneStempeln).toBe(true);
  });

  it("can be closed whenever payroll waits for them: after a stamp by mistake was removed", async () => {
    const w = await weber();
    await setzen(w);
    w.server.stelleUhr(um("2026-12-07T09:00:00+01:00"));
    const { stempelId } = await stempeln(w.jonas, "kommen");
    const weg = await w.jonas.anfrage(`/api/v1/arbeitszeit/stempelungen/${stempelId}/entfernen`, {
      body: { grund: "Versehen" },
    });
    expect(weg.status).toBeLessThan(300);
    w.server.stelleUhr(um("2027-02-02T09:00:00+01:00"));
    await offenUndAbschliessbar(w, "2026-12");
  });

  it("can be closed on both sides of a night shift across the end of the month", async () => {
    const w = await weber();
    await setzen(w);
    w.server.stelleUhr(um("2027-01-04T09:00:00+01:00"));
    for (const [art, zeit] of [
      ["kommen", "2026-12-31T20:00:00+01:00"],
      ["gehen", "2027-01-01T02:00:00+01:00"],
    ] as const)
      expect((await nachtrag(w.jonas, { art, zeitpunkt: um(zeit), grund: "x" })).status).toBe(201);
    w.server.stelleUhr(um("2027-02-02T09:00:00+01:00"));
    await offenUndAbschliessbar(w, "2026-12");
    await offenUndAbschliessbar(w, "2027-01");
  });

  it("count again from the month in which the owner becomes an employee", async () => {
    const w = await weber();
    const karin = await w.server.eingeladen(w.jonas, "inhaber", "karin");
    await setzen(w);
    w.server.stelleUhr(um("2027-01-15T09:00:00+01:00"));
    expect((await w.server.rolleAendern(karin, w.jonas.nutzerId, "mitarbeiter")).status).toBe(204);
    w.server.stelleUhr(um("2027-02-02T09:00:00+01:00"));
    const offen = async (monat: string) =>
      (
        (await json(await karin.anfrage(`${MONAT}/uebersicht?monat=${monat}`))).personen as Json[]
      ).map((p) => p.nutzerId);
    expect(await offen("2026-12")).not.toContain(w.jonas.nutzerId);
    expect(await offen("2027-01")).toContain(w.jonas.nutzerId);
    expect(lohn(w, "2027-01").offen).toContain(w.jonas.nutzerId);
  });

  it("leave out an owner who was marked on the day they joined and left again", async () => {
    const w = await weber();
    w.server.stelleUhr(um("2026-12-03T09:00:00+01:00"));
    const karin = await w.server.eingeladen(w.jonas, "inhaber", "karin");
    await w.jonas.anfrage(`/api/v1/mitglieder/${karin.nutzerId}/stempelausnahme`, {
      method: "PUT",
    });
    await w.server.ausscheiden(w.jonas, karin.nutzerId, "2026-12-15");
    w.server.stelleUhr(um("2027-01-04T09:00:00+01:00"));
    expect(await uebersicht(w, "2026-12")).not.toContain(karin.nutzerId);
  });
});

describe("a stamp made all the same", () => {
  it("is taken from the queue of a phone, also one from before the mark", async () => {
    const w = await weber();
    const handy = await testGeraet();
    await w.jonas.anfrage(`/api/v1/arbeitszeit/geraete/${handy.geraetId}`, {
      method: "PUT",
      body: { schluessel: handy.schluessel },
    });
    await setzen(w);
    const um8 = um("2026-11-20T08:00:00+01:00");
    w.server.stelleUhr(um("2026-11-20T10:00:00+01:00"));
    const antwort = await w.jonas.anfrage("/api/v1/arbeitszeit/stempelungen/offline", {
      body: await handy.offline(1, "kommen", um8, um("2026-11-20T10:00:00+01:00")),
    });
    expect(antwort.status).toBe(201);
    expect(await json(antwort)).toMatchObject({ art: "kommen", zeitpunkt: um8 });
  });

  it("is taken from the terminal, with a network and without", async () => {
    const server = neuerServer();
    const { inhaber } = await betriebMitTerminal(server);
    await pinSetzen(inhaber, inhaber.nutzerId, "592738");
    const geraet = await gekoppelt(server, inhaber);
    const offline = await offlineTablet(geraet);
    await offline.anmelden();
    await setzen({ jonas: inhaber } as unknown as Welt);
    const antwort = await offline.stempeln({ nummer: 1, ausweis: { pin: "592738" } });
    expect(antwort.status).toBe(201);
    const live = await geraet.anfrage("/api/v1/kiosk/stempeln", {
      body: { ausweis: { pin: "592738" }, art: "gehen" },
    });
    expect(live.status).toBe(201);
    const tag = await json(await inhaber.anfrage("/api/v1/arbeitszeit/tag"));
    expect((tag.stempelungen as Json[]).map((s) => s.art)).toEqual(["kommen", "gehen"]);
  });

  it("is the only working time the stopwatch holds a day against", async () => {
    const w = await werkstatt();
    const inhaber = w.weber;
    const buchung = {
      projektId: null,
      taetigkeitId: "fahrt",
      ende: um("2026-11-20T09:00:00+01:00"),
    };
    w.server.stelleUhr(um("2026-11-20T12:00:00+01:00"));
    await buchen(inhaber, { ...buchung, beginn: um("2026-11-20T08:00:00+01:00") });
    expect((await stand(inhaber)).hinweis).toMatchObject({ ueberMinuten: 60 });
    await setzen({ jonas: inhaber } as unknown as Welt);
    expect(await stand(inhaber)).toMatchObject({
      gebuchtMinuten: 60,
      gestempeltMinuten: null,
      hinweis: null,
      luecken: null,
    });
    await stempeln(inhaber, "kommen");
    w.server.stelleUhr(um("2026-11-20T12:30:00+01:00"));
    expect(await stand(inhaber)).toMatchObject({ gestempeltMinuten: 30 });
  });
});

describe("reminders", () => {
  it("ask an owner who does not stamp for nothing, and everyone else as before", async () => {
    const c = await cafe();
    await c.stempeln(c.mia, "kommen", cafeUm(TAG, "07:00"));
    await c.abonnieren(c.tom, "tom");
    await c.stempeln(c.tom, "kommen", cafeUm(TAG, "07:00"));
    await setzen({ jonas: c.mia } as unknown as Welt);
    const lauf = await c.lauf(cafeUm(TAG, "17:00"));
    expect(lauf.map((g) => g.nutzerId)).toEqual([c.tom.nutzerId]);
    expect(await c.lauf(um("2027-01-01T09:00:00+01:00"))).not.toContainEqual(
      expect.objectContaining({ nutzerId: c.mia.nutzerId }),
    );
  });
});

describe("the Auskunft (Art. 15 DSGVO)", () => {
  it("names the days in which the person did not stamp", async () => {
    const w = await weber();
    await setzen(w);
    const auskunft = await json(await w.jonas.anfrage("/api/v1/auskunft"));
    expect(auskunft.mitgliedschaft).toMatchObject({
      stempeltNicht: [{ ab: "2026-11-20", bis: null }],
    });
  });
});
