import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { TEST_URL } from "../test-server.ts";
import { ALT, json, NEU, weber } from "./passwort-testhilfen.ts";

type Weber = Awaited<ReturnType<typeof weber>>;
const aendern = (wer: Pick<Weber["jonas"], "anfrage">, bisher = ALT, neu = NEU) =>
  wer.anfrage("/api/v1/konto/passwort", { body: { bisher, neu } });

/** Sandra on a second device */
const zweitesGeraet = async (w: Weber) => {
  const b = w.server.browser();
  await b.anfrage("/api/auth/sign-in/username", { body: { username: "sandra", password: ALT } });
  await b.anfrage("/api/auth/organization/set-active", {
    body: { organizationId: w.jonas.betriebId },
  });
  return b;
};

describe("POST /api/v1/konto/passwort (#208)", () => {
  it("changes the password with the current one and ends the other sessions only", async () => {
    const w = await weber();
    const handy = await zweitesGeraet(w);
    expect((await handy.anfrage("/api/v1/betrieb")).status).toBe(200);
    expect((await aendern(w.sandra)).status).toBe(200);
    expect((await w.sandra.anfrage("/api/v1/betrieb")).status).toBe(200);
    expect((await handy.anfrage("/api/v1/betrieb")).status).toBe(401);
    expect((await w.jonas.anfrage("/api/v1/betrieb")).status).toBe(200);
    expect(await w.anmelden("sandra", NEU)).toBe(200);
    expect(await w.anmelden("sandra", ALT)).toBe(401);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
    const { passwortVorgaenge } = await json(await w.sandra.anfrage("/api/v1/auskunft"));
    expect(passwortVorgaenge).toMatchObject([{ art: "selbst", erstelltVon: "sandra" }]);
  });

  it("refuses a wrong current password and a short new one, and slows down guessing", async () => {
    const w = await weber();
    expect((await aendern(w.sandra, ALT, "zu-kurz")).status).toBe(400);
    const stati: number[] = [];
    for (let i = 0; i < 6; i++) stati.push((await aendern(w.sandra, `falsch-${i}`)).status);
    expect(stati).toEqual([403, 403, 403, 403, 403, 429]);
    expect((await aendern(w.sandra)).status).toBe(429);
    w.server.stelleUhr(w.server.jetzt() + 60_000);
    expect((await aendern(w.sandra)).status).toBe(200);
  });

  it("keeps the API tokens, but not with one of them", async () => {
    const w = await weber();
    const { token } = await json(
      await w.sandra.anfrage("/api/v1/zugaenge", { body: { name: "Skript", gueltigTage: 30 } }),
    );
    const mitToken = (pfad: string, body?: unknown) =>
      w.server.app.request(`${TEST_URL}${pfad}`, {
        method: body ? "POST" : "GET",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    expect((await mitToken("/api/v1/konto/passwort", { bisher: ALT, neu: NEU })).status).toBe(403);
    expect((await aendern(w.sandra)).status).toBe(200);
    expect((await mitToken("/api/v1/betrieb")).status).toBe(200);
  });

  it("Angriff: refuses another site and Better Auth's own routes, which write no link", async () => {
    const w = await weber();
    const an = await w.server.app.request(`${TEST_URL}/api/auth/sign-in/username`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: TEST_URL },
      body: JSON.stringify({ username: "sandra", password: ALT }),
    });
    const cookie = an.headers
      .getSetCookie()
      .map((z) => z.split(";")[0])
      .join("; ");
    const fremd = await w.server.app.request(`${TEST_URL}/api/v1/konto/passwort`, {
      method: "POST",
      headers: { cookie, origin: "https://evil.example", "content-type": "application/json" },
      body: JSON.stringify({ bisher: ALT, neu: NEU }),
    });
    expect(fremd.status).toBe(403);
    const direkt = await w.sandra.anfrage("/api/auth/change-password", {
      body: { currentPassword: ALT, newPassword: NEU },
    });
    expect(direkt.status).toBe(404);
    for (const pfad of ["set-password", "verify-password"])
      expect(
        (await w.sandra.anfrage(`/api/auth/${pfad}`, { body: { newPassword: NEU, password: ALT } }))
          .status,
        pfad,
      ).toBe(404);
    expect(await w.anmelden("sandra", ALT)).toBe(200);
  });

  it("ends an open link, and a change under way never undoes a reset", async () => {
    const w = await weber();
    const offen = await w.link(w.jonas, w.sandra.nutzerId);
    expect((await aendern(w.sandra)).status).toBe(200);
    expect(await w.setzen(offen.token)).toBe(404);

    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const ergebnisse = await Promise.all([
      w.setzen(token, "vom-link-gesetzt-1"),
      aendern(w.sandra, NEU, "vom-eindringling-1").then((a) => a.status),
    ]);
    // one of the two wins as a whole; the password is the winner's
    expect(ergebnisse.filter((s) => s === 200)).toHaveLength(1);
    const sieger = ergebnisse[0] === 200 ? "vom-link-gesetzt-1" : "vom-eindringling-1";
    expect(await w.anmelden("sandra", sieger)).toBe(200);
  });
});
