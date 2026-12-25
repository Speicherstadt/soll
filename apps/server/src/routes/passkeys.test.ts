import { tagInBerlin } from "@soll/arbeitszeit";
import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { TEST_URL } from "../test-server.ts";
import { passkeyGeraet } from "./passkey-testhilfen.ts";
import { ALT, json, NEU, weber } from "./passwort-testhilfen.ts";

type Weber = Awaited<ReturnType<typeof weber>>;
type Browser = Pick<Weber["sandra"], "anfrage">;
type Passkey = { passkeyId: string; name: string; angelegtAm: number };

const PFAD = "/api/v1/konto/passkeys";
const liste = async (b: Browser) =>
  ((await json(await b.anfrage(PFAD))) as { passkeys: Passkey[] }).passkeys;
const optionen = (b: Browser, passwort = ALT) =>
  b.anfrage(`${PFAD}/optionen`, { body: { passwort } });
const gespeichert = (w: Weber) => w.server.sqlite.query("SELECT id, name FROM passkey").all();

/** Weber Haustechnik, where Sandra has added a passkey */
const mitPasskey = async () => {
  const w = await weber();
  const geraet = passkeyGeraet();
  expect((await geraet.eintragen(w.sandra)).status).toBe(200);
  const [passkey] = await liste(w.sandra);
  if (!passkey) throw new Error("no passkey");
  return { ...w, geraet, passkey };
};

describe("one's own passkeys (#211)", () => {
  it("adds one with the password, signs in with it, renames and removes it", async () => {
    const w = await mitPasskey();
    expect(w.passkey).toEqual({
      passkeyId: expect.any(String),
      name: "Handy",
      angelegtAm: expect.any(Number),
    });
    const handy = w.server.browser();
    expect((await w.geraet.anmelden(handy)).status).toBe(200);
    const sitzung = (await (await handy.anfrage("/api/auth/get-session")).json()) as {
      user: { id: string };
    };
    expect(sitzung.user.id).toBe(w.sandra.nutzerId);

    const eigener = `${PFAD}/${w.passkey.passkeyId}`;
    const umbenannt = await w.sandra.anfrage(eigener, {
      method: "PATCH",
      body: { name: " Büro " },
    });
    expect(umbenannt.status).toBe(200);
    expect(await liste(w.sandra)).toMatchObject([{ name: "Büro" }]);

    expect((await w.sandra.anfrage(eigener, { method: "DELETE" })).status).toBe(200);
    expect(await liste(w.sandra)).toEqual([]);
    expect((await w.geraet.anmelden(w.server.browser())).status).toBe(401);
    expect(await w.anmelden("sandra", ALT)).toBe(200);
  });

  it("names the person, not the address nobody reads, and asks the device to check its user", async () => {
    const w = await weber();
    expect(await json(await optionen(w.sandra))).toMatchObject({
      rp: { id: "localhost", name: "Soll" },
      user: { name: "sandra", displayName: "sandra" },
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
  });

  it("works from a session older than a day: the password counts, not the time of signing in", async () => {
    const w = await weber();
    w.server.sqlite.run("UPDATE session SET created_at = created_at - ?", [3 * 86_400_000]);
    expect((await passkeyGeraet().eintragen(w.sandra)).status).toBe(200);
  });

  it("writes adding and removing into the chain, without its name, and into the Auskunft", async () => {
    const w = await mitPasskey();
    await w.sandra.anfrage(`${PFAD}/${w.passkey.passkeyId}`, { method: "DELETE" });
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
    const { passwortVorgaenge } = await json(await w.sandra.anfrage("/api/v1/auskunft"));
    expect(passwortVorgaenge).toMatchObject([
      { art: "passkey_angelegt", erstelltVon: "sandra", gesetztAm: null },
      { art: "passkey_entfernt", erstelltVon: "sandra", gesetztAm: null },
    ]);
    expect(JSON.stringify(passwortVorgaenge)).not.toContain("Handy");
  });

  it("refuses a missing, empty or endless name", async () => {
    const w = await mitPasskey();
    for (const name of ["", "   ", "x".repeat(61)]) {
      expect((await passkeyGeraet().eintragen(w.sandra, { name })).status, name).toBe(400);
      const pfad = `${PFAD}/${w.passkey.passkeyId}`;
      const antwort = await w.sandra.anfrage(pfad, { method: "PATCH", body: { name } });
      expect(antwort.status, name).toBe(400);
    }
    expect(gespeichert(w)).toHaveLength(1);
  });
});

describe("Angriff: passkeys (#211)", () => {
  it("an open session adds none without the password, on no route", async () => {
    const w = await weber();
    expect((await optionen(w.sandra, "falsch-falsch-1")).status).toBe(403);
    expect((await w.sandra.anfrage(`${PFAD}/optionen`, { body: {} })).status).toBe(400);
    const direkt = await w.sandra.anfrage("/api/auth/passkey/generate-register-options");
    expect(direkt.status).toBe(404);
    // the challenge anyone gets for signing in does not register a passkey
    const anmelden = await w.sandra.anfrage("/api/auth/passkey/generate-authenticate-options");
    const eintrag = await passkeyGeraet().eintragen(w.sandra, { optionen: anmelden });
    expect(eintrag.status).toBe(400);
    expect(gespeichert(w)).toEqual([]);
  });

  it("one allowed with the password serves once, and only the session that gave it", async () => {
    const w = await weber();
    const erlaubt = await optionen(w.sandra);
    const kopie = erlaubt.clone();
    const cookie = erlaubt.headers.getSetCookie().find((z) => z.includes("passkey")) ?? "";
    // another session of the same account that got hold of the cookie of the ceremony
    const zweite = await w.server.app.request(`${TEST_URL}/api/auth/sign-in/username`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: TEST_URL },
      body: JSON.stringify({ username: "sandra", password: ALT }),
    });
    const cookies = [...zweite.headers.getSetCookie(), cookie].map((z) => z.split(";")[0]);
    const andere: Browser = {
      anfrage: async (pfad, init = {}) =>
        w.server.app.request(`${TEST_URL}${pfad}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: TEST_URL,
            cookie: cookies.join("; "),
          },
          body: JSON.stringify(init.body),
        }),
    };
    expect((await passkeyGeraet().eintragen(andere, { optionen: erlaubt })).status).toBe(401);
    expect((await passkeyGeraet().eintragen(w.sandra, { optionen: kopie })).status).toBe(400);
    expect(gespeichert(w)).toEqual([]);
  });

  it("slows down guessing, together with the change of the password", async () => {
    const w = await weber();
    const aendern = () =>
      w.sandra.anfrage("/api/v1/konto/passwort", { body: { bisher: "falsch", neu: NEU } });
    const stati: number[] = [];
    for (let i = 0; i < 3; i++) stati.push((await optionen(w.sandra, `falsch-${i}`)).status);
    for (let i = 0; i < 2; i++) stati.push((await aendern()).status);
    expect(stati).toEqual([403, 403, 403, 403, 403]);
    const gesperrt = await optionen(w.sandra);
    expect(gesperrt.status).toBe(429);
    expect(gesperrt.headers.get("retry-after")).toBe("60");
    expect((await aendern()).status).toBe(429);
    w.server.stelleUhr(w.server.jetzt() + 60_000);
    expect((await optionen(w.sandra)).status).toBe(200);
  });

  it("nobody reads, renames or removes someone else's, not even the owner", async () => {
    const w = await mitPasskey();
    const fremd = `${PFAD}/${w.passkey.passkeyId}`;
    expect(await liste(w.jonas)).toEqual([]);
    const umbenennen = await w.jonas.anfrage(fremd, { method: "PATCH", body: { name: "Meiner" } });
    expect(umbenennen.status).toBe(404);
    expect((await w.jonas.anfrage(fremd, { method: "DELETE" })).status).toBe(404);
    expect(gespeichert(w)).toEqual([{ id: w.passkey.passkeyId, name: "Handy" }]);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it("Better Auth's own routes for them are off: they write no link of the chain", async () => {
    const w = await mitPasskey();
    const id = w.passkey.passkeyId;
    const stati = [
      await w.sandra.anfrage("/api/auth/passkey/list-user-passkeys"),
      await w.sandra.anfrage("/api/auth/passkey/update-passkey", { body: { id, name: "x" } }),
      await w.sandra.anfrage("/api/auth/passkey/delete-passkey", { body: { id } }),
    ].map((a) => a.status);
    expect(stati).toEqual([404, 404, 404]);
    expect(gespeichert(w)).toHaveLength(1);
  });

  it("an API token and a request without a session get nowhere", async () => {
    const w = await mitPasskey();
    const { token } = await json(
      await w.sandra.anfrage("/api/v1/zugaenge", { body: { name: "Skript", gueltigTage: 30 } }),
    );
    const eigener = `${PFAD}/${w.passkey.passkeyId}`;
    for (const [method, pfad, body] of [
      ["GET", PFAD, undefined],
      ["POST", `${PFAD}/optionen`, { passwort: ALT }],
      ["PATCH", eigener, { name: "x" }],
      ["DELETE", eigener, undefined],
    ] as const) {
      const mitToken = await w.server.app.request(`${TEST_URL}${pfad}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      expect(mitToken.status, `${method} ${pfad}`).toBe(403);
      const fremd = await w.server.browser().anfrage(pfad, { method, body });
      expect(fremd.status, `${method} ${pfad}`).toBe(401);
    }
    expect(gespeichert(w)).toHaveLength(1);
  });

  it("a key without PIN or fingerprint opens nothing: it would replace the password alone", async () => {
    const w = await mitPasskey();
    expect((await passkeyGeraet().eintragen(w.sandra, { geprueft: false })).status).toBe(400);
    expect((await w.geraet.anmelden(w.server.browser(), false)).status).not.toBe(200);
    expect(gespeichert(w)).toHaveLength(1);
  });

  it("is not kept when its link of the chain cannot be written", async () => {
    const w = await weber();
    w.server.sqlite.run(
      "CREATE TRIGGER voll BEFORE INSERT ON passwort_vorgaenge BEGIN SELECT RAISE(ABORT, 'full'); END",
    );
    const sitzungen = () => w.server.sqlite.query("SELECT id FROM session").all();
    const vorher = sitzungen();
    expect((await passkeyGeraet().eintragen(w.sandra)).status).toBe(500);
    expect((await passkeyGeraet().eintragen(w.sandra, { createSession: true })).status).toBe(500);
    expect(gespeichert(w)).toEqual([]);
    expect(sitzungen()).toEqual(vorher);
  });
});

describe("a passkey after leaving the business (#180, #211)", () => {
  const sitzungen = (w: Weber) =>
    w.server.sqlite.query("SELECT id FROM session WHERE user_id = ?").all(w.sandra.nutzerId);
  const mitPasskeyAnmelden = async (w: Awaited<ReturnType<typeof mitPasskey>>) => {
    const browser = w.server.browser();
    const antwort = await w.geraet.anmelden(browser);
    return { ...browser, status: antwort.status, inhalt: await json(antwort) };
  };

  it("opens nothing, says why as the password does, and leaves no session", async () => {
    const w = await mitPasskey();
    const begonnen = await optionen(w.sandra);
    expect((await w.server.ausscheiden(w.jonas, w.sandra.nutzerId)).status).toBe(204);
    const { status, inhalt, anfrage } = await mitPasskeyAnmelden(w);
    expect([status, inhalt.code]).toEqual([403, "AUSGESCHIEDEN"]);
    expect(await json(await anfrage("/api/auth/get-session"))).toBeNull();
    // nor does one begun while the person was still there bring them back in
    const neu = passkeyGeraet();
    for (const createSession of [false, true]) {
      const antwort = await neu.eintragen(w.sandra, { optionen: begonnen.clone(), createSession });
      expect(antwort.status).toBeGreaterThanOrEqual(400);
    }
    expect((await w.sandra.anfrage(PFAD)).status).toBe(401);
    expect(sitzungen(w)).toEqual([]);
    expect(gespeichert(w)).toEqual([{ id: w.passkey.passkeyId, name: "Handy" }]);
  });

  it("works up to the end of the last day, and again once the leaving is taken back", async () => {
    const w = await mitPasskey();
    const heute = tagInBerlin(w.server.jetzt());
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, heute);
    expect((await mitPasskeyAnmelden(w)).status).toBe(200);
    w.server.stelleUhr(w.server.jetzt() + 86_400_000);
    expect((await mitPasskeyAnmelden(w)).status).toBe(403);
    expect(sitzungen(w)).toEqual([]);

    const zurueck = await w.jonas.anfrage(`/api/v1/mitglieder/${w.sandra.nutzerId}/austritt`, {
      method: "DELETE",
    });
    expect(zurueck.status).toBe(204);
    const wieder = await mitPasskeyAnmelden(w);
    expect(wieder.status).toBe(200);
    await wieder.anfrage("/api/auth/organization/set-active", {
      body: { organizationId: w.jonas.betriebId },
    });
    expect(await liste(wieder)).toEqual([w.passkey]);
  });

  it("still opens the other business of an account of two, and only that one", async () => {
    const w = await mitPasskey();
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    w.server.aufnehmen(w.sandra.nutzerId, mia.betriebId, "mitarbeiter");
    await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
    const sandra = await mitPasskeyAnmelden(w);
    expect(sandra.status).toBe(200);
    const wechseln = (organizationId: string) =>
      sandra.anfrage("/api/auth/organization/set-active", { body: { organizationId } });
    expect((await wechseln(w.jonas.betriebId)).ok).toBe(false);
    expect((await wechseln(mia.betriebId)).status).toBe(200);
    expect(await json(await sandra.anfrage("/api/v1/betrieb"))).toMatchObject({
      name: "Café Elbblick",
    });
    await w.server.ausscheiden(mia, w.sandra.nutzerId);
    expect((await mitPasskeyAnmelden(w)).inhalt.code).toBe("AUSGESCHIEDEN");
    expect(sitzungen(w)).toEqual([]);
  });
});
