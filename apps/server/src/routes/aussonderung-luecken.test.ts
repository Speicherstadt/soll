import { expect, it } from "vitest";
import { aussondern } from "../modules/arbeitszeit/index.ts";
import { testGeraet } from "./geraet-test-hilfen.ts";
import { abgeschlossen, json, um } from "./monat-testhilfen.ts";

/** Sandra's phone stamped in October, closed and due on 2029-01-01, and `spaeter` in November */
const mitGeraet = async (spaeter: readonly [number, "kommen" | "gehen", string][]) => {
  const geraet = await testGeraet();
  const { server, sandra } = await abgeschlossen({}, async (w) => {
    await w.sandra.anfrage(`/api/v1/arbeitszeit/geraete/${geraet.geraetId}`, {
      method: "PUT",
      body: { schluessel: geraet.schluessel },
    });
    for (const [nummer, art, zeit] of [
      [1, "kommen", "2026-10-07T08:00:00+02:00"],
      [2, "gehen", "2026-10-07T16:00:00+02:00"],
      ...spaeter,
    ] as const) {
      const body = await geraet.offline(nummer, art, um(zeit), w.server.jetzt());
      const antwort = await w.sandra.anfrage("/api/v1/arbeitszeit/stempelungen/offline", { body });
      expect(antwort.status).toBe(201);
    }
  });
  const luecken = async () =>
    (await json(await sandra.anfrage("/api/v1/arbeitszeit/tag?datum=2026-11-05"))).luecken;
  const entfernen = () => {
    const neujahr = um("2029-01-01T00:00:00+01:00");
    expect(aussondern(server.db, server.schreibDb, neujahr).ausgesondert).toHaveLength(1);
  };
  return { luecken, entfernen, geraetId: geraet.geraetId };
};

it("numbers gone with a removed month are no gap", async () => {
  const { luecken, entfernen } = await mitGeraet([
    [3, "kommen", "2026-11-05T08:00:00+01:00"],
    [4, "gehen", "2026-11-05T12:00:00+01:00"],
  ]);
  expect(await luecken()).toEqual([]);
  entfernen();
  expect(await luecken()).toEqual([]);
});

it("a number missing within a month that is kept stays a gap", async () => {
  const { luecken, entfernen, geraetId } = await mitGeraet([
    [3, "kommen", "2026-11-05T08:00:00+01:00"],
    [5, "gehen", "2026-11-05T12:00:00+01:00"],
  ]);
  const vier = [{ geraetId, von: 4, bis: 4 }];
  expect(await luecken()).toEqual(vier);
  entfernen();
  expect(await luecken()).toEqual(vier);
});
