import { describe, expect, it } from "vitest";
import { testServer } from "../test-server.ts";

describe("signing up", () => {
  it("needs a password of at least 12 characters, as an invitation does", async () => {
    const server = testServer();
    const b = server.browser();
    const kurz = await b.anfrage("/api/auth/sign-up/email", {
      body: { email: "mia@elbblick.test", password: "elf-zeich11", name: "Mia" },
    });
    expect(kurz.status).toBe(400);
    const lang = await b.anfrage("/api/auth/sign-up/email", {
      body: { email: "mia@elbblick.test", password: "zwoelf-zch12", name: "Mia" },
    });
    expect(lang.status).toBe(200);
  });

  const konto = (server: ReturnType<typeof testServer>, name: string, extra = {}) =>
    server.browser().anfrage("/api/auth/sign-up/email", {
      body: { email: `${name}@elbblick.test`, password: "geheim-geheim-123", name, ...extra },
    });
  const darf = async (server: ReturnType<typeof testServer>) =>
    (await server.browser().anfrage("/api/v1/anmeldung")).json();

  it("closed, takes the first account of an empty instance and then only invited people", async () => {
    const server = testServer({ registrierungOffen: false });
    expect(await darf(server)).toMatchObject({ registrierung: true });
    const mia = await server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    expect(await darf(server)).toMatchObject({ registrierung: false });
    const fremd = await konto(server, "fremd");
    expect(fremd.status).toBe(403);
    expect(await fremd.json()).toMatchObject({ code: "REGISTRIERUNG_ZU" });
    // an invited person still gets an account
    const tom = await server.eingeladen(mia, "mitarbeiter", "tom");
    expect((await tom.anfrage("/api/v1/betrieb")).status).toBe(200);
    // the refusal comes before the check of the address, so it tells nothing about accounts
    expect((await konto(server, "mia")).status).toBe(403);
  });

  it("closed, gives an empty instance one first account even when several sign up at once", async () => {
    const server = testServer({ registrierungOffen: false });
    const antworten = await Promise.all(
      ["mia", "fremd", "noch-fremd"].map((name) =>
        server.browser().anfrage("/api/auth/sign-up/email", {
          body: { email: `${name}@elbblick.test`, password: "geheim-geheim-123", name },
        }),
      ),
    );
    expect(antworten.map((a) => a.status).sort()).toEqual([200, 403, 403]);
    expect(server.sqlite.query("SELECT count(*) AS n FROM user").get()).toEqual({ n: 1 });
  });

  it("closed, a sign-up whose write fails does not keep the owner out of an empty instance", async () => {
    const server = testServer({ registrierungOffen: false });
    // the database refuses the row itself, as late as an account can be refused
    server.sqlite.run(
      "CREATE TRIGGER voll BEFORE INSERT ON user BEGIN SELECT RAISE(ABORT, 'x'); END",
    );
    expect((await konto(server, "fremd")).status).toBe(422);
    server.sqlite.run("DROP TRIGGER voll");
    expect((await konto(server, "mia")).status).toBe(200);
  });

  it("open, stays as it was", async () => {
    const server = testServer();
    expect((await konto(server, "mia")).status).toBe(200);
    expect(await darf(server)).toMatchObject({ registrierung: true });
    expect((await konto(server, "tom")).status).toBe(200);
  });

  it("leaves a new account without a business until it creates one", async () => {
    const server = testServer();
    const b = server.browser();
    await b.anfrage("/api/auth/sign-up/email", {
      body: { email: "mia@elbblick.test", password: "geheim-geheim-123", name: "Mia" },
    });
    const betrieb = await b.anfrage("/api/v1/betrieb");
    expect(betrieb.status).toBe(403);
    expect(await betrieb.json()).toEqual({ fehler: "kein_betrieb" });
  });
});

describe("usernames", () => {
  it("tells nobody whether one is taken", async () => {
    const server = testServer();
    const antwort = await server.browser().anfrage("/api/auth/is-username-available", {
      body: { username: "sandra" },
    });
    expect(antwort.status).toBe(404);
  });

  it.each(["username", "displayUsername"])("are not told by signing up with a %s", async (feld) => {
    const server = testServer();
    const inhaber = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    await server.eingeladen(inhaber, "mitarbeiter", "sandra");
    const frage = async (name: string) => {
      const antwort = await server.browser().anfrage("/api/auth/sign-up/email", {
        body: { email: "x@fremd.test", password: "kurz", name: "x", [feld]: name },
      });
      return [antwort.status, await antwort.text()];
    };
    expect(await frage("sandra")).toEqual(await frage("gibtesnicht"));
  });
});
