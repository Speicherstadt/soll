import { describe, expect, it } from "vitest";
import { dateiText, exportPfad, PFAD, weberMitOktober, ZUORDNUNG } from "./datev-testhilfen.ts";
import { abschliessen, json, nachtrag, um } from "./monat-testhilfen.ts";

/* Findings of the independent review of S-308 (PR #35) */

type Welt = Awaited<ReturnType<typeof weberMitOktober>>;

const entfernen = async (w: Welt, nutzerId: string) => {
  const weg = await w.server.ausscheiden(w.jonas, nutzerId);
  expect(weg.status).toBe(204);
};

describe("personnel numbers", () => {
  it("refuses a number that payroll reads as one already given (7 and 07)", async () => {
    const w = await weberMitOktober();
    const antwort = await w.zuordnung({
      personalnummern: { [w.sandra.nutzerId]: "7", [w.anna.nutzerId]: "07" },
    });
    expect(antwort.status).toBe(409);
    expect(await json(antwort)).toEqual({ fehler: "doppelt" });
  });

  it("can be given to a person who left after the month was closed", async () => {
    const w = await weberMitOktober();
    await entfernen(w, w.sandra.nutzerId);
    expect((await w.zuordnung()).status).toBe(200);
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(antwort.status).toBe(200);
    expect(await dateiText(antwort)).toContain("1;01.10.2026;101;1000;1;12,00;");
  });
});

describe("a person who left before the month was closed", () => {
  it("keeps the export from being written instead of being left out silently", async () => {
    const w = await weberMitOktober();
    await w.zuordnen(w.anna.nutzerId);
    await w.zuordnung({
      personalnummern: { [w.sandra.nutzerId]: "101", [w.anna.nutzerId]: "102" },
    });
    // Anna worked in October, then left before her month was closed
    for (const [art, zeit] of [
      ["kommen", "2026-10-07T08:00:00+02:00"],
      ["gehen", "2026-10-07T12:00:00+02:00"],
    ] as const)
      expect((await nachtrag(w.anna, { art, zeitpunkt: um(zeit), grund: "Zettel" })).status).toBe(
        201,
      );
    await entfernen(w, w.anna.nutzerId);
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(antwort.status).toBe(409);
    expect((await json(antwort)).fehlend).toContainEqual(
      expect.objectContaining({ art: "monat_offen", nutzerId: w.anna.nutzerId }),
    );
    // the owner closes her month without her confirmation, giving a reason; then the file has her
    const geschlossen = await w.jonas.anfrage("/api/v1/arbeitszeit/monat/abschliessen", {
      body: { monat: "2026-10", nutzerId: w.anna.nutzerId, grund: "ausgeschieden" },
    });
    expect(geschlossen.status).toBe(201);
    const datei = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(datei.status).toBe(200);
    expect(await dateiText(datei)).toContain("1;01.10.2026;102;1000;1;4,00;");
  });
});

/* Findings of the second round of the independent review of S-308 (PR #35) */

describe("a person who left another business", () => {
  it("gets no number here and is not listed, though their month there is closed", async () => {
    const w = await weberMitOktober();
    await entfernen(w, w.sandra.nutzerId);
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const ansicht = await json(await mia.anfrage(PFAD));
    expect((ansicht.personen as { nutzerId: string }[]).map((p) => p.nutzerId)).not.toContain(
      w.sandra.nutzerId,
    );
    const fremd = await mia.anfrage(PFAD, {
      method: "PUT",
      body: { ...ZUORDNUNG, personalnummern: { [w.sandra.nutzerId]: "7" } },
    });
    expect(fremd.status).toBe(404);
  });
});

describe("a person who stamped in the month without a model and was removed before #180", () => {
  it("keeps the export from being written instead of being left out silently", async () => {
    const w = await weberMitOktober();
    await w.zuordnung();
    for (const [art, zeit] of [
      ["kommen", "2026-10-07T08:00:00+02:00"],
      ["gehen", "2026-10-07T12:00:00+02:00"],
    ] as const)
      expect((await nachtrag(w.anna, { art, zeitpunkt: um(zeit), grund: "Zettel" })).status).toBe(
        201,
      );
    // before Soll knew a last day the membership was simply gone
    w.server.sqlite.run("DELETE FROM mitgliedschaften WHERE nutzer_id = ?", [w.anna.nutzerId]);
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(antwort.status).toBe(409);
    expect((await json(antwort)).fehlend).toContainEqual(
      expect.objectContaining({ art: "monat_offen", nutzerId: w.anna.nutzerId }),
    );
    // closed without her, her month has no model to pay it by: "nicht hinterlegt", with the day
    const geschlossen = await w.jonas.anfrage("/api/v1/arbeitszeit/monat/abschliessen", {
      body: { monat: "2026-10", nutzerId: w.anna.nutzerId, grund: "ausgeschieden" },
    });
    expect(geschlossen.status).toBe(201);
    const danach = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect(danach.status).toBe(409);
    expect((await json(danach)).fehlend).toContainEqual(
      expect.objectContaining({ art: "modell", nutzerId: w.anna.nutzerId, tage: ["2026-10-07"] }),
    );
  });
});

/** Sandra's October is closed; Max worked a morning in it and never got a working-time model */
const mitMax = async () => {
  const w = await weberMitOktober();
  const max = await w.server.eingeladen(w.jonas, "mitarbeiter", "max");
  for (const [art, zeit] of [
    ["kommen", "2026-10-07T08:00:00+02:00"],
    ["gehen", "2026-10-07T12:00:00+02:00"],
  ] as const)
    await nachtrag(max, { art, zeitpunkt: um(zeit), grund: "Zettel" });
  await w.zuordnung();
  const datei = async () => {
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    if (!antwort.ok) return (await json(antwort)).fehlend;
    // the file names who worked but is not in it, so no wage is missed
    const ohneModell = decodeURIComponent(antwort.headers.get("x-soll-ohne-modell") ?? "");
    expect(ohneModell).toBe('["max"]');
    return "datei";
  };
  expect(await datei()).toBe("datei");
  return { ...w, max, datei };
};

describe("the DATEV file of a month with someone without a model", { timeout: 30_000 }, () => {
  it("still comes when a last day in the future is entered", async () => {
    const w = await mitMax();
    await w.server.ausscheiden(w.jonas, w.max.nutzerId, "2027-01-31");
    expect(await w.datei()).toBe("datei");
  });

  it("still comes after they left, with their month open", async () => {
    const w = await mitMax();
    await w.server.ausscheiden(w.jonas, w.max.nutzerId);
    expect(await w.datei()).toBe("datei");
  });

  it("still comes after they left and their month was closed", async () => {
    const w = await mitMax();
    await w.server.ausscheiden(w.jonas, w.max.nutzerId);
    expect((await abschliessen(w.jonas, w.max.nutzerId, { grund: "weg" })).status).toBe(201);
    // closed for good, so what is missing can no longer be entered
    await w.zuordnen(w.max.nutzerId);
    expect(await w.datei()).toBe("datei");
  });

  it("waits for the month of someone who left with a model", async () => {
    const w = await mitMax();
    await w.zuordnen(w.max.nutzerId);
    await w.server.ausscheiden(w.jonas, w.max.nutzerId);
    const antwort = await w.lohn.anfrage(exportPfad("2026-10", "lodas"));
    expect((await json(antwort)).fehlend).toContainEqual(
      expect.objectContaining({ art: "monat_offen", nutzerId: w.max.nutzerId }),
    );
  });
});
