import { describe, expect, it } from "vitest";
import { TEST_URL, testServer } from "../test-server.ts";
import { mitToken, tokenVon } from "./zugaenge-testhilfen.ts";

/** Signs in directly via app.request so the test controls Origin, Referer, and Sec-Fetch-Site freely */
const sitzungCookie = async (
  app: ReturnType<typeof testServer>["app"],
  email: string,
  password: string,
  betriebId: string,
) => {
  const login = await app.request(`${TEST_URL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: TEST_URL },
    body: JSON.stringify({ email, password }),
  });
  expect(login.status).toBe(200);
  const cookie = login.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");
  const aktiv = await app.request(`${TEST_URL}/api/auth/organization/set-active`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: TEST_URL, cookie },
    body: JSON.stringify({ organizationId: betriebId }),
  });
  expect(aktiv.status).toBe(200);
  const neu = aktiv.headers.getSetCookie();
  return neu.length > 0 ? neu.map((line) => line.split(";")[0]).join("; ") : cookie;
};

describe("CSRF origin check on /api/v1", () => {
  it("Angriff: rejects state-changing session requests with cross-site, same-site, foreign Origin, null Origin, or foreign Referer", async () => {
    const server = testServer();
    const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    const cookie = await sitzungCookie(
      server.app,
      "weber@betrieb.test",
      "geheim-geheim-123",
      jonas.betriebId,
    );

    const angriffe: Record<string, string>[] = [
      { "sec-fetch-site": "cross-site", origin: TEST_URL },
      { "sec-fetch-site": "same-site", origin: TEST_URL },
      { origin: "https://evil.example" },
      { origin: "null" },
      { referer: "https://evil.example/form" },
    ];

    for (const headers of angriffe) {
      const antwort = await server.app.request(`${TEST_URL}/api/v1/zugaenge`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie, ...headers },
        body: JSON.stringify({ name: "CSRF", gueltigTage: null }),
      });
      expect(antwort.status, JSON.stringify(headers)).toBe(403);
      expect(await antwort.json()).toEqual({ fehler: "herkunft_verboten" });
    }
  });

  it("allows same-origin session mutations, safe GET requests, and Bearer tokens from any origin", async () => {
    const server = testServer();
    const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    const cookie = await sitzungCookie(
      server.app,
      "weber@betrieb.test",
      "geheim-geheim-123",
      jonas.betriebId,
    );

    // Same-origin mutation passes
    const okPost = await server.app.request(`${TEST_URL}/api/v1/zugaenge`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie,
        "sec-fetch-site": "same-origin",
        origin: TEST_URL,
      },
      body: JSON.stringify({ name: "OK", gueltigTage: null }),
    });
    expect(okPost.status).toBe(201);

    // Safe GET passes even with cross-site Sec-Fetch-Site
    const okGet = await server.app.request(`${TEST_URL}/api/v1/betrieb`, {
      method: "GET",
      headers: { cookie, "sec-fetch-site": "cross-site" },
    });
    expect(okGet.status).toBe(200);

    // Bearer token is not subject to cookie CSRF check
    const { token } = await tokenVon(jonas);
    const api = mitToken(server, token);
    const okBearer = await api("/api/v1/arbeitszeit/stempelungen", {
      body: { art: "kommen" },
      headers: { origin: "https://script.example" },
    });
    expect(okBearer.status).toBe(201);
  });
});
