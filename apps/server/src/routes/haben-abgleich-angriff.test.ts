import { describe, expect, it } from "vitest";
import { abgleichLauf } from "../modules/haben/index.ts";
import { HB, mitHaben, zugangSetzen } from "./haben-testhilfen.ts";
import { json, PZ } from "./projektzeit-testhilfen.ts";
import { um } from "./stoppuhr-testhilfen.ts";

/* Attacks on "Kunden abgleichen" (#267): each expects the safe outcome */

const bereit = async (holen?: NonNullable<Parameters<typeof mitHaben>[0]>["holen"]) => {
  const w = await mitHaben({ verbunden: false, ...(holen ? { holen } : {}) });
  await zugangSetzen(w.weber, w.haben);
  const an = () => w.weber.anfrage(`${HB}/abgleich`, { method: "PUT", body: { aktiv: true } });
  const logs: string[] = [];
  const lauf = () =>
    abgleichLauf(
      {
        db: w.server.db,
        schreibDb: w.server.schreibDb,
        schluessel: w.server.geheimerSchluessel,
        holen: w.haben.fetch,
      },
      um("23:00"),
      (z) => logs.push(z),
    );
  const kunden = async () =>
    (await json(await w.weber.anfrage(`${PZ}/kunden`))).kunden as { name: string }[];
  return { ...w, an, lauf, logs, kunden };
};

describe("attacks on the sync", () => {
  it("logs no customer name and no token when the write fails", async () => {
    const w = await bereit();
    w.server.sqlite.run(
      "CREATE TRIGGER voll BEFORE INSERT ON kunden BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END",
    );
    await w.an().catch(() => {});
    await w.lauf();
    expect(w.logs.join()).toContain("fehlgeschlagen");
    expect(w.logs.join()).not.toContain("Hafenfest");
    expect(w.logs.join()).not.toContain(w.haben.token);
  });

  it("creates no double when two runs overlap", async () => {
    const w = await bereit();
    await Promise.all([w.an(), w.an(), w.lauf()]);
    await Promise.all([w.lauf(), w.lauf()]);
    expect((await w.kunden()).map((k) => k.name).sort()).toEqual(["Elbhof", "Hafenfest e. V."]);
  });

  it("writes nothing for a planner removed while Haben answers", async () => {
    const halt = { weg: async () => {} };
    const w = await bereit(
      (h) =>
        (async (...a: Parameters<typeof fetch>) => {
          const r = await h.fetch(...a);
          await halt.weg();
          return r;
        }) as typeof fetch,
    );
    const planer = await w.server.eingeladen(w.weber, "planer", "anna");
    await w.an();
    Object.assign(w.haben.kontakte[2] ?? {}, { name: "Neu" });
    halt.weg = async () => {
      w.server.sqlite.run("UPDATE mitgliedschaften SET rolle='mitarbeiter' WHERE rolle='planer'");
    };
    expect((await planer.anfrage(`${HB}/abgleich`, { body: {} })).status).toBe(403);
    expect((await w.kunden()).map((k) => k.name)).not.toContain("Neu");
  });

  it("refuses a cross-site request with the owner's cookie", async () => {
    const w = await bereit();
    await w.an();
    const rufe = w.haben.anfragen().length;
    for (const method of ["POST", "PUT"]) {
      const r = await w.server.app.request(`http://localhost${HB}/abgleich`, {
        method,
        headers: { origin: "https://boese.test", "sec-fetch-site": "cross-site" },
        body: JSON.stringify({ aktiv: true }),
      });
      expect(await r.clone().json()).toEqual({ fehler: "herkunft_verboten" });
      expect(r.status).toBe(403);
    }
    expect(w.haben.anfragen()).toHaveLength(rufe);
  });

  it("links and changes only its own business's customers for the same contact ids", async () => {
    const w = await bereit();
    const b = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    await b.anfrage("/api/v1/betrieb/module", { method: "PATCH", body: { projektzeit: true } });
    await zugangSetzen(b, w.haben);
    await w.an();
    await b.anfrage(`${HB}/abgleich`, { method: "PUT", body: { aktiv: true } });
    const vorher = await json(await b.anfrage(`${PZ}/kunden`));
    Object.assign(w.haben.kontakte[2] ?? {}, { name: "Neu" });
    await w.weber.anfrage(`${HB}/abgleich`, { body: {} });
    expect(await json(await b.anfrage(`${PZ}/kunden`))).toEqual(vorher);
    const fremd = (vorher as { kunden: { kundeId: string }[] }).kunden[0]?.kundeId;
    expect(
      (await w.weber.anfrage(`${PZ}/kunden/${fremd}`, { method: "PATCH", body: { name: "x" } }))
        .status,
    ).toBe(404);
  });
});
