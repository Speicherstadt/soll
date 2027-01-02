import { describe, expect, it } from "vitest";
import { TEST_URL, testServer } from "../test-server.ts";

/** Just over the 64 KiB a route without a sign-in takes (#277) */
const ZU_GROSS = 64 * 1024 + 1;

/** Every route that reads a body from a caller it does not know yet; /mcp has a limit of its own */
const OHNE_ANMELDUNG = [
  "/api/auth/sign-in/email",
  "/api/auth/sign-up/email",
  "/api/v1/einladung/unbekannt/annehmen",
  "/api/v1/passwort/unbekannt",
  "/api/v1/passwort-vergessen",
  "/api/v1/pruefen",
  "/api/v1/kiosk/koppeln",
];

/** A JSON body of `bytes` bytes; in pieces it has no Content-Length, as a chunked upload */
const anfrage = (bytes: number, inStuecken: boolean) => {
  const text = JSON.stringify({ code: "A".repeat(bytes - '{"code":""}'.length) });
  return {
    method: "POST",
    headers: { "content-type": "application/json", origin: TEST_URL },
    body: inStuecken ? new Blob([text]).stream() : text,
    ...(inStuecken ? { duplex: "half" } : {}),
  };
};

describe("bodies without a sign-in", () => {
  it.each(OHNE_ANMELDUNG)("%s refuses a body over 64 KiB", async (pfad) => {
    const { app } = testServer();
    for (const inStuecken of [false, true]) {
      const antwort = await app.request(`${TEST_URL}${pfad}`, anfrage(ZU_GROSS, inStuecken));
      expect(antwort.status).toBe(413);
      expect(await antwort.json()).toEqual({ fehler: "zu_gross" });
    }
  });

  it("hands a body of exactly 64 KiB on to the route", async () => {
    const { app } = testServer();
    const antwort = await app.request(
      `${TEST_URL}/api/v1/kiosk/koppeln`,
      anfrage(ZU_GROSS - 1, true),
    );
    // read by the route: not a pairing code
    expect(antwort.status).toBe(400);
  });

  it("brakes guessing pairing codes per address", async () => {
    const { app, stelleUhr, jetzt } = testServer();
    const versuch = async (ip: string) =>
      (
        await app.request(`${TEST_URL}/api/v1/kiosk/koppeln`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-soll-client-ip": ip },
          body: JSON.stringify({ code: "AAAAAAAA" }),
        })
      ).status;
    for (let i = 0; i < 60; i++) expect(await versuch("192.0.2.1")).not.toBe(429);
    expect(await versuch("192.0.2.1")).toBe(429);
    // another address is not held back, and the first one only for a minute
    expect(await versuch("192.0.2.2")).not.toBe(429);
    stelleUhr(jetzt() + 60_000);
    expect(await versuch("192.0.2.1")).not.toBe(429);
  });
});
