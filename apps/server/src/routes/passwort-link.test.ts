import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { TEST_URL, testServer } from "../test-server.ts";
import { ALT, type Json, json, NEU, weber } from "./passwort-testhilfen.ts";

const STUNDE = 60 * 60 * 1000;

describe("a link to reset a password, made by the owner (#208)", () => {
  it("lets a person without e-mail set a new password and sign in, once", async () => {
    const w = await weber();
    const link = await w.link(w.jonas, w.sandra.nutzerId);
    expect(link.status).toBe(201);
    expect(link.gueltigBis).toBe(w.server.jetzt() + 24 * STUNDE);
    expect(await json(await w.lesen(link.token))).toEqual({ anmeldename: "sandra" });

    expect(await w.setzen(link.token)).toBe(200);
    expect(await w.anmelden("sandra", NEU)).toBe(200);
    expect(await w.anmelden("sandra", ALT)).toBe(401);
    expect(await w.setzen(link.token, "noch-ein-passwort-2")).toBe(404);
    expect((await w.lesen(link.token)).status).toBe(404);
    expect(await w.anmelden("sandra", NEU)).toBe(200);
  });

  it("holds the password to 12 to 128 characters and keeps the link after a refusal", async () => {
    const w = await weber();
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    expect(await w.setzen(token, "x".repeat(11))).toBe(400);
    expect(await w.setzen(token, "x".repeat(129))).toBe(400);
    expect(await w.setzen(token)).toBe(200);
  });

  it("is made by owners only, with a session, for members of their own business", async () => {
    const w = await weber();
    const pfad = `/api/v1/mitglieder/${w.sandra.nutzerId}/passwortlink`;
    for (const rolle of ["planer", "mitarbeiter", "lohnbuero", "betriebsrat", "extern", "geraet"]) {
      const person = await w.server.eingeladen(w.jonas, rolle, `p_${rolle}`);
      const antwort = await person.anfrage(pfad, { method: "POST" });
      expect(antwort.status, rolle).toBe(403);
    }
    expect((await w.server.browser().anfrage(pfad, { method: "POST" })).status).toBe(401);
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    expect(await w.link(mia, w.sandra.nutzerId)).toMatchObject({ status: 404 });
    // an owner's API token would otherwise open every account of the business
    const { token } = await json(
      await w.jonas.anfrage("/api/v1/zugaenge", { body: { name: "Skript", gueltigTage: 30 } }),
    );
    const mitToken = await w.server.app.request(`${TEST_URL}${pfad}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(mitToken.status).toBe(403);
  });

  it("helps a second owner, but never oneself", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "inhaber", "anna");
    const { token } = await w.link(w.jonas, anna.nutzerId);
    expect(await w.setzen(token)).toBe(200);
    expect(await w.anmelden("anna", NEU)).toBe(200);
    expect(await w.link(w.jonas, w.jonas.nutzerId)).toMatchObject({
      status: 409,
      fehler: "eigenes_konto",
    });
  });

  it("expires after a day, and a new one ends the one before", async () => {
    const w = await weber();
    const erster = await w.link(w.jonas, w.sandra.nutzerId);
    const zweiter = await w.link(w.jonas, w.sandra.nutzerId);
    expect(await w.setzen(erster.token)).toBe(404);
    expect((await w.lesen(zweiter.token)).status).toBe(200);
    w.server.stelleUhr(w.server.jetzt() + 24 * STUNDE);
    expect((await w.lesen(zweiter.token)).status).toBe(404);
    expect(await w.setzen(zweiter.token)).toBe(404);
    expect(await w.anmelden("sandra", ALT)).toBe(200);
  });

  it("is used once, also by two at the same time", async () => {
    const w = await weber();
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const passwoerter = Array.from({ length: 5 }, (_, i) => `gleichzeitig-${i}-abc`);
    const stati = await Promise.all(passwoerter.map((p) => w.setzen(token, p)));
    expect(stati.filter((s) => s === 200)).toHaveLength(1);
    expect(stati.filter((s) => s === 404)).toHaveLength(4);
    const gewonnen = passwoerter[stati.indexOf(200)] ?? "";
    expect(await w.anmelden("sandra", gewonnen)).toBe(200);
  });
});

describe("Angriff: an owner and an account of several businesses (#208)", () => {
  it("makes no link once the person has a business of their own", async () => {
    const w = await weber();
    await w.sandra.anfrage("/api/auth/organization/create", {
      body: { name: "Sandras Laden", slug: "sandra" },
    });
    expect(await w.link(w.jonas, w.sandra.nutzerId)).toMatchObject({
      status: 409,
      fehler: "nicht_ueber_betrieb",
      token: "",
    });
  });

  it("refuses a link made before the account joined the second business", async () => {
    const w = await weber();
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    await w.sandra.anfrage("/api/auth/organization/create", {
      body: { name: "Sandras Laden", slug: "sandra" },
    });
    expect((await w.lesen(token)).status).toBe(404);
    expect(await w.setzen(token)).toBe(404);
    expect(await w.anmelden("sandra", ALT)).toBe(200);
  });

  it("refuses a link once the account joined a second business, also after it left there", async () => {
    const w = await weber();
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    w.server.aufnehmen(w.sandra.nutzerId, mia.betriebId, "mitarbeiter");
    await w.server.ausscheiden(mia, w.sandra.nutzerId);
    expect((await w.lesen(token)).status).toBe(404);
    expect(await w.setzen(token)).toBe(404);
  });

  it("keeps the owner of one business out of another whose leaving is taken back", async () => {
    const server = testServer();
    const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    const mia = await server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const anna = await server.eingeladen(jonas, "planer", "anna");
    server.aufnehmen(anna.nutzerId, mia.betriebId, "mitarbeiter");
    const link = () =>
      mia.anfrage(`/api/v1/mitglieder/${anna.nutzerId}/passwortlink`, { method: "POST" });
    // while Anna works in both, Mia gets no link (#208)
    expect((await link()).status).toBe(409);

    await server.ausscheiden(jonas, anna.nutzerId);
    const antwort = await link();
    if (antwort.status === 201) {
      const token = String((await json(antwort)).link).split("/passwort/")[1];
      await server
        .browser()
        .anfrage(`/api/v1/passwort/${token}`, { body: { passwort: "von-mia-gesetzt-1" } });
    }
    // the wrong date is taken back, as docs/anmeldung.md describes
    await jonas.anfrage(`/api/v1/mitglieder/${anna.nutzerId}/austritt`, { method: "DELETE" });
    const alsAnna = server.browser();
    await alsAnna.anfrage("/api/auth/sign-in/username", {
      body: { username: "anna", password: "von-mia-gesetzt-1" },
    });
    await alsAnna.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: jonas.betriebId },
    });
    expect((await alsAnna.anfrage("/api/v1/mitglieder")).status).toBe(401);
  });
});

describe("a link whose ground is gone (#208)", () => {
  it("does not hold after the person left", async () => {
    const w = await weber();
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const weg = await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    expect(weg.status).toBe(204);
    expect(await w.setzen(token)).toBe(404);
  });

  it("does not hold after whoever made it is no owner any more", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "inhaber", "anna");
    const { token } = await w.link({ ...anna, betriebId: w.jonas.betriebId }, w.sandra.nutzerId);
    expect((await w.lesen(token)).status).toBe(200);
    const weg = await w.server.ausscheiden(w.jonas, anna.nutzerId);
    expect(weg.status).toBe(204);
    expect(await w.setzen(token)).toBe(404);
  });
});

describe("what a reset ends and leaves behind (#208)", () => {
  it("ends every session, passkey and API token of the person, and nobody else's", async () => {
    const w = await weber();
    const { token: api } = await json(
      await w.sandra.anfrage("/api/v1/zugaenge", { body: { name: "Skript", gueltigTage: 30 } }),
    );
    w.server.sqlite.run(
      "INSERT INTO passkey (id, public_key, user_id, credential_id, counter, device_type, backed_up) VALUES ('pk', 'x', ?, 'c', 0, 'singleDevice', 0)",
      [w.sandra.nutzerId],
    );
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    expect((await w.sandra.anfrage("/api/v1/betrieb")).status).toBe(200);
    expect(await w.setzen(token)).toBe(200);
    expect((await w.sandra.anfrage("/api/v1/betrieb")).status).toBe(401);
    expect((await w.jonas.anfrage("/api/v1/betrieb")).status).toBe(200);
    const mitToken = await w.server.app.request(`${TEST_URL}/api/v1/betrieb`, {
      headers: { authorization: `Bearer ${api}` },
    });
    expect(mitToken.status).toBe(401);
    expect(w.server.sqlite.query("SELECT id FROM passkey").all()).toEqual([]);
  });

  it("stands in the chain and the person's Auskunft, never with the link, its hash or a password", async () => {
    const zeilen: string[] = [];
    const w = await weber({ log: (zeile) => zeilen.push(zeile) });
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const { value: hash } = w.server.sqlite.query("SELECT value FROM verification").get() as {
      value: string;
    };
    expect(hash).not.toContain(token);
    await w.lesen(token);
    await w.setzen(token);

    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
    const glieder = w.server.sqlite
      .query(
        "SELECT akteur, aktion FROM audit_glieder WHERE tabelle = 'passwortVorgaenge' ORDER BY seq",
      )
      .all();
    expect(glieder).toEqual([
      { akteur: w.jonas.nutzerId, aktion: "einfuegen" },
      // whoever holds the link sets the password; the chain does not claim it was Sandra
      { akteur: "anmeldung", aktion: "aendern" },
    ]);
    const kette = JSON.stringify(w.server.sqlite.query("SELECT * FROM audit_inhalte").all());
    for (const geheim of [token, hash, NEU]) {
      expect(kette).not.toContain(geheim);
      expect(zeilen.join("\n")).not.toContain(geheim);
    }

    const neu = w.server.browser();
    await neu.anfrage("/api/auth/sign-in/username", {
      body: { username: "sandra", password: NEU },
    });
    await neu.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: w.jonas.betriebId },
    });
    const auskunft = await json(await neu.anfrage("/api/v1/auskunft"));
    expect(auskunft.passwortVorgaenge).toMatchObject([
      { art: "inhaber", erstelltVon: "Inhaber Weber Haustechnik" },
    ]);
    const { zuDeinenDaten } = auskunft.auditKette as { zuDeinenDaten: Json[] };
    const von = zuDeinenDaten.filter((g) => g.tabelle === "passwortVorgaenge").map((g) => g.von);
    expect(von).toEqual([
      "Inhaber Weber Haustechnik",
      "jemand ohne Anmeldung, etwa mit einem Link",
    ]);
    expect(JSON.stringify(auskunft)).not.toContain(hash);
    const kopie = await json(
      await w.jonas.anfrage(`/api/v1/auskunft?nutzerId=${w.sandra.nutzerId}`),
    );
    expect(kopie).not.toHaveProperty("passwortVorgaenge");
  });

  it("a link an intruder made in an owner's account ends with that owner's reset", async () => {
    const w = await weber();
    const anna = await w.server.eingeladen(w.jonas, "inhaber", "anna");
    // the intruder sits in Anna's session and prepares a link for Sandra
    const vomEindringling = await w.link(
      { ...anna, betriebId: w.jonas.betriebId },
      w.sandra.nutzerId,
    );
    const fuerAnna = await w.link(w.jonas, anna.nutzerId);
    expect(await w.setzen(fuerAnna.token)).toBe(200);
    expect(await w.setzen(vomEindringling.token, "vom-eindringling-1")).toBe(404);
    expect(await w.anmelden("sandra", ALT)).toBe(200);
  });
});
