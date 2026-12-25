import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { testServer } from "../test-server.ts";
import { AL, einstellen, MONAT, novemberBeiWeber } from "./auslastung-testhilfen.ts";
import { anlegen, json, mitProjektzeit, PZ } from "./projektzeit-testhilfen.ts";
import { buchen, type Person, starten, stoppen, um } from "./stoppuhr-testhilfen.ts";

/** A person's own booked month without the module Arbeitszeit (#146) */
const gebucht = (person: Person, monat = MONAT) => person.anfrage(`${AL}/gebucht?monat=${monat}`);
const werte = async (person: Person, monat = MONAT) =>
  (await json(await gebucht(person, monat))).eigene;

const arbeitszeit = async (inhaber: Person, an: boolean) => {
  const antwort = await inhaber.anfrage("/api/v1/betrieb/module", {
    method: "PATCH",
    body: { arbeitszeit: an },
  });
  expect(antwort.status).toBe(200);
};

/** A business without employees that books project time only: customer, order, billable activity */
const soloBetrieb = async (server: ReturnType<typeof testServer>, name: string, slug: string) => {
  const inhaber = await mitProjektzeit(server, name, slug);
  await arbeitszeit(inhaber, false);
  const kunde = await anlegen(inhaber, "/kunden", { name: "Elbhof" });
  const projekt = await anlegen(inhaber, "/projekte", { kundeId: kunde.kundeId, name: "Website" });
  const design = await anlegen(inhaber, "/taetigkeiten", { name: "Design" });
  const auftrag = {
    projektId: projekt.projektId as string,
    taetigkeitId: design.taetigkeitId as string,
  };
  return { inhaber, auftrag };
};

const solo = async () => {
  const server = testServer();
  server.stelleUhr(um("18:00"));
  const { inhaber: mara, auftrag } = await soloBetrieb(server, "Studio Mara", "mara");
  return { server, mara, auftrag };
};
const intern = { projektId: null, taetigkeitId: "fahrt" };

describe("one's own booked month without Arbeitszeit (#146)", () => {
  it("shows the running month of a business of one, billable and internal apart", async () => {
    const { mara, auftrag } = await solo();
    await buchen(mara, { ...auftrag, beginn: um("08:00"), ende: um("11:00") });
    await buchen(mara, { ...intern, beginn: um("11:00"), ende: um("12:00") });
    const antwort = await gebucht(mara);
    expect(antwort.status).toBe(200);
    expect(await json(antwort)).toEqual({
      monat: MONAT,
      eigene: {
        gebuchtMinuten: 240,
        abrechenbarMinuten: 180,
        internMinuten: 60,
        abrechenbarProzent: 75,
      },
    });
    expect(await werte(mara, "2026-10")).toMatchObject({
      gebuchtMinuten: 0,
      abrechenbarProzent: null,
    });
    expect((await mara.anfrage(`${AL}/gebucht`)).status).toBe(400);
    expect((await gebucht(mara, "2026-13")).status).toBe(400);
  });

  it("gives owner and external staff their own only, and the owner nothing of the others", async () => {
    const { server, mara, auftrag } = await solo();
    const ole = await server.eingeladen(mara, "extern", "ole");
    const tim = await server.eingeladen(mara, "extern", "tim");
    await buchen(mara, { ...auftrag, beginn: um("08:00"), ende: um("09:00") });
    await buchen(ole, { ...auftrag, beginn: um("08:00"), ende: um("10:00") });
    await buchen(tim, { ...intern, beginn: um("08:00"), ende: um("13:00") });
    expect(await werte(mara)).toMatchObject({ gebuchtMinuten: 60, abrechenbarMinuten: 60 });
    expect(await werte(ole)).toMatchObject({ gebuchtMinuten: 120, abrechenbarMinuten: 120 });
    expect(await werte(tim)).toMatchObject({ gebuchtMinuten: 300, internMinuten: 300 });
    // nobody else's can be asked for, and three people do not make a team here
    expect(
      (await mara.anfrage(`${AL}/gebucht?monat=${MONAT}&nutzerId=${ole.nutzerId}`)).status,
    ).toBe(400);
    server.stelleUhr(um("09:00", "2026-12-02"));
    for (const pfad of ["", "/personen", "/ich"])
      expect((await mara.anfrage(`${AL}${pfad}?monat=${MONAT}`)).status, pfad).toBe(403);
    expect(await json(await mara.anfrage(`${AL}?monat=${MONAT}`))).toEqual({
      fehler: "modul_aus",
      modul: "arbeitszeit",
    });
  });

  it("takes no switch per person, and one left on from before counts for nothing", async () => {
    const { server, mara } = await solo();
    const ole = await server.eingeladen(mara, "extern", "ole");
    expect((await einstellen(mara, true)).status).toBe(403);
    await arbeitszeit(mara, true);
    expect((await einstellen(mara, true)).status).toBe(200);
    await arbeitszeit(mara, false);
    expect((await json(await ole.anfrage("/api/v1/betrieb"))).auswertungJePersonSeit).toBeNull();
    expect((await mara.anfrage(`${AL}/personen?monat=${MONAT}`)).status).toBe(403);
    const einzeln = `${PZ}/auswertung?von=2026-11-01&bis=2026-11-30&nutzerId=${ole.nutzerId}`;
    expect((await mara.anfrage(einzeln)).status).toBe(403);
  });

  it("follows a corrected and a removed booking", async () => {
    const { mara, auftrag } = await solo();
    const eine = await buchen(mara, { ...auftrag, beginn: um("08:00"), ende: um("11:00") });
    const andere = await buchen(mara, { ...intern, beginn: um("11:00"), ende: um("12:00") });
    const kuerzer = { method: "PATCH", body: { ende: um("09:30") } };
    expect((await mara.anfrage(`${PZ}/buchungen/${eine.buchungId}`, kuerzer)).status).toBe(200);
    expect(await werte(mara)).toMatchObject({ gebuchtMinuten: 150, abrechenbarMinuten: 90 });
    const weg = await mara.anfrage(`${PZ}/buchungen/${andere.buchungId}`, { method: "DELETE" });
    expect(weg.ok).toBe(true);
    expect(await werte(mara)).toMatchObject({ gebuchtMinuten: 90, abrechenbarProzent: 100 });
  });

  it("counts the stopwatch over the month's end like the utilisation", async () => {
    const { server, mara, auftrag } = await solo();
    server.stelleUhr(um("23:00", "2026-11-30"));
    await starten(mara, auftrag);
    server.stelleUhr(um("23:45", "2026-11-30"));
    expect(await werte(mara)).toMatchObject({ gebuchtMinuten: 45 });
    // the month has ended: the booking counts once it is stopped, whole, in the month it began
    server.stelleUhr(um("00:30", "2026-12-01"));
    expect(await werte(mara)).toMatchObject({ gebuchtMinuten: 0 });
    await stoppen(mara);
    expect(await werte(mara)).toMatchObject({ gebuchtMinuten: 90 });
    expect(await werte(mara, "2026-12")).toMatchObject({ gebuchtMinuten: 0 });
  });

  it("is refused to every role with Arbeitszeit, whatever the switch says", async () => {
    const { server, weber, sandra } = await novemberBeiWeber();
    const rollen = ["planer", "lohnbuero", "betriebsrat", "extern"];
    const andere = await Promise.all(rollen.map((r) => server.eingeladen(weber, r, r)));
    const alleAbgelehnt = async () => {
      for (const person of [weber, sandra, ...andere]) {
        const antwort = await gebucht(person);
        expect(antwort.status).toBe(403);
        expect(await json(antwort)).toEqual({ fehler: "arbeitszeit_an" });
      }
    };
    await alleAbgelehnt();
    await einstellen(weber, true);
    await alleAbgelehnt();
  });

  it("shows no business another's bookings, also to one person in both", async () => {
    const { server, mara, auftrag } = await solo();
    await buchen(mara, { ...auftrag, beginn: um("08:00"), ende: um("11:00") });
    const { inhaber: jan } = await soloBetrieb(server, "Studio Jan", "jan");
    expect(await werte(jan)).toMatchObject({ gebuchtMinuten: 0 });
    // the same person's rows of another business stay out as well
    server.sqlite
      .query("UPDATE projektzeiten SET nutzer_id = ? WHERE nutzer_id = ?")
      .run(jan.nutzerId, mara.nutzerId);
    expect(await werte(jan)).toMatchObject({ gebuchtMinuten: 0 });
  });
});

describe("the evaluation per person once Arbeitszeit comes on (#146, § 87 Abs. 1 Nr. 6 BetrVG)", () => {
  const seit = async (person: Person) =>
    (await json(await person.anfrage("/api/v1/betrieb"))).auswertungJePersonSeit;
  const einrichten = async (inhaber: Person, beschaeftigte: boolean) => {
    const fragen = { beschaeftigte, schichten: false, kunden: true, stempelort: false };
    const body = { name: "Studio Mara", land: "HH", fragen };
    const antwort = await inhaber.anfrage("/api/v1/einrichtung/betrieb", { method: "PUT", body });
    expect(antwort.status).toBe(200);
  };
  /** The per person view switched on, at 18:00, in a business with Arbeitszeit */
  const eingeschaltet = async () => {
    const { server, mara } = await solo();
    await arbeitszeit(mara, true);
    expect((await einstellen(mara, true)).status).toBe(200);
    expect(await seit(mara)).toBe(um("18:00"));
    return { server, mara };
  };
  /** The last write of the business in the audit chain */
  const letztes = (server: ReturnType<typeof testServer>, betriebId: string) => {
    const { inhalt } = server.sqlite
      .query(
        "SELECT i.inhalt FROM audit_glieder g JOIN audit_inhalte i USING (betrieb_id, seq) WHERE g.betrieb_id = ? AND g.tabelle = 'betriebe' ORDER BY g.seq DESC LIMIT 1",
      )
      .get(betriebId) as { inhalt: string };
    return JSON.parse(inhalt);
  };

  it("is off until the owner decides again, whichever way Arbeitszeit came on", async () => {
    const { server, mara } = await eingeschaltet();
    const wege = [
      () => arbeitszeit(mara, true),
      () => einrichten(mara, true),
      // the first employee: Soll switches Arbeitszeit on itself
      async () => {
        await server.eingeladen(mara, "mitarbeiter", "tom");
      },
    ];
    for (const einschalten of wege) {
      await einstellen(mara, true);
      await arbeitszeit(mara, false);
      await einschalten();
      expect(await seit(mara)).toBeNull();
      // in the same write as the module, in the chain
      expect(letztes(server, mara.betriebId)).toMatchObject({
        modulArbeitszeit: true,
        auswertungJePersonSeit: null,
      });
    }
    expect((await mara.anfrage(`${AL}/personen?monat=${MONAT}`)).status).toBe(403);
    expect(kettePruefen(server.db, mara.betriebId)).toEqual([]);
  });

  it("stays on when Arbeitszeit is saved again while it is on", async () => {
    const { server, mara } = await eingeschaltet();
    await arbeitszeit(mara, true);
    await einrichten(mara, true);
    await server.eingeladen(mara, "mitarbeiter", "tom");
    expect(await seit(mara)).toBe(um("18:00"));
  });
});
