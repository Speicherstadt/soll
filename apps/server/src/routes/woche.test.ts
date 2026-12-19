import { describe, expect, it } from "vitest";
import { genehmigt, krank, um, weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import { type Json, json } from "./monat-testhilfen.ts";

type Person = Pick<Awaited<ReturnType<typeof weberMitAbwesenheiten>>["sandra"], "anfrage">;

const woche = async (wer: Person, tag: string, nutzerId?: string) => {
  const antwort = await wer.anfrage(
    `/api/v1/arbeitszeit/woche?tag=${tag}${nutzerId ? `&nutzerId=${nutzerId}` : ""}`,
  );
  return { status: antwort.status, daten: await json(antwort) };
};

const tage = (daten: Json) =>
  daten.tage as { tag: string; sollMinuten: number | null; gutschriftMinuten: number }[];

/*
 * The week view (#139): Weber Haustechnik in Hamburg, Sandra on Mo–Fr 8:00 from October, who worked
 * 6 October 8:00 and a night shift from Saturday 31 October 20:00 to 1 November 2:00
 */
describe("GET /api/v1/arbeitszeit/woche", () => {
  it("shows the week from Monday with each day's Soll, Ist and the balance", async () => {
    const w = await weberMitAbwesenheiten();
    await genehmigt(w, w.sandra, { von: "2026-10-07", bis: "2026-10-07" });
    const { status, daten } = await woche(w.sandra, "2026-10-08");
    expect(status).toBe(200);
    expect(daten.montag).toBe("2026-10-05");
    expect(tage(daten).map((t) => t.sollMinuten)).toEqual([480, 480, 480, 480, 480, 0, 0]);
    // 8:00 worked on the 6th, 8:00 leave credited on the 7th
    expect(daten.summen).toEqual({ sollMinuten: 2400, istMinuten: 960, saldoMinuten: -1440 });
    const aufzeichnungen = daten.aufzeichnungen as { tag: string; abwesenheiten?: Json[] }[];
    expect(aufzeichnungen.map((t) => t.tag)).toEqual(tage(daten).map((t) => t.tag));
    expect(aufzeichnungen[2]?.abwesenheiten).toEqual([{ art: "urlaub" }]);
    // the row of the leave day carries its credit, so the rows add up to the week's Ist
    expect(tage(daten).map((t) => t.gutschriftMinuten)).toEqual([0, 0, 480, 0, 0, 0, 0]);
  });

  it("counts a holiday as Soll 0 and names it", async () => {
    const w = await weberMitAbwesenheiten();
    const { daten } = await woche(w.sandra, "2026-12-21");
    expect(tage(daten)[4]).toEqual({
      tag: "2026-12-25",
      sollMinuten: 0,
      feiertag: "1. Weihnachtstag",
      gutschriftMinuten: 0,
    });
    expect(daten.summen).toMatchObject({ sollMinuten: 4 * 480 });
  });

  it("reads a week over two months, a night shift on the day it began", async () => {
    const w = await weberMitAbwesenheiten();
    const { daten } = await woche(w.sandra, "2026-11-01");
    expect(daten.montag).toBe("2026-10-26");
    const aufzeichnungen = daten.aufzeichnungen as { tag: string; stempel: unknown[] }[];
    expect(aufzeichnungen.find((t) => t.tag === "2026-10-31")?.stempel).toHaveLength(2);
    expect(daten.summen).toMatchObject({ sollMinuten: 2400, istMinuten: 360 });
  });

  it("credits an open sickness up to today, not to Sunday of the running week", async () => {
    const w = await weberMitAbwesenheiten();
    w.server.stelleUhr(um("2026-11-17T08:00:00+01:00"));
    expect((await krank(w.sandra)).status).toBe(201);
    w.server.stelleUhr(um("2026-11-18T10:00:00+01:00"));
    const { daten } = await woche(w.sandra, "2026-11-18");
    // Tue 17 and Wed 18 November credited 8:00 each; Thursday and Friday are still to come
    expect(daten.summen).toEqual({ sollMinuten: 2400, istMinuten: 960, saldoMinuten: -1440 });
  });

  it("is nicht hinterlegt on days without a model, never 0", async () => {
    const w = await weberMitAbwesenheiten();
    // Max joined on Friday 20 November without a model: no Soll from then, 0 before (not employed)
    const { daten } = await woche(w.jonas, "2026-11-20", w.max.nutzerId);
    expect(daten.summen).toBeNull();
    expect(daten.nichtHinterlegt).toEqual(["2026-11-20", "2026-11-21", "2026-11-22"]);
    expect(tage(daten).map((t) => t.sollMinuten)).toEqual([0, 0, 0, 0, null, null, null]);
  });

  it("shows sickness to the planner only as „abwesend“ and refuses another's week to a fitter", async () => {
    const w = await weberMitAbwesenheiten();
    w.server.stelleUhr(um("2026-11-17T08:00:00+01:00"));
    expect((await krank(w.sandra)).status).toBe(201);
    const { daten } = await woche(w.anna, "2026-11-17", w.sandra.nutzerId);
    const aufzeichnungen = daten.aufzeichnungen as { tag: string; abwesenheiten?: Json[] }[];
    expect(aufzeichnungen.find((t) => t.tag === "2026-11-17")?.abwesenheiten).toEqual([
      { art: "abwesend" },
    ]);
    expect((await woche(w.max, "2026-11-17", w.sandra.nutzerId)).status).toBe(403);
    expect((await woche(w.sandra, "2026-11-32")).status).toBe(400);
  });
});
