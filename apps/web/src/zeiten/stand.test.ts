import { type Branche, type Stempelart, type Tag, tagesstand } from "@soll/arbeitszeit";
import { expect, it } from "vitest";
import { mitWartenden } from "../offline/heute.ts";
import { standVon } from "./stand.ts";
import type { Stempel, TagAnsicht } from "./typen.ts";

const um = (zeit: string) => Date.parse(`2026-11-${zeit}+01:00`);
const s = (art: Stempelart, zeit: string, wartend = false) =>
  ({
    stempelId: zeit,
    art,
    zeitpunkt: um(zeit),
    ...(wartend ? { wartend: true } : {}),
  }) as unknown as Stempel;

const ruhe = (befunde: readonly { regel: string; art: string; tage: readonly unknown[] }[]) =>
  befunde.filter((b) => b.regel === "R-05").map((b) => [b.art, b.tage.join()]);

/** What the app shows of a day loaded at `geladen`, and what the server says once all arrived */
const app = (
  bekannt: Stempel[],
  wartende: Stempel[],
  geladen: number,
  jetzt: number,
  tag: Tag,
  branche?: Branche,
) => {
  const optionen = branche ? { branche } : {};
  const server = tagesstand(bekannt, geladen, tag, optionen);
  if (!server.ok) throw new Error(server.grund);
  const geholt = {
    tag,
    jetzt: geladen,
    umfeld: bekannt,
    stempelungen: [],
    stand: server.wert,
    ...optionen,
  } as unknown as TagAnsicht;
  const ansicht = mitWartenden(geholt, wartende, jetzt);
  const nachher = tagesstand(ansicht.umfeld, jetzt, ansicht.tag, optionen);
  if (!nachher.ok) throw new Error(nachher.grund);
  return {
    tag: ansicht.tag,
    app: ruhe(standVon(ansicht, jetzt).befunde),
    soll: ruhe(nachher.wert.befunde),
  };
};

it("judges the rest before a Kommen that waits on the next day", () => {
  const e = app(
    [s("kommen", "10T14:00:00"), s("gehen", "10T22:30:20")],
    [s("kommen", "11T08:00:30", true)],
    um("10T23:00:00"),
    um("11T09:00:00"),
    "2026-11-10",
  );
  expect(e.tag).toBe("2026-11-11");
  expect(e.soll).toHaveLength(1);
  expect(e.app).toEqual(e.soll);
});

it("leaves an earlier finding with its day when Gehen and Kommen wait over midnight", () => {
  const e = app(
    [s("kommen", "09T14:00:00"), s("gehen", "09T23:00:00"), s("kommen", "10T09:00:00")],
    [s("gehen", "10T22:30:00", true), s("kommen", "11T08:00:00", true)],
    um("10T10:00:00"),
    um("11T09:00:00"),
    "2026-11-10",
  );
  expect(e.app).toEqual(e.soll);
});

it("shows a finding of the server once", () => {
  const e = app(
    [s("kommen", "09T14:00:00"), s("gehen", "09T23:00:00"), s("kommen", "10T09:00:00")],
    [s("gehen", "10T12:00:00", true)],
    um("10T10:00:00"),
    um("10T13:00:00"),
    "2026-11-10",
  );
  expect(e.app).toEqual(e.soll);
  expect(e.app).toHaveLength(1);
});

it("judges a rest that follows by the industry of the business", () => {
  const e = app(
    [s("kommen", "10T14:00:00"), s("gehen", "10T22:00:00")],
    [s("kommen", "11T08:00:00", true)],
    um("10T23:00:00"),
    um("11T09:00:00"),
    "2026-11-10",
    "gastronomie_beherbergung",
  );
  expect(e.app).toEqual(e.soll);
  expect(e.app[0]?.[0]).toBe("ruhezeit_verkuerzt");
});

it("judges a rest whose Gehen waits though the Kommen after it arrived", () => {
  const e = app(
    [s("kommen", "10T14:00:00"), s("kommen", "11T08:00:00")],
    [s("gehen", "10T22:30:00", true)],
    um("11T08:30:00"),
    um("11T09:00:00"),
    "2026-11-11",
  );
  expect(e.soll).toHaveLength(1);
  expect(e.app).toEqual(e.soll);
});

it("keeps the server's finding on a rest that is never balanced", () => {
  const bekannt = [
    s("kommen", "10T14:00:00"),
    s("gehen", "10T22:00:00"),
    s("kommen", "11T08:00:00"),
  ];
  const jetzt = um("11T09:00:00");
  const optionen = { branche: "gastronomie_beherbergung" } as const;
  const server = tagesstand(bekannt, jetzt, "2026-11-11", optionen);
  if (!server.ok) throw new Error(server.grund);
  const befunde = server.wert.befunde.map((b) =>
    b.art === "ruhezeit_verkuerzt" ? { ...b, art: "ruhezeit_ausgleich_fehlt" } : b,
  );
  const tag = { tag: "2026-11-11", jetzt, umfeld: bekannt, stempelungen: [], ...optionen };
  const ansicht = { ...tag, stand: { ...server.wert, befunde } } as unknown as TagAnsicht;
  expect(ruhe(standVon(ansicht, jetzt).befunde).map(([art]) => art)).toEqual([
    "ruhezeit_ausgleich_fehlt",
  ]);
});
