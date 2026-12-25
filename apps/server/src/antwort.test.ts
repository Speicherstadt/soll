import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { temporaerOrdner } from "./test-ordner.ts";
import { TEST_URL, testServer } from "./test-server.ts";

/** What every answer of the server carries, whatever the route (antwort.ts) */

const mitApp = () => {
  const web = join(temporaerOrdner("soll-antwort-"), "web");
  mkdirSync(join(web, "assets"), { recursive: true });
  writeFileSync(join(web, "index.html"), "<!doctype html><title>Soll</title>");
  writeFileSync(join(web, "assets", "app-1.js"), `/*${"x".repeat(5_000)}*/`);
  return testServer({ webVerzeichnis: web });
};

describe("every answer", () => {
  it.each(["/", "/heute", "/assets/app-1.js", "/health", "/api/v1/betrieb", "/api/v1/nichts"])(
    "forbids framing, guessing of types and passing on addresses: %s",
    async (pfad) => {
      const { headers } = await mitApp().app.request(`${TEST_URL}${pfad}`);
      expect(headers.get("x-content-type-options")).toBe("nosniff");
      expect(headers.get("x-frame-options")).toBe("DENY");
      expect(headers.get("content-security-policy")).toBe("frame-ancestors 'none'");
      // an invitation and a password link carry their secret in the address
      expect(headers.get("referrer-policy")).toBe("same-origin");
    },
  );

  it("keeps a stricter value a route sets itself: the calendar feed", async () => {
    const server = testServer();
    const inhaber = await server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    await inhaber.anfrage("/api/v1/einrichtung/betrieb", {
      method: "PUT",
      body: {
        name: "Café Elbblick",
        land: "HH",
        fragen: { beschaeftigte: true, schichten: true, kunden: false, stempelort: false },
      },
    });
    const abo = await inhaber.anfrage("/api/v1/dienstplan/kalender", { body: { sprache: "de" } });
    const { url } = (await abo.json()) as { url: string };
    const feed = await server.app.request(url);
    expect(feed.status).toBe(200);
    expect(feed.headers.get("referrer-policy")).toBe("no-referrer");
    expect(feed.headers.get("x-frame-options")).toBe("DENY");
  });

  it("is compressed for whoever takes it, and unchanged once unpacked", async () => {
    const { app } = mitApp();
    for (const pfad of ["/api/v1/openapi.json", "/assets/app-1.js"]) {
      const roh = await app.request(`${TEST_URL}${pfad}`);
      expect(roh.headers.get("content-encoding"), pfad).toBeNull();
      const gepackt = await app.request(`${TEST_URL}${pfad}`, {
        headers: { "accept-encoding": "gzip" },
      });
      expect(gepackt.headers.get("content-encoding"), pfad).toBe("gzip");
      expect(gepackt.headers.get("vary")?.toLowerCase(), pfad).toContain("accept-encoding");
      const bytes = new Uint8Array(await gepackt.arrayBuffer());
      const text = await roh.text();
      expect(bytes.length, pfad).toBeLessThan(text.length / 2);
      expect(new TextDecoder().decode(Bun.gunzipSync(bytes)), pfad).toBe(text);
    }
  });

  it("is JSON without details when a route throws, and the error is logged", async () => {
    const zeilen: string[] = [];
    const server = testServer({ log: (zeile) => zeilen.push(zeile) });
    const inhaber = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    server.sqlite.run("ALTER TABLE standorte RENAME TO weg");
    const antwort = await inhaber.anfrage("/api/v1/standorte");
    expect(antwort.status).toBe(500);
    expect(await antwort.json()).toEqual({ fehler: "server_fehler" });
    expect(antwort.headers.get("x-frame-options")).toBe("DENY");
    expect(zeilen.join("\n")).toContain("standorte");
  });
});
