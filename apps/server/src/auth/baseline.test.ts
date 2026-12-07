import { describe, expect, it } from "vitest";
import { TEST_URL, testServer } from "../test-server.ts";
import { CLIENT_IP_HEADER, clientIpErmittler, mitClientIp } from "./client-ip.ts";

describe("auth baseline (@speicherstadt/auth-baseline)", () => {
  it("Angriff: blocks /api/auth/update-user and /api/auth/change-email with 404", async () => {
    const server = testServer();
    const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");

    const updateUser = await jonas.anfrage("/api/auth/update-user", {
      body: { name: "Manipuliert" },
    });
    expect(updateUser.status).toBe(404);

    const changeEmail = await jonas.anfrage("/api/auth/change-email", {
      body: { newEmail: "fremd@evil.example" },
    });
    expect(changeEmail.status).toBe(404);
  });

  it("Angriff: rate-limits sign-in attempts per resolved client IP even outside production and ignores spoofed X-Forwarded-For", async () => {
    const server = testServer({ ratenGrenze: true });
    await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    const ermittle = clientIpErmittler([]);

    const stati: number[] = [];
    for (let i = 1; i <= 6; i++) {
      const raw = new Request(`${TEST_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: TEST_URL,
          "x-forwarded-for": `198.51.100.${i}`,
          [CLIENT_IP_HEADER]: `198.51.100.${100 + i}`,
        },
        body: JSON.stringify({ email: "weber@betrieb.test", password: "falsches-passwort-123" }),
      });
      const antwort = await server.app.request(
        mitClientIp(raw, ermittle(raw.headers, "203.0.113.9")),
      );
      stati.push(antwort.status);
    }
    expect(stati).toContain(429);
    // A different client IP is still allowed to sign in
    const anderer = new Request(`${TEST_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: TEST_URL },
      body: JSON.stringify({ email: "weber@betrieb.test", password: "geheim-geheim-123" }),
    });
    const ok = await server.app.request(
      mitClientIp(anderer, ermittle(anderer.headers, "203.0.113.42")),
    );
    expect(ok.status).toBe(200);
  });
});
