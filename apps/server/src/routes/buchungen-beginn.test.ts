import { expect, it } from "vitest";
import { json, PZ } from "./projektzeit-testhilfen.ts";
import { buchen, um, werkstatt } from "./stoppuhr-testhilfen.ts";

it("checks a booking whose beginning alone changes", async () => {
  const w = await werkstatt();
  w.server.stelleUhr(um("18:00"));
  const b = { projektId: w.projekt.projektId, taetigkeitId: w.montage.taetigkeitId };
  await buchen(w.sandra, { ...b, beginn: um("08:00"), ende: um("10:00") });
  const zweite = await buchen(w.sandra, { ...b, beginn: um("10:00"), ende: um("12:00") });
  const aendern = async (beginn: number) => {
    const r = await w.sandra.anfrage(`${PZ}/buchungen/${zweite.buchungId}`, {
      method: "PATCH",
      body: { beginn },
    });
    return [r.status, (await json(r)).fehler];
  };
  expect(await aendern(um("13:00"))).toEqual([422, "spanne"]);
  expect(await aendern(um("09:00"))).toEqual([409, "ueberschneidung"]);
});
