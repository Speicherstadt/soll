import { expect, it } from "vitest";
import { ELBHOF, HB, neuesHaben, zugangSetzen } from "./haben-testhilfen.ts";
import {
  IMP,
  koerper,
  uebernehmen,
  WEBER_CSV,
  weberZumUmzug,
  zuordnungFuer,
} from "./importe-testhilfen.ts";
import { json, PZ } from "./projektzeit-testhilfen.ts";

it("a customer connected with Haben since stays the same for the next import", async () => {
  const haben = neuesHaben();
  const { weber, sandra, max } = await weberZumUmzug({ habenFetch: haben.fetch });
  const body = koerper(zuordnungFuer(sandra.nutzerId, max.nutzerId), WEBER_CSV);
  await uebernehmen(weber, body);
  const kunden = async () =>
    (await json(await weber.anfrage(`${PZ}/kunden`))).kunden as Record<string, unknown>[];
  await zugangSetzen(weber, haben);
  const [elbhof] = await kunden();
  const verbunden = await weber.anfrage(`${HB}/kontakte/${ELBHOF}`, {
    body: { kundeId: elbhof?.kundeId },
  });
  expect(verbunden.status).toBe(200);

  const probe = await json(await weber.anfrage(`${IMP}/probelauf`, { body }));
  expect(probe.zahlen).toMatchObject({ kunden: { neu: 0, vorhanden: 1 } });
  await uebernehmen(weber, body);
  expect(await kunden()).toEqual([
    expect.objectContaining({ kundeId: elbhof?.kundeId, externQuelle: "haben", externId: ELBHOF }),
  ]);
});
