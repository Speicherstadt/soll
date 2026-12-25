import { expect, it } from "vitest";
import { krank } from "./abwesenheit-testhilfen.ts";
import { elbblick, schichtVon } from "./dienstplan-testhilfen.ts";
import { type Json, json, um, weber } from "./monat-testhilfen.ts";

const zwei = (n: number) => String(n).padStart(2, "0");
const modellFuer = async (w: Awaited<ReturnType<typeof weber>>, body: Json) =>
  (
    await json(
      await w.jonas.anfrage("/api/v1/arbeitszeit/modelle", {
        body: { name: "M", lohnArt: "monat", lohnCent: null, minijob: false, ...body },
      }),
    )
  ).modellId as string;
const zuordnen = async (
  w: Awaited<ReturnType<typeof weber>>,
  nutzerId: string,
  modellId: string,
  gueltigAb: string,
) =>
  expect(
    (
      await w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${nutzerId}/modell`, {
        method: "PUT",
        body: { modellId, gueltigAb },
      })
    ).status,
  ).toBeLessThan(300);
const monat = async (wer: Pick<Awaited<ReturnType<typeof weber>>["anna"], "anfrage">, m: string) =>
  json(await wer.anfrage(`/api/v1/arbeitszeit/monat?monat=${m}`));
const befunde = (m: Json): Json[] => {
  const treffer: Json[] = [];
  const suche = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(suche);
    else if (x && typeof x === "object") {
      if ("regel" in x) treffer.push(x as Json);
      else Object.values(x).forEach(suche);
    }
  };
  suche(m);
  return treffer;
};

it("R-03 im Monat: Krankheit früherer Monate des Zeitraums ist neutral", async () => {
  const w = await weber();
  const m = await modellFuer(w, {
    sollMinuten: [540, 540, 540, 540, 540, 540, 0],
    gueltigAb: "2026-06-01",
  });
  await zuordnen(w, w.anna.nutzerId, m, "2026-06-01");
  w.server.stelleUhr(um("2026-06-17T07:00:00+02:00"));
  await krank(w.anna, { art: "krank", bis: "2026-10-31" });
  w.server.stelleUhr(um("2027-01-04T09:00:00+01:00"));
  for (let t = Date.UTC(2026, 10, 2); t <= Date.UTC(2026, 11, 31); t += 864e5) {
    const d = new Date(t);
    if (d.getUTCDay() === 0 || (d.getUTCMonth() === 11 && [25, 26].includes(d.getUTCDate())))
      continue;
    const tag = `2026-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;
    await w.tag(w.anna, [
      ["kommen", `${tag}T08:00:00+01:00`],
      ["pause_beginn", `${tag}T12:00:00+01:00`],
      ["pause_ende", `${tag}T12:45:00+01:00`],
      ["gehen", `${tag}T17:45:00+01:00`],
    ]);
  }
  const b = befunde(await monat(w.anna, "2026-12"));
  expect(b.map((x) => x.regel)).toContain("R-03");
}, 90_000);

it("R-05 im Monat und am Tag: Gastronomie, 10 h Ruhe mit Ausgleich ist kein Verstoß (§ 5 Abs. 2 ArbZG)", async () => {
  const w = await weber();
  const g = await w.jonas.anfrage("/api/v1/betrieb/pruefung", {
    method: "PUT",
    body: {
      branche: "gastronomie_beherbergung",
      sonntagsausnahme: 4,
      ausgleichszeitraum: null,
      ausgleichBeginn: null,
    },
  });
  expect(g.status).toBe(200);
  await w.tag(w.sandra, [
    ["kommen", "2026-11-10T16:00:00+01:00"],
    ["gehen", "2026-11-10T22:00:00+01:00"],
    ["kommen", "2026-11-11T08:00:00+01:00"],
    ["gehen", "2026-11-11T13:00:00+01:00"],
    ["kommen", "2026-11-12T09:00:00+01:00"],
    ["gehen", "2026-11-12T13:00:00+01:00"],
  ]);
  const m = befunde(await monat(w.sandra, "2026-11")).filter((x) => x.regel === "R-05");
  const t = befunde(
    await json(await w.sandra.anfrage("/api/v1/arbeitszeit/tag?datum=2026-11-11")),
  ).filter((x) => x.regel === "R-05");
  expect([...m, ...t].filter((x) => x.schwere === "verstoss")).toEqual([]);
});

it("Soll: eine spätere Zuordnung gilt auch, wenn das frühere Modell erst danach gültig wird", async () => {
  const w = await weber();
  const a = await modellFuer(w, {
    sollMinuten: [480, 480, 480, 480, 480, 0, 0],
    gueltigAb: "2026-11-01",
  });
  const b = await modellFuer(w, {
    sollMinuten: [240, 240, 240, 240, 240, 0, 0],
    gueltigAb: "2026-01-01",
  });
  await zuordnen(w, w.anna.nutzerId, a, "2026-10-01");
  await zuordnen(w, w.anna.nutzerId, b, "2026-10-15");
  const m = await monat(w.anna, "2026-11");
  const t = JSON.stringify(m).match(/"summen":\{[^}]*\}/)?.[0];
  expect(t).toContain(`"sollMinuten":${21 * 240}`);
});

it("Dienstplan: ein Modellwechsel im Monat prüft die Zeit davor nicht am neuen Lohn (R-14)", async () => {
  const { mia, lea, tom, standortId } = await elbblick();
  const neu = async (name: string, soll: number, cent: number) =>
    (
      await json(
        await mia.anfrage("/api/v1/arbeitszeit/modelle", {
          body: {
            name,
            sollMinuten: [soll, soll, soll, soll, soll, 0, 0],
            lohnArt: "monat",
            lohnCent: cent,
            minijob: false,
            gueltigAb: "2026-01-01",
          },
        }),
      )
    ).modellId;
  const voll = await neu("Voll", 480, 300000),
    halb = await neu("Klein", 120, 75000);
  for (const [modellId, gueltigAb] of [
    [voll, "2026-01-01"],
    [halb, "2026-11-23"],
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
    const a = await lea.anfrage("/api/v1/dienstplan/schichten", {
      body: {
        ...schichtVon(standortId, tom.nutzerId, tag),
        beginnMinute: 480,
        endeMinute: t < 23 ? 990 : 600,
        pauseMinuten: t < 23 ? 30 : 0,
      },
    });
    expect(a.status).toBe(201);
  }
  const b = (
    await json(
      await lea.anfrage(`/api/v1/dienstplan/woche?standortId=${standortId}&tag=2026-11-10`),
    )
  ).befunde as Json[];
  expect(b.filter((x) => x.regel === "R-14")).toEqual([]);
});

it("Dienstplan: genehmigter Urlaub im Zeitraum ist neutral (R-03)", async () => {
  const { mia, lea, tom, standortId } = await elbblick();
  const a = await tom.anfrage("/api/v1/arbeitszeit/abwesenheiten/antrag", {
    body: { art: "urlaub", von: "2026-07-01", bis: "2026-11-01" },
  });
  const id = (await json(a)).abwesenheitId;
  expect(a.status).toBe(201);
  expect(
    (await mia.anfrage(`/api/v1/arbeitszeit/abwesenheiten/${id}/freigeben`, { body: {} })).status,
  ).toBe(200);
  for (let t = Date.UTC(2026, 10, 2); t <= Date.UTC(2026, 11, 31); t += 864e5) {
    const tag = new Date(t).toISOString().slice(0, 10);
    if (new Date(t).getUTCDay() === 0 || tag === "2026-12-25" || tag === "2026-12-26") continue;
    expect(
      (
        await lea.anfrage("/api/v1/dienstplan/schichten", {
          body: {
            ...schichtVon(standortId, tom.nutzerId, tag),
            beginnMinute: 480,
            endeMinute: 1065,
            pauseMinuten: 45,
          },
        })
      ).status,
    ).toBe(201);
  }
  const b = (
    await json(
      await lea.anfrage(`/api/v1/dienstplan/woche?standortId=${standortId}&tag=2026-12-08`),
    )
  ).befunde as Json[];
  expect([...new Set(b.map((x) => x.regel))]).toContain("R-03");
}, 90_000);

it("Tagesansicht: § 5 Abs. 2 ArbZG der Gastronomie", async () => {
  const w = await weber();
  await w.jonas.anfrage("/api/v1/betrieb/pruefung", {
    method: "PUT",
    body: {
      branche: "gastronomie_beherbergung",
      sonntagsausnahme: 4,
      ausgleichszeitraum: null,
      ausgleichBeginn: null,
    },
  });
  await w.tag(w.sandra, [
    ["kommen", "2026-11-10T16:00:00+01:00"],
    ["gehen", "2026-11-10T22:00:00+01:00"],
    ["kommen", "2026-11-11T08:00:00+01:00"],
    ["gehen", "2026-11-11T13:00:00+01:00"],
    ["kommen", "2026-11-12T09:00:00+01:00"],
    ["gehen", "2026-11-12T13:00:00+01:00"],
  ]);
  const a = await w.sandra.anfrage("/api/v1/arbeitszeit/tag?datum=2026-11-11");
  expect(a.status).toBe(200);
  expect(
    befunde(await json(a)).filter((x) => x.regel === "R-05" && x.schwere === "verstoss"),
  ).toEqual([]);
});

it("R-05 im Monat: ohne Ausgleich in vier Wochen ist eine am Monatsende verkürzte Ruhezeit ein Verstoß", async () => {
  const w = await weber();
  await w.jonas.anfrage("/api/v1/betrieb/pruefung", {
    method: "PUT",
    body: {
      branche: "gastronomie_beherbergung",
      sonntagsausnahme: 4,
      ausgleichszeitraum: null,
      ausgleichBeginn: null,
    },
  });
  w.server.stelleUhr(um("2027-02-01T09:00:00+01:00"));
  const schicht = (tag: string, von: string, bis: string) =>
    w.tag(w.sandra, [
      ["kommen", `${tag}T${von}:00+01:00`],
      ["gehen", `${tag}T${bis}:00+01:00`],
    ]);
  await schicht("2026-11-29", "16:00", "22:00");
  await schicht("2026-11-30", "08:00", "13:00");
  // 11 h of rest each day, never the 12 h that balance the 10 h before 30 November
  for (let t = 1; t <= 30; t++) await schicht(`2026-12-${zwei(t)}`, "00:00", "13:00");
  const ruhe = befunde(await monat(w.sandra, "2026-11")).filter((x) => x.regel === "R-05");
  expect(ruhe.map((x) => x.schwere)).toEqual(["verstoss"]);
});

it("Urlaub: der Vertragsurlaub des Modells gilt, ohne ihn oder darunter der gesetzliche (§ 3 BUrlG)", async () => {
  const w = await weber();
  w.server.stelleUhr(um("2027-03-01T09:00:00+01:00"));
  const rest = async (urlaubHalbtage: number | null, gueltigAb: string) => {
    const sollMinuten = [480, 480, 480, 480, 480, 0, 0];
    const modellId = await modellFuer(w, { sollMinuten, gueltigAb: "2026-01-01", urlaubHalbtage });
    await zuordnen(w, w.anna.nutzerId, modellId, gueltigAb);
    const { urlaub } = (await json(await w.anna.anfrage("/api/v1/arbeitszeit/konten"))) as {
      urlaub: { toepfe: { jahr: number; anspruchHalbtage: number }[] };
    };
    return urlaub.toepfe.find((topf) => topf.jahr === 2027)?.anspruchHalbtage;
  };
  expect(await rest(56, "2026-01-01")).toBe(56);
  expect(await rest(30, "2026-01-01")).toBe(40);
  expect(await rest(null, "2026-01-01")).toBe(40);
});
