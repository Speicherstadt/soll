import { describe, expect, it } from "vitest";
import { type Browser, elbblick, json } from "./dienstplan-testhilfen.ts";

/** The holidays of the week around a day at a site, as `tag name` */
const feiertage = async (wer: Browser, standortId: string, tag: string) => {
  const woche = await json(
    await wer.anfrage(`/api/v1/dienstplan/woche?standortId=${standortId}&tag=${tag}`),
  );
  return (woche.feiertage as { tag: string; name: string }[]).map((f) => `${f.tag} ${f.name}`);
};

describe("the holidays in GET /api/v1/dienstplan/woche (#215)", () => {
  it("names them for whoever plans and for employees without a published shift", async () => {
    const { lea, tom, standortId } = await elbblick();
    // 24 December is no holiday
    const weihnachten = ["2026-12-25 1. Weihnachtstag", "2026-12-26 2. Weihnachtstag"];
    expect(await feiertage(lea, standortId, "2026-12-22")).toEqual(weihnachten);
    expect(await feiertage(tom, standortId, "2026-12-22")).toEqual(weihnachten);
  });

  it("reads both years of a week over New Year, 31 December being none", async () => {
    const { lea, standortId } = await elbblick();
    expect(await feiertage(lea, standortId, "2026-12-31")).toEqual(["2027-01-01 Neujahr"]);
  });

  it("follows the Land and the regions of the site of the plan", async () => {
    const { mia, lea, standortId } = await elbblick();
    const anlegen = async (body: Record<string, unknown>) =>
      (await json(await mia.anfrage("/api/v1/standorte", { body }))).standortId as string;
    const muenchen = await anlegen({ name: "Isar", land: "BY" });
    const augsburg = await anlegen({ name: "Lech", land: "BY", regionen: ["augsburg"] });
    const potsdam = await anlegen({ name: "Havel", land: "BB" });

    expect(await feiertage(lea, standortId, "2027-01-06")).toEqual([]);
    expect(await feiertage(lea, muenchen, "2027-01-06")).toEqual([
      "2027-01-06 Heilige Drei Könige",
    ]);
    // a holiday on a Sunday, only in Augsburg
    expect(await feiertage(lea, muenchen, "2027-08-08")).toEqual([]);
    expect(await feiertage(lea, augsburg, "2027-08-08")).toEqual([
      "2027-08-08 Augsburger Friedensfest",
    ]);
    // Easter Sunday is one in Brandenburg alone
    expect(await feiertage(lea, muenchen, "2027-03-28")).toEqual(["2027-03-26 Karfreitag"]);
    expect(await feiertage(lea, potsdam, "2027-03-28")).toEqual([
      "2027-03-26 Karfreitag",
      "2027-03-28 Ostersonntag",
    ]);
  });
});
