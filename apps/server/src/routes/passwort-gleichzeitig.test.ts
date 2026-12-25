import { afterEach, describe, expect, it, vi } from "vitest";
import { mitClientIp } from "../auth/client-ip.ts";
import { TEST_URL } from "../test-server.ts";
import { passkeyGeraet } from "./passkey-testhilfen.ts";
import { ALT, NEU, weber } from "./passwort-testhilfen.ts";

afterEach(() => vi.restoreAllMocks());

/** Signs in and keeps the cookie, for requests the test sends by hand */
const cookieVon = async (w: Weber): Promise<string> => {
  const antwort = await w.server.app.request(`${TEST_URL}/api/auth/sign-in/username`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: TEST_URL },
    body: JSON.stringify({ username: "sandra", password: ALT }),
  });
  const cookie = antwort.headers
    .getSetCookie()
    .map((z) => z.split(";")[0])
    .join("; ");
  await w.server.app.request(`${TEST_URL}/api/auth/organization/set-active`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: TEST_URL, cookie },
    body: JSON.stringify({ organizationId: w.jonas.betriebId }),
  });
  return cookie;
};

/** Holds the next check of the old password, or of a passkey, until `weiter` is called */
const aufhalten = (woran = ALT) => {
  const echt = crypto.subtle.digest.bind(crypto.subtle);
  const tor = Promise.withResolvers<void>();
  const erreicht = Promise.withResolvers<void>();
  const spion = vi.spyOn(crypto.subtle, "digest").mockImplementation(async (verfahren, daten) => {
    if (new TextDecoder().decode(daten as Uint8Array).includes(woran)) {
      spion.mockRestore();
      erreicht.resolve();
      await tor.promise;
    }
    return echt(verfahren, daten);
  });
  return { erreicht: erreicht.promise, weiter: tor.resolve };
};

type Weber = Awaited<ReturnType<typeof weber>>;

const aendern = async (w: Weber, weg: "reset" | "own change", token: string) =>
  weg === "reset"
    ? w.setzen(token)
    : (await w.sandra.anfrage("/api/v1/konto/passwort", { body: { bisher: ALT, neu: NEU } }))
        .status;

const sitzungen = (w: Weber) =>
  w.server.sqlite.query("SELECT id FROM session WHERE user_id = ?").all(w.sandra.nutzerId);

describe("Angriff: what is under way while the password changes (#208)", () => {
  for (const weg of ["reset", "own change"] as const) {
    it(`a sign-in with the old password leaves no session behind a ${weg}`, async () => {
      const w = await weber();
      const { token } = await w.link(w.jonas, w.sandra.nutzerId);
      const angreifer = w.server.browser();
      const halt = aufhalten();
      const anmeldung = angreifer.anfrage("/api/auth/sign-in/username", {
        body: { username: "sandra", password: ALT },
      });
      await halt.erreicht;
      expect(await aendern(w, weg, token)).toBe(200);
      halt.weiter();
      expect((await anmeldung).status).toBe(401);
      const sitzung = await (await angreifer.anfrage("/api/auth/get-session")).json();
      expect(sitzung).toBeNull();
    });
  }

  it("a sign-in with a passkey leaves no session behind a reset", async () => {
    const w = await weber();
    const geraet = passkeyGeraet();
    expect((await geraet.eintragen(w.sandra)).status).toBe(200);
    expect((await geraet.anmelden(w.server.browser())).status).toBe(200);
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const angreifer = w.server.browser();
    const halt = aufhalten("webauthn.get");
    const anmeldung = geraet.anmelden(angreifer);
    await halt.erreicht;
    expect(await w.setzen(token)).toBe(200);
    halt.weiter();
    expect((await anmeldung).status).toBe(401);
    expect(await (await angreifer.anfrage("/api/auth/get-session")).json()).toBeNull();
    expect(sitzungen(w)).toEqual([]);
  });

  for (const weg of ["reset", "own change"] as const) {
    it(`a passkey being added by a session a ${weg} ends is not kept`, async () => {
      const w = await weber();
      const { token } = await w.link(w.jonas, w.sandra.nutzerId);
      const angreifer = w.server.browser();
      await angreifer.anfrage("/api/auth/sign-in/username", {
        body: { username: "sandra", password: ALT },
      });
      await angreifer.anfrage("/api/auth/organization/set-active", {
        body: { organizationId: w.jonas.betriebId },
      });
      const halt = aufhalten("webauthn.create");
      const eintrag = passkeyGeraet().eintragen(angreifer);
      await halt.erreicht;
      expect(await aendern(w, weg, token)).toBe(200);
      halt.weiter();
      expect((await eintrag).status).toBe(401);
      expect(w.server.sqlite.query("SELECT id FROM passkey").all()).toEqual([]);
    });
  }

  for (const weg of ["reset", "own change"] as const) {
    it(`a passkey allowed with the old password does not begin after a ${weg}`, async () => {
      const w = await weber();
      const { token } = await w.link(w.jonas, w.sandra.nutzerId);
      const angreifer = w.server.browser();
      await angreifer.anfrage("/api/auth/sign-in/username", {
        body: { username: "sandra", password: ALT },
      });
      await angreifer.anfrage("/api/auth/organization/set-active", {
        body: { organizationId: w.jonas.betriebId },
      });
      const halt = aufhalten();
      const eintrag = passkeyGeraet().eintragen(angreifer);
      await halt.erreicht;
      expect(await aendern(w, weg, token)).toBe(200);
      halt.weiter();
      expect((await eintrag).status).toBe(401);
      expect(w.server.sqlite.query("SELECT id FROM passkey").all()).toEqual([]);
    });
  }

  it("a request with its body held back makes no API token after the reset", async () => {
    const w = await weber();
    const cookie = await cookieVon(w);
    const { token } = await w.link(w.jonas, w.sandra.nutzerId);
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (r) => w.server.app.fetch(mitClientIp(r, "203.0.113.9")),
    });
    try {
      const inhalt = JSON.stringify({ name: "Hintertuer", gueltigTage: null });
      const antwort = Promise.withResolvers<string>();
      const stuecke: string[] = [];
      const socket = await Bun.connect({
        hostname: "127.0.0.1",
        port: server.port ?? 0,
        socket: {
          data: (_s, d) => {
            stuecke.push(d.toString());
            antwort.resolve(stuecke.join(""));
          },
        },
      });
      socket.write(
        `POST /api/v1/zugaenge HTTP/1.1\r\nHost: localhost\r\nOrigin: ${TEST_URL}\r\nCookie: ${cookie}\r\nContent-Type: application/json\r\nContent-Length: ${inhalt.length}\r\n\r\n${inhalt.slice(0, 5)}`,
      );
      await new Promise((weiter) => setTimeout(weiter, 200));
      expect(await w.setzen(token)).toBe(200);
      socket.write(inhalt.slice(5));
      const text = await antwort.promise;
      socket.end();
      const api = /"token":"([^"]+)"/.exec(text)?.[1] ?? "keiner";
      const danach = await w.server.app.request(`${TEST_URL}/api/v1/betrieb`, {
        headers: { authorization: `Bearer ${api}` },
      });
      expect(text.split("\r\n")[0]).toContain("401");
      expect(danach.status).toBe(401);
    } finally {
      await server.stop(true);
    }
  });
});
