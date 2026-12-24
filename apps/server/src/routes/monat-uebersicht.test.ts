import { describe, expect, it } from "vitest";
import { aussondern } from "../modules/arbeitszeit/index.ts";
import type { Nachricht } from "../modules/mail/index.ts";
import { testServer } from "../test-server.ts";
import { angelegt, genehmigt, krank, weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import {
  abschliessen,
  bestaetigen,
  JETZT,
  type Json,
  json,
  type Person,
  pruefen,
  um,
  weber,
} from "./monat-testhilfen.ts";

const PFAD = "/api/v1/arbeitszeit/monat/uebersicht";
const lesen = (wer: Pick<Person, "anfrage">, monat = "2026-10") =>
  wer.anfrage(`${PFAD}?monat=${monat}`);
const personen = async (wer: Pick<Person, "anfrage">, monat?: string) =>
  (await json(await lesen(wer, monat))).personen as Json[];
const zeile = async (wer: Person, nutzerId: string, monat?: string) =>
  (await personen(wer, monat)).find((person) => person.nutzerId === nutzerId);
const gesammelt = (wer: Person, nutzerId: string, mehr: Json = {}) =>
  abschliessen(wer, nutzerId, { gesammelt: true, ...mehr });

/** Weber without Sandra's night shift: nothing about her October needs a look */
const unauffaellig = async (optionen: Parameters<typeof weber>[0] = {}) => {
  const w = await weber(optionen);
  for (const id of [w.ids.nachtKommen, w.ids.nachtGehen])
    await w.sandra.anfrage(`/api/v1/arbeitszeit/stempelungen/${id}/entfernen`, {
      body: { grund: "falscher Tag" },
    });
  return w;
};

describe("everyone's month in one list (#213)", () => {
  it("shows confirmed, closed, open days, findings and balance as the month itself does", async () => {
    const w = await unauffaellig();
    const vorher = await personen(w.jonas);
    expect(vorher.map((p) => p.name)).toEqual(["Inhaber Weber Haustechnik", "sandra"]);
    expect(await zeile(w.jonas, w.sandra.nutzerId)).toMatchObject({
      bestaetigung: null,
      abgeschlossenAm: null,
      gesammelt: false,
    });
    await bestaetigen(w.sandra);
    const monat = await json(
      await w.jonas.anfrage(
        `/api/v1/arbeitszeit/monat?monat=2026-10&nutzerId=${w.sandra.nutzerId}`,
      ),
    );
    expect(await zeile(w.jonas, w.sandra.nutzerId)).toEqual({
      nutzerId: w.sandra.nutzerId,
      name: "sandra",
      bestaetigung: { am: (monat.bestaetigung as Json).am, gueltig: true },
      abgeschlossenAm: null,
      offeneTage: [],
      abschliessbarAb: null,
      verstoesse: 0,
      hinweise: 0,
      saldoMinuten: ((monat.inhalt as Json).summen as Json).saldoMinuten,
      gesammelt: true,
    });
    await abschliessen(w.jonas, w.sandra.nutzerId);
    expect(await zeile(w.jonas, w.sandra.nutzerId)).toMatchObject({
      abgeschlossenAm: expect.any(Number),
      gesammelt: false,
    });
  });

  it("offers neither a finding, a change after confirming nor an open shift for closing together", async () => {
    const w = await unauffaellig();
    await bestaetigen(w.sandra);
    await w.jonas.anfrage(`/api/v1/arbeitszeit/stempelungen/${w.ids.gehen}`, {
      method: "PATCH",
      body: { art: "gehen", zeitpunkt: um("2026-10-06T22:00:00+02:00"), grund: "Baustelle" },
    });
    expect(await zeile(w.jonas, w.sandra.nutzerId)).toMatchObject({
      bestaetigung: { gueltig: false },
      gesammelt: false,
    });
    await bestaetigen(w.sandra);
    const befund = await zeile(w.jonas, w.sandra.nutzerId);
    expect(befund).toMatchObject({ bestaetigung: { gueltig: true }, gesammelt: false });
    expect(befund?.verstoesse).toBeGreaterThan(0);
    await w.tag(w.sandra, [["kommen", "2026-10-13T08:00:00+02:00"]]);
    expect(await zeile(w.jonas, w.sandra.nutzerId)).toMatchObject({
      offeneTage: ["2026-10-13"],
      gesammelt: false,
    });
  });

  it("marks a running month, whose months nobody closes", async () => {
    const w = await unauffaellig();
    const daten = await json(await lesen(w.jonas, "2026-11"));
    expect(daten.vorbei).toBe(false);
    const alle = daten.personen as Json[];
    expect(alle).toHaveLength(4);
    expect(alle.every((person) => person.gesammelt === false)).toBe(true);
    const antwort = await gesammelt(w.jonas, w.sandra.nutzerId, { monat: "2026-11" });
    expect(antwort.status).toBe(409);
  });

  it("keeps someone who left with stamps in the month, and leaves out who joined after it", async () => {
    // Sandra's night shift ends on 1 November: her November records nothing all the same
    const w = await weber();
    const ids = async (monat?: string) => (await personen(w.jonas, monat)).map((p) => p.nutzerId);
    expect(await ids()).not.toContain(w.anna.nutzerId);
    w.server.sqlite.run("DELETE FROM mitgliedschaften WHERE nutzer_id = ?", [w.sandra.nutzerId]);
    expect(await ids()).toContain(w.sandra.nutzerId);
    expect(await ids("2026-11")).not.toContain(w.sandra.nutzerId);
    const antwort = await abschliessen(w.jonas, w.sandra.nutzerId, { grund: "ausgeschieden" });
    expect(antwort.status).toBe(201);
  });

  it("does not tell the planner a sickness by the findings (Art. 9 DSGVO)", async () => {
    const w = await weberMitAbwesenheiten();
    await genehmigt(w, w.sandra, { von: "2026-10-12", bis: "2026-10-16" });
    w.server.stelleUhr(um("2026-10-13T08:00:00+02:00"));
    await angelegt(krank(w.sandra, { art: "krank", bis: "2026-10-14" }));
    w.server.stelleUhr(JETZT);
    const inhaber = await zeile(w.jonas, w.sandra.nutzerId);
    const planer = await zeile(w.anna, w.sandra.nutzerId);
    const summe = (z: Json | undefined) => Number(z?.verstoesse) + Number(z?.hinweise);
    expect(summe(inhaber)).toBe(summe(planer) + 1);
  });

  it("counts no finding for a month whose content was removed (S-901)", async () => {
    const w = await weberMitAbwesenheiten();
    await genehmigt(w, w.sandra, { von: "2026-10-26", bis: "2026-11-06" });
    w.server.stelleUhr(um("2026-10-29T08:00:00+01:00"));
    await angelegt(krank(w.sandra, { art: "krank", bis: "2026-11-03" }));
    w.server.stelleUhr(JETZT);
    await bestaetigen(w.sandra);
    expect((await abschliessen(w.jonas, w.sandra.nutzerId)).status).toBe(201);
    const neujahr = um("2029-01-01T00:00:00+01:00");
    expect(aussondern(w.server.db, w.server.schreibDb, neujahr).ausgesondert).toHaveLength(1);
    expect(await zeile(w.jonas, w.sandra.nutzerId)).toMatchObject({
      saldoMinuten: null,
      verstoesse: 0,
      hinweise: 0,
    });
  });
});

describe("who gets the list", () => {
  it("owner and planner read it, every other role is refused", async () => {
    const w = await weber();
    expect((await lesen(w.jonas)).status).toBe(200);
    expect((await lesen(w.anna)).status).toBe(200);
    const rat = await w.server.eingeladen(w.jonas, "betriebsrat", "rat");
    const extern = await w.server.eingeladen(w.jonas, "extern", "extern");
    const geraet = await w.server.eingeladen(w.jonas, "mitarbeiter", "geraet");
    w.server.sqlite.run("UPDATE mitgliedschaften SET rolle = 'geraet' WHERE nutzer_id = ?", [
      geraet.nutzerId,
    ]);
    for (const wer of [w.sandra, w.lohn, rat, extern, geraet]) {
      const antwort = await lesen(wer);
      expect(antwort.status).toBe(403);
      expect(await json(antwort)).toEqual({ fehler: "keine_berechtigung" });
    }
    expect((await w.server.browser().anfrage(`${PFAD}?monat=2026-10`)).status).toBe(401);
    expect((await lesen(w.jonas, "2026-13")).status).toBe(400);
  });

  it("only the owner closes, also with several at once", async () => {
    const w = await unauffaellig();
    await bestaetigen(w.sandra);
    const rat = await w.server.eingeladen(w.jonas, "betriebsrat", "rat");
    const extern = await w.server.eingeladen(w.jonas, "extern", "extern");
    for (const wer of [w.anna, w.lohn, w.sandra, rat, extern])
      expect((await gesammelt(wer, w.sandra.nutzerId)).status).toBe(403);
    expect((await gesammelt(w.jonas, w.sandra.nutzerId)).status).toBe(201);
  });

  it("no business sees or closes another's months", async () => {
    const w = await unauffaellig();
    await bestaetigen(w.sandra);
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const tom = await w.server.eingeladen(mia, "mitarbeiter", "tom");
    const miasListe = (await personen(mia, "2026-11")).map((p) => p.nutzerId).sort();
    expect(miasListe).toEqual([mia.nutzerId, tom.nutzerId].sort());
    const jonasListe = (await personen(w.jonas, "2026-11")).map((p) => p.nutzerId);
    expect(jonasListe).not.toContain(tom.nutzerId);
    expect(await personen(mia)).toEqual([]);
    expect((await gesammelt(mia, w.sandra.nutzerId)).status).toBe(404);
  });

  it("is refused while working time is switched off", async () => {
    const server = testServer();
    const solo = await server.inhaberMitBetrieb("Lotsenbüro", "lotse");
    await solo.anfrage("/api/v1/betrieb/module", { method: "PATCH", body: { arbeitszeit: false } });
    expect(await json(await lesen(solo))).toEqual({ fehler: "modul_aus", modul: "arbeitszeit" });
  });
});

describe("closing several months", () => {
  it("does for each person what closing one does: own Prüfwert, own time sheet by mail", async () => {
    const mails: Nachricht[] = [];
    const w = await unauffaellig({
      mail: async (nachricht) => {
        mails.push(nachricht);
        return { ok: true };
      },
    });
    w.server.sqlite.run("UPDATE user SET email = 'sandra@weber.example' WHERE id = ?", [
      w.sandra.nutzerId,
    ]);
    await bestaetigen(w.sandra);
    await bestaetigen(w.jonas);
    const werte: string[] = [];
    for (const wer of [w.sandra, w.jonas]) {
      const antwort = await gesammelt(w.jonas, wer.nutzerId);
      expect(antwort.status).toBe(201);
      werte.push(((await json(antwort)).abschluss as Json).pruefwert as string);
    }
    expect(new Set(werte).size).toBe(2);
    for (const wert of werte)
      expect((await pruefen(w.server, w.jonas.betriebId, wert)).ergebnis).toBe("uebereinstimmend");
    expect(mails.map((mail) => mail.an)).toContain("sandra@weber.example");
  });

  it("refuses one with a finding by name of the reason and keeps the others closed", async () => {
    const w = await unauffaellig();
    await bestaetigen(w.jonas);
    // confirmed with a finding, after the owner loaded the list
    await w.tag(w.sandra, [
      ["kommen", "2026-10-20T06:00:00+02:00"],
      ["gehen", "2026-10-20T19:00:00+02:00"],
    ]);
    await bestaetigen(w.sandra);
    expect((await gesammelt(w.jonas, w.jonas.nutzerId)).status).toBe(201);
    const nein = await gesammelt(w.jonas, w.sandra.nutzerId);
    expect(nein.status).toBe(409);
    expect(await json(nein)).toEqual({ fehler: "auffaellig" });
    expect(await zeile(w.jonas, w.jonas.nutzerId)).toMatchObject({
      abgeschlossenAm: expect.any(Number),
    });
    // on its own the month still closes, as before
    expect((await abschliessen(w.jonas, w.sandra.nutzerId)).status).toBe(201);
  });

  it("refuses an unconfirmed month and takes no reason for several", async () => {
    const w = await unauffaellig();
    expect(await json(await gesammelt(w.jonas, w.sandra.nutzerId))).toEqual({
      fehler: "bestaetigung_fehlt",
    });
    expect((await gesammelt(w.jonas, w.sandra.nutzerId, { grund: "x" })).status).toBe(400);
  });

  it("closes once when two owners close at the same moment", async () => {
    const w = await unauffaellig();
    const mia = await w.server.eingeladen(w.jonas, "inhaber", "mia");
    await bestaetigen(w.sandra);
    const antworten = await Promise.all([
      gesammelt(w.jonas, w.sandra.nutzerId),
      gesammelt(mia, w.sandra.nutzerId),
      gesammelt(w.jonas, w.sandra.nutzerId),
    ]);
    expect(antworten.map((a) => a.status).sort()).toEqual([201, 409, 409]);
    for (const antwort of antworten.filter((a) => a.status === 409))
      expect(await json(antwort)).toEqual({ fehler: "abgeschlossen" });
    expect(
      w.server.sqlite
        .query("SELECT COUNT(*) AS n FROM monatsabschluesse WHERE schritt = 'abgeschlossen'")
        .get(),
    ).toEqual({ n: 1 });
  });
});
