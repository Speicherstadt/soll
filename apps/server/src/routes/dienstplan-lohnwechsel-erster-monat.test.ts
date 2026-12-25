import { expect, it } from "vitest";
import { elbblick, schichtVon } from "./dienstplan-testhilfen.ts";
import { type Json, json } from "./monat-testhilfen.ts";

const zwei = (n: number) => String(n).padStart(2, "0");

it("judges no monthly wage in a first month in which the wage changes", async () => {
  const { mia, lea, tom, standortId } = await elbblick();
  const neu = async (soll: number, cent: number) =>
    (
      await json(
        await mia.anfrage("/api/v1/arbeitszeit/modelle", {
          body: {
            name: `M${soll}`,
            sollMinuten: [soll, soll, soll, soll, soll, 0, 0],
            lohnArt: "monat",
            lohnCent: cent,
            minijob: false,
            gueltigAb: "2026-01-01",
          },
        }),
      )
    ).modellId;
  const v = await neu(480, 300000),
    h = await neu(120, 75000);
  for (const [modellId, gueltigAb] of [
    [v, "2026-11-02"],
    [h, "2026-11-23"],
  ])
    expect(
      (
        await mia.anfrage(`/api/v1/arbeitszeit/personen/${tom.nutzerId}/modell`, {
          method: "PUT",
          body: { modellId, gueltigAb },
        })
      ).status,
    ).toBeLessThan(300);
  for (let t = 2; t <= 27; t++) {
    const tag = `2026-11-${zwei(t)}`,
      wt = new Date(tag).getUTCDay();
    if (wt === 0 || wt === 6) continue;
    expect(
      (
        await lea.anfrage("/api/v1/dienstplan/schichten", {
          body: {
            ...schichtVon(standortId, tom.nutzerId, tag),
            beginnMinute: 480,
            endeMinute: t < 23 ? 990 : 600,
            pauseMinuten: t < 23 ? 30 : 0,
          },
        })
      ).status,
    ).toBe(201);
  }
  const b = (
    await json(
      await lea.anfrage(`/api/v1/dienstplan/woche?standortId=${standortId}&tag=2026-11-10`),
    )
  ).befunde as Json[];
  expect(b.filter((x) => x.regel === "R-14")).toEqual([]);
});
