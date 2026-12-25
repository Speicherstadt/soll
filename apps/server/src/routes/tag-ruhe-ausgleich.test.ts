import { mitRuheBefunden, tagesstand } from "@soll/arbeitszeit";
import { expect, it } from "vitest";
import { type Json, json, um, weber } from "./monat-testhilfen.ts";

const zwei = (n: number) => String(n).padStart(2, "0");
const GASTRONOMIE = {
  branche: "gastronomie_beherbergung",
  sonntagsausnahme: 4,
  ausgleichszeitraum: null,
  ausgleichBeginn: null,
};

/** The severities of R-05 anywhere in an answer */
const ruhe = (x: unknown): string[] =>
  Array.isArray(x)
    ? x.flatMap(ruhe)
    : x && typeof x === "object"
      ? (x as Json).regel === "R-05"
        ? [String((x as Json).schwere)]
        : Object.values(x).flatMap(ruhe)
      : [];

/** What the app shows of a day: counted on in the browser (apps/web/src/zeiten/quelle.ts) */
const inDerApp = (tag: Json, jetzt: number) => {
  const neu = tagesstand(tag.umfeld as never, jetzt, tag.tag as never, {
    branche: tag.branche as never,
  });
  if (!neu.ok) throw new Error(neu.grund);
  const letzter = Math.max(...(tag.umfeld as { zeitpunkt: number }[]).map((s) => s.zeitpunkt));
  return mitRuheBefunden(neu.wert, (tag.stand as { befunde: never[] }).befunde, letzter).befunde;
};

const sandraInDerGastronomie = async () => {
  const w = await weber();
  await w.jonas.anfrage("/api/v1/betrieb/pruefung", { method: "PUT", body: GASTRONOMIE });
  const schicht = (tag: string, von: string, bis: string) =>
    w.tag(w.sandra, [
      ["kommen", `${tag}T${von}:00+01:00`],
      ["gehen", `${tag}T${bis}:00+01:00`],
    ]);
  const lesen = async (datum: string) =>
    json(await w.sandra.anfrage(`/api/v1/arbeitszeit/tag?datum=${datum}`));
  return { w, schicht, lesen };
};

it("judges a rest shortened and never balanced on the day as in the month, in the app too", async () => {
  const { w, schicht, lesen } = await sandraInDerGastronomie();
  const jetzt = um("2027-02-01T09:00:00+01:00");
  w.server.stelleUhr(jetzt);
  await schicht("2026-11-29", "16:00", "22:00");
  await schicht("2026-11-30", "08:00", "13:00");
  for (let t = 1; t <= 30; t++) await schicht(`2026-12-${zwei(t)}`, "00:00", "13:00");
  const tag = await lesen("2026-11-30");
  expect(
    ruhe(await json(await w.sandra.anfrage("/api/v1/arbeitszeit/monat?monat=2026-11"))),
  ).toEqual(["verstoss"]);
  expect(ruhe(tag)).toEqual(["verstoss"]);
  expect(ruhe(inDerApp(tag, jetzt))).toEqual(["verstoss"]);
});

it("shows no Verstoß in the app for a rest the industry may shorten", async () => {
  const { schicht, lesen } = await sandraInDerGastronomie();
  await schicht("2026-11-10", "16:00", "22:00");
  await schicht("2026-11-11", "08:00", "13:00");
  const tag = await lesen("2026-11-11");
  expect(ruhe(inDerApp(tag, um("2026-11-20T09:00:00+01:00")))).toEqual(ruhe(tag));
  expect(ruhe(tag)).not.toContain("verstoss");
});
