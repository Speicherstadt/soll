import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { abgleichLauf, abgleichSchleife } from "../modules/haben/index.ts";
import { ELBHOF, HAFEN, HB, mitHaben, zugangSetzen } from "./haben-testhilfen.ts";
import { anlegen, json, PZ } from "./projektzeit-testhilfen.ts";
import { um } from "./stoppuhr-testhilfen.ts";

/*
 * "Kunden abgleichen": Haben leads, Soll follows (#267). The business of the helpers has the
 * customer "Elbhof" (K-1001) of its own, the same number as the contact Elbhof in Haben
 */

type Kunde = {
  kundeId: string;
  name: string;
  nummer: string;
  externQuelle: string | null;
  externId: string | null;
  archiviertAm: number | null;
};

/** Weber with an access to Haben and no customer linked yet */
const bereit = async (optionen: Parameters<typeof mitHaben>[0] = {}) => {
  const w = await mitHaben({ ...optionen, verbunden: false });
  await zugangSetzen(w.weber, w.haben);
  const holen = optionen.holen?.(w.haben) ?? w.haben.fetch;
  const kunden = async () =>
    ((await json(await w.weber.anfrage(`${PZ}/kunden`))) as { kunden: Kunde[] }).kunden;
  const vonHaben = async () => (await kunden()).filter((k) => k.externQuelle === "haben");
  const schalten = (aktiv: boolean, person: Pick<typeof w.weber, "anfrage"> = w.weber) =>
    person.anfrage(`${HB}/abgleich`, { method: "PUT", body: { aktiv } });
  const jetzt = (person: Pick<typeof w.weber, "anfrage"> = w.weber) =>
    person.anfrage(`${HB}/abgleich`, { body: {} });
  const deps = {
    db: w.server.db,
    schreibDb: w.server.schreibDb,
    schluessel: w.server.geheimerSchluessel,
    holen,
  };
  /** the run in the background, as every six hours */
  const lauf = () => abgleichLauf(deps, um("23:00"), () => {});
  const zugang = async () =>
    (await json(await w.weber.anfrage(`${HB}/zugang`))).zugang as Record<string, unknown>;
  const kontaktIn = (id: string) => {
    const kontakt = w.haben.kontakte.find((k) => k.id === id);
    if (!kontakt) throw new Error(id);
    return kontakt;
  };
  return { ...w, deps, kunden, vonHaben, schalten, jetzt, lauf, zugang, kontaktIn };
};

describe("switching the sync of customers on", () => {
  it("is off by default, and a run then asks Haben nothing", async () => {
    const w = await bereit();
    expect(await w.zugang()).toMatchObject({ abgleich: false, abgeglichenAm: null });
    await w.lauf();
    expect(w.haben.anfragen()).toEqual([]);
    expect(await (await w.jetzt()).json()).toEqual({ fehler: "abgleich_aus" });
  });

  it("takes over the customers of Haben at once, no supplier, and lists a possible double", async () => {
    const w = await bereit();
    const an = await w.schalten(true);
    expect(an.status).toBe(200);
    expect(await json(an)).toMatchObject({
      zugang: { abgleich: true, abgeglichenAm: um("18:00"), abgleichFehler: null },
      // the run says how many customers it created; the next one finds them linked
      neu: 1,
    });
    expect(await (await w.jetzt()).json()).toMatchObject({ neu: 0 });
    // Elbhof is in Soll already with the same number: shown to link, not created again
    expect(await w.vonHaben()).toMatchObject([
      { name: "Hafenfest e. V.", nummer: "K-2001", externId: HAFEN, archiviertAm: null },
    ]);
    expect((await w.kunden()).map((k) => k.name)).toEqual(["Elbhof", "Hafenfest e. V."]);
    const kontakte = (await json(await w.weber.anfrage(`${HB}/kontakte`))).kontakte;
    expect(kontakte).toMatchObject([
      { id: ELBHOF, kundeId: null, vorschlag: w.kunde.kundeId },
      { id: HAFEN, vorschlag: null },
    ]);
  });

  it("finds a double by the name too, also one imported from another tool", async () => {
    const w = await bereit();
    await anlegen(w.weber, "/kunden", {
      name: " hafenfest E. V.",
      externQuelle: "moco",
      externId: "7",
    });
    await w.schalten(true);
    expect(await w.vonHaben()).toEqual([]);
  });

  it("takes over a long name cut before an emoji, and only once", async () => {
    const w = await bereit();
    w.kontaktIn(HAFEN).name = `${"a".repeat(99)}😀`;
    await w.schalten(true);
    expect(await w.vonHaben()).toMatchObject([{ name: "a".repeat(99) }]);
    const glieder = () =>
      w.server.sqlite.query("SELECT seq FROM audit_glieder WHERE tabelle = 'kunden'").all().length;
    const vorher = glieder();
    expect((await w.jetzt()).status).toBe(200);
    expect(glieder()).toBe(vorher);
  });

  it("changes no customer on a second run, and none only in Soll", async () => {
    const w = await bereit();
    await anlegen(w.weber, "/kunden", { name: "Intern" });
    await w.schalten(true);
    const vorher = await w.kunden();
    expect((await w.jetzt()).status).toBe(200);
    await w.lauf();
    expect(await w.kunden()).toEqual(vorher);
  });

  it("lets the planner run it, but only the owner switch it", async () => {
    const w = await bereit();
    const planer = await w.server.eingeladen(w.weber, "planer", "anna");
    expect((await w.schalten(true, planer)).status).toBe(403);
    await w.schalten(true);
    expect((await w.jetzt(planer)).status).toBe(200);
    expect((await w.jetzt(w.sandra)).status).toBe(403);
    expect((await w.schalten(false, planer)).status).toBe(403);
    expect(await (await w.schalten(false)).json()).toMatchObject({ zugang: { abgleich: false } });
  });
});

describe("the run in the background", () => {
  it("brings a new name, a new number and the archive, as the system in the audit chain", async () => {
    const w = await bereit();
    await w.schalten(true);
    Object.assign(w.kontaktIn(HAFEN), { name: "Hafenfest gGmbH", kundennummer: "K-2002" });
    await w.lauf();
    expect(await w.vonHaben()).toMatchObject([{ name: "Hafenfest gGmbH", nummer: "K-2002" }]);
    w.kontaktIn(HAFEN).archived = true;
    await w.lauf();
    expect(await w.vonHaben()).toMatchObject([{ archiviertAm: um("23:00") }]);
    w.kontaktIn(HAFEN).archived = false;
    await w.lauf();
    expect(await w.vonHaben()).toMatchObject([{ archiviertAm: null }]);
    const glieder = w.server.sqlite
      .query("SELECT akteur, tabelle FROM audit_glieder WHERE zeitpunkt = ? ORDER BY seq")
      .all(um("23:00")) as { akteur: string; tabelle: string }[];
    expect(glieder.every((g) => g.akteur === "system")).toBe(true);
    expect(glieder.map((g) => g.tabelle)).toContain("kunden");
    expect(glieder.map((g) => g.tabelle)).toContain("habenAbgleiche");
    // a run, good or bad, never copies the access and its token into the chain again
    expect(glieder.map((g) => g.tabelle)).not.toContain("habenZugaenge");
    expect(kettePruefen(w.server.db, w.weber.betriebId)).toEqual([]);
  });

  it("runs at the start and then every interval, until stopped", async () => {
    const w = await bereit();
    await w.schalten(true);
    w.kontaktIn(HAFEN).name = "Beim Start";
    const stoppen = abgleichSchleife(
      w.deps,
      () => um("23:00"),
      () => {},
      5,
    );
    const namen = async () => (await w.vonHaben()).map((k) => k.name);
    await expect.poll(namen).toEqual(["Beim Start"]);
    w.kontaktIn(HAFEN).name = "Im Takt";
    await expect.poll(namen).toEqual(["Im Takt"]);
    stoppen();
  });

  it("does not create a customer for a contact archived in Haben", async () => {
    const w = await bereit();
    w.kontaktIn(HAFEN).archived = true;
    await w.schalten(true);
    expect(await w.vonHaben()).toEqual([]);
  });

  it.each([
    ["netz", "nicht_erreichbar"],
    [401, "zugang_abgelehnt"],
    [500, "haben_fehler"],
  ] as const)("changes nothing when Haben fails (%s) and keeps the reason", async (s, fehler) => {
    const w = await bereit();
    await w.schalten(true);
    const vorher = await w.kunden();
    w.kontaktIn(HAFEN).name = "Neu";
    w.haben.stoeren(s);
    await w.lauf();
    expect(await w.kunden()).toEqual(vorher);
    expect(await w.zugang()).toMatchObject({ abgleichFehler: fehler, abgeglichenAm: um("18:00") });
    await w.lauf();
    expect(await w.zugang()).toMatchObject({ abgleichFehler: null, abgeglichenAm: um("23:00") });
  });

  it("changes nothing when a later page fails", async () => {
    const w = await bereit();
    await w.schalten(true);
    const vorher = await w.kunden();
    for (let i = 0; i < 600; i++)
      w.haben.kontakte.push({ id: crypto.randomUUID(), name: `K ${i}`, kundennummer: null });
    const seiten = w.haben.fetch;
    await abgleichLauf(
      {
        db: w.server.db,
        schreibDb: w.server.schreibDb,
        schluessel: w.server.geheimerSchluessel,
        holen: (async (ziel: string, init?: RequestInit) => {
          if (ziel.includes("offset=500")) throw new TypeError("fetch failed");
          return seiten(ziel, init);
        }) as typeof fetch,
      },
      um("23:00"),
      () => {},
    );
    expect(await w.kunden()).toEqual(vorher);
  });

  it("does nothing once the module is off or the access removed", async () => {
    const w = await bereit();
    await w.schalten(true);
    const aus = { method: "PATCH", body: { projektzeit: false } };
    expect((await w.weber.anfrage("/api/v1/betrieb/module", aus)).status).toBe(200);
    const rufe = w.haben.anfragen().length;
    await w.lauf();
    expect(w.haben.anfragen()).toHaveLength(rufe);
    const an = { method: "PATCH", body: { projektzeit: true } };
    expect((await w.weber.anfrage("/api/v1/betrieb/module", an)).status).toBe(200);
    expect((await w.weber.anfrage(`${HB}/zugang`, { method: "DELETE" })).status).toBe(204);
    await w.lauf();
    expect(w.haben.anfragen()).toHaveLength(rufe);
    // kept again, the sync is off until the owner switches it on
    await zugangSetzen(w.weber, w.haben);
    expect(await w.zugang()).toMatchObject({ abgleich: false });
  });

  it("writes nothing when the access was removed while Haben answered", async () => {
    const halt = { weg: async () => {} };
    const w = await bereit({
      holen: (haben) =>
        (async (...frage: Parameters<typeof fetch>) => {
          const antwort = await haben.fetch(...frage);
          await halt.weg();
          return antwort;
        }) as typeof fetch,
    });
    await w.schalten(true);
    w.kontaktIn(HAFEN).name = "Neu";
    halt.weg = async () => {
      await w.weber.anfrage(`${HB}/zugang`, { method: "DELETE" });
    };
    await w.lauf();
    expect(await w.vonHaben()).toMatchObject([{ name: "Hafenfest e. V." }]);
  });

  it.each([
    [
      "the sync was switched off",
      { pfad: `${HB}/abgleich`, method: "PUT", body: { aktiv: false } },
    ],
    ["the token was replaced", { pfad: `${HB}/zugang`, method: "PUT", body: { token: "hb_neu" } }],
    [
      "the module was switched off",
      { pfad: "/api/v1/betrieb/module", method: "PATCH", body: { projektzeit: false } },
    ],
  ])("writes nothing when %s while Haben answered", async (_, { pfad, method, body }) => {
    const halt = { weg: async () => {} };
    const w = await bereit({
      holen: (haben) =>
        (async (...frage: Parameters<typeof fetch>) => {
          const antwort = await haben.fetch(...frage);
          await halt.weg();
          return antwort;
        }) as typeof fetch,
    });
    await w.schalten(true);
    w.kontaktIn(HAFEN).name = "Neu";
    halt.weg = async () => {
      halt.weg = async () => {};
      const voll = pfad.endsWith("/zugang") ? { adresse: w.haben.basis, ...body } : body;
      expect((await w.weber.anfrage(pfad, { method, body: voll })).status).toBe(200);
    };
    await w.lauf();
    const namen = w.server.sqlite.query("SELECT name FROM kunden ORDER BY name").all();
    expect(namen).toEqual([{ name: "Elbhof" }, { name: "Hafenfest e. V." }]);
  });

  it("shows a customer whose contact Haben has under another id now, creates no second", async () => {
    const w = await bereit();
    await w.schalten(true);
    const [hafen] = await w.vonHaben();
    // entered again in Haben, or another Haben with the same customers
    const neueId = crypto.randomUUID();
    w.kontaktIn(HAFEN).id = neueId;
    expect(await (await w.jetzt()).json()).toMatchObject({ neu: 0 });
    expect(await w.vonHaben()).toEqual([hafen]);
    const kontakte = (await json(await w.weber.anfrage(`${HB}/kontakte`))).kontakte;
    expect(kontakte).toMatchObject([
      { id: ELBHOF },
      { id: neueId, kundeId: null, vorschlag: hafen?.kundeId },
    ]);
    const body = { kundeId: hafen?.kundeId };
    expect((await w.weber.anfrage(`${HB}/kontakte/${neueId}`, { body })).status).toBe(200);
    w.kontaktIn(neueId).name = "Hafenfest gGmbH";
    await w.lauf();
    expect(await w.vonHaben()).toMatchObject([
      { kundeId: hafen?.kundeId, name: "Hafenfest gGmbH" },
    ]);
  });

  it("creates a contact with the name of a customer whose contact is archived in Haben", async () => {
    const w = await bereit();
    await w.schalten(true);
    w.kontaktIn(HAFEN).archived = true;
    const neueId = crypto.randomUUID();
    w.haben.kontakte.push({ id: neueId, name: "Hafenfest e. V.", kundennummer: "K-2005" });
    const kontakte = (await json(await w.weber.anfrage(`${HB}/kontakte`))).kontakte;
    expect(kontakte).toMatchObject([{ id: ELBHOF }, { id: neueId, vorschlag: null }]);
    expect(await (await w.jetzt()).json()).toMatchObject({ neu: 1 });
  });

  it("keeps what a run started later wrote when an earlier one answers last", async () => {
    const halt: { warten: Promise<void> | null } = { warten: null };
    const w = await bereit({
      holen: (haben) =>
        (async (...frage: Parameters<typeof fetch>) => {
          const text = await (await haben.fetch(...frage)).text();
          const { warten } = halt;
          halt.warten = null;
          await warten;
          return new Response(text);
        }) as typeof fetch,
    });
    await w.schalten(true);
    const los = Promise.withResolvers<void>();
    halt.warten = los.promise;
    w.server.stelleUhr(um("19:00"));
    const frueher = w.jetzt();
    await expect.poll(() => halt.warten === null).toBe(true);
    w.kontaktIn(HAFEN).name = "Neu";
    w.server.stelleUhr(um("19:01"));
    expect((await w.jetzt()).status).toBe(200);
    los.resolve();
    expect((await frueher).status).toBe(200);
    expect(await w.vonHaben()).toMatchObject([{ name: "Neu" }]);
    expect(await w.zugang()).toMatchObject({ abgeglichenAm: um("19:01") });
  });

  it("keeps the number of a customer when Haben has none for the contact", async () => {
    const w = await bereit();
    // Elbhof has its number only in Soll
    w.kontaktIn(ELBHOF).kundennummer = null;
    const body = { kundeId: w.kunde.kundeId };
    expect((await w.weber.anfrage(`${HB}/kontakte/${ELBHOF}`, { body })).status).toBe(200);
    await w.schalten(true);
    Object.assign(w.kontaktIn(HAFEN), { name: "Hafenfest gGmbH", kundennummer: null });
    await w.lauf();
    expect(await w.vonHaben()).toMatchObject([
      { name: "Elbhof Immobilien GmbH", nummer: "K-1001" },
      { name: "Hafenfest gGmbH", nummer: "K-2001" },
    ]);
  });

  it("takes a contact named on two pages once", async () => {
    const w = await bereit();
    w.haben.kontakte.push({ ...w.kontaktIn(HAFEN) });
    expect((await w.schalten(true)).status).toBe(200);
    expect(await w.vonHaben()).toHaveLength(1);
  });

  it("switches off when the address changes: another Haben has other ids", async () => {
    const w = await bereit();
    await w.schalten(true);
    const body = { adresse: "https://anders.test", token: "hb_2" };
    await w.weber.anfrage(`${HB}/zugang`, { method: "PUT", body });
    expect(await w.zugang()).toMatchObject({ abgleich: false, abgeglichenAm: null });
  });
});

describe("name and number of a linked customer while the sync is on", () => {
  it("are locked, those of a customer only in Soll are not", async () => {
    const w = await bereit();
    await w.schalten(true);
    const [hafen] = await w.vonHaben();
    const aendern = (id: unknown, body: Record<string, unknown>) =>
      w.weber.anfrage(`${PZ}/kunden/${id}`, { method: "PATCH", body });
    for (const body of [{ name: "Anders" }, { nummer: "X" }]) {
      const antwort = await aendern(hafen?.kundeId, body);
      expect(antwort.status).toBe(409);
      expect(await antwort.json()).toEqual({ fehler: "abgeglichen" });
    }
    expect((await aendern(hafen?.kundeId, { name: hafen?.name })).status).toBe(200);
    expect((await aendern(w.kunde.kundeId, { name: "Elbhof 2" })).status).toBe(200);
    await w.schalten(false);
    expect((await aendern(hafen?.kundeId, { name: "Anders" })).status).toBe(200);
  });
});

describe("another business", () => {
  it("is not touched by Weber's sync", async () => {
    const w = await bereit();
    const andere = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    await andere.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { projektzeit: true },
    });
    await w.schalten(true);
    await w.lauf();
    expect(await json(await andere.anfrage(`${PZ}/kunden`))).toEqual({ kunden: [] });
  });
});
