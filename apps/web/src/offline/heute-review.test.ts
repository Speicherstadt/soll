import { expect, it } from "vitest";
import type { Stempel, TagAnsicht } from "../zeiten/typen.ts";
import { mitWartenden } from "./heute.ts";

it("takes neither credit nor holiday of yesterday into the day a waiting Kommen starts", () => {
  // Thursday 19 November: leave, credited 8:00; the device is offline on Friday morning
  const ansicht = {
    nutzerId: "tom",
    name: "Tom",
    tag: "2026-11-19",
    jetzt: Date.parse("2026-11-19T18:00:00+01:00"),
    sollMinuten: 480,
    feiertag: "Feiertag von gestern",
    gutschriftMinuten: 480,
    stempelungen: [],
    umfeld: [],
  } as unknown as TagAnsicht;
  const zeitpunkt = Date.parse("2026-11-20T07:58:00+01:00");
  const kommen = { stempelId: "k", art: "kommen", zeitpunkt, wartend: true } as unknown as Stempel;
  const neu = mitWartenden(ansicht, [kommen], zeitpunkt + 120_000);
  expect(neu.tag).toBe("2026-11-20");
  expect(neu.sollMinuten).toBeNull();
  expect([neu.gutschriftMinuten, neu.feiertag]).toEqual([0, null]);
});
