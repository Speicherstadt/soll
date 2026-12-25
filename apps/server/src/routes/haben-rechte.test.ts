import { describe, expect, it } from "vitest";
import { ELBHOF, HB, mitHaben, uebergeben, zugangSetzen } from "./haben-testhilfen.ts";

/*
 * Haben belongs to the business and may keep an answer back as long as it likes: what the caller may
 * do is asked again before anything more is written or sent
 */

/** A Weber whose Haben, once it is set up, keeps back every answer until told */
const mitWartendemHaben = async (optionen: { verbunden: boolean }) => {
  const da = Promise.withResolvers<void>();
  const weiter = Promise.withResolvers<void>();
  const halt = { an: false, rufe: 0 };
  const w = await mitHaben({
    ...optionen,
    holen: (haben) =>
      (async (...frage: Parameters<typeof fetch>) => {
        const antwort = await haben.fetch(...frage);
        if (halt.an) {
          halt.rufe += 1;
          da.resolve();
          await weiter.promise;
        }
        return antwort;
      }) as typeof fetch,
  });
  if (!optionen.verbunden) await zugangSetzen(w.weber, w.haben);
  halt.an = true;
  const kunden = () => w.server.sqlite.query("SELECT kunde_id FROM kunden").all().length;
  return { ...w, halt, da: da.promise, weiter: weiter.resolve, kunden };
};
type W = Awaited<ReturnType<typeof mitWartendemHaben>>;

/** Chooses a second business of their own in the session, while the role in the first one ends */
const andererBetrieb = async (w: W) => {
  const neu = { name: "Weber Zweitbetrieb", slug: "weber-zwei" };
  const angelegt = await w.weber.anfrage("/api/auth/organization/create", { body: neu });
  const { id } = (await angelegt.json()) as { id: string };
  const gewaehlt = { body: { organizationId: id } };
  expect((await w.weber.anfrage("/api/auth/organization/set-active", gewaehlt)).status).toBe(200);
  w.server.sqlite.run(
    "UPDATE mitgliedschaften SET rolle = 'mitarbeiter' WHERE nutzer_id = ? AND betrieb_id <> ?",
    [w.weber.nutzerId, id],
  );
};

const enden: [string, (w: W) => unknown][] = [
  ["the role, while another business is chosen", andererBetrieb],
  [
    "the module",
    async (w) => {
      const aus = { method: "PATCH", body: { projektzeit: false } };
      expect((await w.weber.anfrage("/api/v1/betrieb/module", aus)).status).toBe(200);
    },
  ],
  [
    "the role",
    (w) =>
      w.server.sqlite.run("UPDATE mitgliedschaften SET rolle = 'mitarbeiter' WHERE nutzer_id = ?", [
        w.weber.nutzerId,
      ]),
  ],
  [
    "the session",
    (w) => w.server.sqlite.run("DELETE FROM session WHERE user_id = ?", [w.weber.nutzerId]),
  ],
];

describe("Haben answering after the caller's rights have ended", () => {
  it("links a contact while they hold", async () => {
    const w = await mitWartendemHaben({ verbunden: false });
    const vorher = w.kunden();
    const spaet = w.weber.anfrage(`${HB}/kontakte/${ELBHOF}`, { body: {} });
    await w.da;
    w.weiter();
    expect((await spaet).status).toBe(201);
    expect(w.kunden()).toBe(vorher + 1);
  });

  it.each(enden)("links no contact without %s", async (_, beenden) => {
    const w = await mitWartendemHaben({ verbunden: false });
    const vorher = w.kunden();
    const spaet = w.weber.anfrage(`${HB}/kontakte/${ELBHOF}`, { body: {} });
    await w.da;
    await beenden(w);
    w.weiter();
    expect((await spaet).status).toBe(403);
    expect(w.kunden()).toBe(vorher);
  });

  it.each(enden)("lists no contacts without %s", async (_, beenden) => {
    const w = await mitWartendemHaben({ verbunden: true });
    const spaet = w.weber.anfrage(`${HB}/kontakte`);
    await w.da;
    await beenden(w);
    w.weiter();
    const antwort = await spaet;
    expect(antwort.status).toBe(403);
    expect(await antwort.json()).toEqual({ fehler: "keine_berechtigung" });
  });

  it("goes on with the next transfer where it stopped, nothing twice", async () => {
    const w = await mitWartendemHaben({ verbunden: true });
    const ids = [w.sandraMontage.buchungId, w.jonasFahrt.buchungId];
    const rolle = (neu: string) =>
      w.server.sqlite.run("UPDATE mitgliedschaften SET rolle = ? WHERE nutzer_id = ?", [
        neu,
        w.weber.nutzerId,
      ]);
    const spaet = uebergeben(w.weber, ids);
    await w.da;
    rolle("mitarbeiter");
    w.weiter();
    expect((await spaet).status).toBe(403);
    rolle("inhaber");
    expect((await uebergeben(w.weber, ids)).status).toBe(200);
    expect(w.halt.rufe).toBe(2);
    expect(w.haben.leistungen()).toHaveLength(2);
  });

  it.each(enden)("notes what Haben took and sends no more without %s", async (_, beenden) => {
    const w = await mitWartendemHaben({ verbunden: true });
    const spaet = uebergeben(w.weber, [w.sandraMontage.buchungId, w.jonasFahrt.buchungId]);
    await w.da;
    await beenden(w);
    w.weiter();
    expect((await spaet).status).toBe(403);
    expect(w.halt.rufe).toBe(1);
    const gesendet = "SELECT gesendet_am IS NOT NULL AS da FROM haben_uebergaben ORDER BY da";
    expect(w.server.sqlite.query(gesendet).all()).toEqual([{ da: 0 }, { da: 1 }]);
  });
});
