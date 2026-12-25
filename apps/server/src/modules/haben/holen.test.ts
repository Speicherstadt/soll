import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sicherHolen } from "../umzug/index.ts";
import { kontakteLesen, leistungSenden } from "./haben-api.ts";
import { habenHolen } from "./holen.ts";

/** Calls to a business's Haben reach public https addresses only, unless the operator allows more */

let server: ReturnType<typeof Bun.serve>;
const anfragen: { methode: string; token: string | null; text: string }[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (anfrage) => {
      anfragen.push({
        methode: anfrage.method,
        token: anfrage.headers.get("authorization"),
        text: await anfrage.text(),
      });
      if (new URL(anfrage.url).pathname.endsWith("/kontakte"))
        return Response.json({ data: [], total: 0 });
      return Response.json({ id: "l1" }, { status: 201 });
    },
  });
});
afterAll(() => server.stop(true));

const nachInnen = async () => [{ address: "127.0.0.1", family: 4 }];
const anschluss = (basis: string, erlaubt: string[] = []) => ({
  fetch: habenHolen(new Set(erlaubt), sicherHolen(nachInnen)),
  basis: `${basis}/api/v1`,
  token: "geheim",
});

describe("giving up on Haben", () => {
  const warte = (ms: number) => new Promise((fertig) => setTimeout(fertig, ms));

  it("sends nothing any more once the time is over, however late the DNS answers", async () => {
    anfragen.length = 0;
    const spaet = async () => {
      await warte(400);
      return nachInnen();
    };
    const ursprung = `http://haben.lokal:${server.port}`;
    const holen = habenHolen(new Set([ursprung]), sicherHolen(spaet));
    await expect(
      holen(`${ursprung}/api/v1/leistungen`, {
        method: "POST",
        body: "{}",
        signal: AbortSignal.timeout(100),
      }),
    ).rejects.toThrow("nicht_erreichbar");
    await warte(800);
    expect(anfragen).toEqual([]);
  });

  it("closes a connection that is open", async () => {
    const zu = Promise.withResolvers<boolean>();
    const langsam = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (anfrage) => {
        anfrage.signal.addEventListener("abort", () => zu.resolve(true));
        await warte(2_000);
        zu.resolve(false);
        return new Response("{}");
      },
    });
    const ursprung = `http://127.0.0.1:${langsam.port}`;
    const holen = habenHolen(new Set([ursprung]));
    await expect(holen(ursprung, { signal: AbortSignal.timeout(200) })).rejects.toThrow();
    expect(await zu.promise).toBe(true);
    langsam.stop(true);
  });
});

describe("the address of Haben", () => {
  it.each([
    "http://127.0.0.1",
    "https://169.254.169.254",
    "https://[::1]",
    "http://haben.example.de",
    // a public name that resolves to an inner address
    "https://haben.example.de",
  ])("is not called at %s", async (adresse) => {
    anfragen.length = 0;
    const basis = adresse.includes("[") ? adresse : `${adresse}:${server.port}`;
    expect(await kontakteLesen(anschluss(basis))).toEqual({
      ok: false,
      fehler: "adresse_intern",
      meldung: "",
    });
    expect(anfragen).toEqual([]);
  });

  it("is called with token and body where the operator allows it", async () => {
    anfragen.length = 0;
    const basis = `http://127.0.0.1:${server.port}`;
    const ziel = anschluss(basis, [basis]);
    expect(await kontakteLesen(ziel)).toEqual({ ok: true, wert: [], status: 200 });
    const gesendet = await leistungSenden(ziel, {
      contactId: "k1",
      date: "2026-11-20",
      minutes: 60,
      description: "Montage",
    } as never);
    expect(gesendet).toMatchObject({ ok: true });
    expect(anfragen.map((a) => [a.methode, a.token])).toEqual([
      ["GET", "Bearer geheim"],
      ["POST", "Bearer geheim"],
    ]);
    expect(JSON.parse(anfragen[1]?.text ?? "")).toMatchObject({ description: "Montage" });
  });
});
