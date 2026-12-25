import { expect, it } from "vitest";
import { aussondern } from "../modules/arbeitszeit/index.ts";
import { testGeraet } from "./geraet-test-hilfen.ts";
import { abgeschlossen, json, um } from "./monat-testhilfen.ts";

it("keeps the gap of a phone registered long after the months removed", async () => {
  const g = await testGeraet();
  const { server, sandra } = await abgeschlossen();
  server.stelleUhr(um("2028-11-06T09:00:00+01:00"));
  await sandra.anfrage(`/api/v1/arbeitszeit/geraete/${g.geraetId}`, {
    method: "PUT",
    body: { schluessel: g.schluessel },
  });
  // number 1 was lost, 2 and 3 arrived
  for (const [n, art, z] of [
    [2, "kommen", "2028-11-05T08:00:00+01:00"],
    [3, "gehen", "2028-11-05T12:00:00+01:00"],
  ] as const) {
    const a = await sandra.anfrage("/api/v1/arbeitszeit/stempelungen/offline", {
      body: await g.offline(n, art, um(z), server.jetzt()),
    });
    expect(a.status, await a.clone().text()).toBe(201);
  }
  const luecken = async () =>
    (await json(await sandra.anfrage("/api/v1/arbeitszeit/tag?datum=2028-11-05"))).luecken;
  const eins = [{ geraetId: g.geraetId, von: 1, bis: 1 }];
  expect(await luecken()).toEqual(eins);
  expect(
    aussondern(server.db, server.schreibDb, um("2029-01-01T00:00:00+01:00")).ausgesondert,
  ).toHaveLength(1);
  expect(await luecken()).toEqual(eins);
});
