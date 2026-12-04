import { describe, expect, it } from "vitest";
import { type MocoAbzug, mocoAbzugText, mocoLesen } from "./index.ts";

/*
 * The reader of a fetch from MOCO's API v1. The records follow the examples of MOCO's API docs
 * (OpenAPI document docs.mocoapp.com/api/docs/v1.yaml, GET /users, /users/presences, /schedules): users with
 * `firstname` and `lastname`, presences with `date`, `from` and `to` as "HH:MM", schedules with
 * `am`, `pm` and an `assignment` of type "Absence" whose `code` is 1 to 5.
 */

const nutzer = (id: number, firstname: string, lastname: string) => ({
  id,
  firstname,
  lastname,
  email: "geheim@example.com",
  iban: "DE00 0000",
});
const anwesenheit = (id: number, date: string, from: string, to: string | null, user = 933) => ({
  id,
  date,
  from,
  to,
  is_home_office: false,
  user: { id: user, firstname: "Sandra", lastname: "Kühn" },
});
const absenz = (id: number, date: string, code: number, name: string, am = true, pm = true) => ({
  id,
  date,
  comment: "Rückenschmerzen",
  am,
  pm,
  symbol: null,
  assignment: { id: 780 + code, name, code: String(code), customer_name: null, type: "Absence" },
  user: { id: 933 },
});

const abzug = (aenderung: Partial<MocoAbzug> = {}): MocoAbzug => ({
  von: "2026-09-01",
  bis: "2026-09-30",
  user: [nutzer(933, "Sandra", "Kühn"), nutzer(934, "Max", "Brandt")],
  presence: [
    anwesenheit(1, "2026-09-01", "07:30", "12:00"),
    anwesenheit(2, "2026-09-01", "12:30", "16:00"),
    anwesenheit(3, "2026-09-02", "08:00", "12:00"),
    anwesenheit(4, "2026-09-02", "12:00", "16:15"),
    anwesenheit(5, "2026-09-03", "08:00", null),
  ],
  schedule: [
    absenz(11, "2026-09-07", 4, "Urlaub"),
    absenz(12, "2026-09-08", 4, "Urlaub", false, true),
    absenz(13, "2026-09-09", 3, "Krankheit"),
    absenz(14, "2026-10-03", 2, "Feiertag"),
  ],
  ...aenderung,
});

const lesen = (a: MocoAbzug) => mocoLesen(new TextEncoder().encode(mocoAbzugText(a)));

describe("mocoAbzugText", () => {
  it("keeps only what Soll reads: no e-mail, IBAN or comment", () => {
    const text = mocoAbzugText(abzug());
    for (const verboten of ["@", "IBAN", "iban", "Rückenschmerzen", "home_office"])
      expect(text).not.toContain(verboten);
    expect(text.split("\n")[1]).toBe(
      '{"kind":"user","id":933,"firstname":"Sandra","lastname":"Kühn"}',
    );
  });

  it("gives the same file for the same data in another order", () => {
    const a = abzug();
    expect(mocoAbzugText({ ...a, presence: [...a.presence].reverse() })).toBe(mocoAbzugText(a));
  });
});

describe("mocoLesen", () => {
  it("makes presences times, the gaps breaks, touching ones one time", () => {
    const { daten } = lesen(abzug());
    expect(
      daten.zeiten.map(({ tag, beginn, ende, person }) => ({ tag, beginn, ende, person })),
    ).toEqual([
      { tag: "2026-09-01", beginn: 450, ende: 720, person: "Sandra Kühn" },
      { tag: "2026-09-01", beginn: 750, ende: 960, person: "Sandra Kühn" },
      { tag: "2026-09-02", beginn: 480, ende: 975, person: "Sandra Kühn" },
    ]);
  });

  it("names a running presence with its line", () => {
    expect(lesen(abzug()).fehler).toEqual([{ zeile: 8, grund: "laeuft_noch", feld: "to" }]);
  });

  it("takes absences per day, an afternoon as a half day, and leaves public holidays to Soll", () => {
    const { daten } = lesen(abzug());
    expect(daten.abwesenheiten).toEqual([
      {
        externalId: "11",
        zeile: 9,
        person: "Sandra Kühn",
        art: "Urlaub",
        von: "2026-09-07",
        bis: "2026-09-07",
      },
      {
        externalId: "12",
        zeile: 10,
        person: "Sandra Kühn",
        art: "Urlaub",
        von: "2026-09-08",
        bis: "2026-09-08",
        ersterHalb: true,
      },
      {
        externalId: "13",
        zeile: 11,
        person: "Sandra Kühn",
        art: "Krankheit",
        von: "2026-09-09",
        bis: "2026-09-09",
      },
    ]);
  });

  it("refuses an end before the begin and a time that does not exist", () => {
    const { fehler } = lesen(
      abzug({
        presence: [
          anwesenheit(1, "2026-09-01", "12:00", "08:00"),
          anwesenheit(2, "2026-03-29", "02:15", "05:00"),
          anwesenheit(3, "2026-09-01", "25:00", "26:00"),
        ],
        schedule: [],
      }),
    );
    expect(fehler.map((f) => [f.grund, f.feld])).toEqual([
      ["zeit_ungueltig", "to"],
      ["zeit_ungueltig", "from"],
      ["zeit_ungueltig", "from"],
    ]);
  });

  it("refuses another file at its first line", () => {
    expect(
      mocoLesen(new TextEncoder().encode('{"format":"soll-personio-api","version":1}\n')).fehler,
    ).toEqual([{ zeile: 1, grund: "kein_kopf" }]);
  });

  it("never throws on any line", () => {
    const zeilen = [
      "{",
      "[]",
      '{"kind":"presence","id":{}}',
      '{"kind":"schedule","id":1,"date":"x"}',
      "null",
    ];
    const text = `${mocoAbzugText(abzug({ user: [], presence: [], schedule: [] }))}${zeilen.join("\n")}`;
    expect(mocoLesen(new TextEncoder().encode(text)).fehler.length).toBe(zeilen.length);
  });
});
