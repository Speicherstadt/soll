import { describe, expect, it } from "vitest";
import {
  datei,
  IMP,
  koerper,
  uebernehmen,
  vorschauVon,
  weberZumUmzug,
  zuordnungFuer,
} from "./importe-testhilfen.ts";
import { json } from "./projektzeit-testhilfen.ts";

const TOGGL_CSV = [
  "User,Client,Project,Task,Start date,Start time,End date,End time",
  "Frieda,Elbhof,Bad,Montage,2026-09-01,08:00:00,2026-09-01,10:00:00",
  "",
].join("\n");

const nutzerIds = (vorschau: Record<string, unknown>) =>
  (vorschau.mitglieder as { nutzerId: string }[]).map((m) => m.nutzerId);

describe("external staff in the mapping of an import", () => {
  it("are offered for project time, which they book in Soll, and get it", async () => {
    const { server, weber } = await weberZumUmzug();
    const extern = await server.eingeladen(weber, "extern", "frieda");
    const quelle = { quelle: "toggl", datei: datei(TOGGL_CSV, "t.csv"), spalten: {} };
    const vorschau = await json(await weber.anfrage(`${IMP}/vorschau`, { body: quelle }));
    expect(nutzerIds(vorschau)).toContain(extern.nutzerId);
    const zuordnung = {
      personen: { Frieda: extern.nutzerId },
      arten: {},
      kunden: {},
      projekte: {},
      taetigkeiten: {},
    };
    const ergebnis = await uebernehmen(weber, { ...quelle, zuordnung, abgeschlossenBis: null });
    expect(ergebnis.zahlen).toMatchObject({ buchungen: { neu: 1, abgelehnt: 0 } });
    expect(server.sqlite.query("SELECT nutzer_id AS n FROM projektzeiten").all()).toEqual([
      { n: extern.nutzerId },
    ]);
  });

  it("are not offered for a file of working times, and never get any", async () => {
    const { server, weber, max } = await weberZumUmzug();
    const extern = await server.eingeladen(weber, "extern", "frieda");
    expect(nutzerIds(await json(await vorschauVon(weber)))).not.toContain(extern.nutzerId);
    const probe = await json(
      await weber.anfrage(`${IMP}/probelauf`, {
        body: koerper(zuordnungFuer(extern.nutzerId, max.nutzerId)),
      }),
    );
    expect(probe.zahlen).toMatchObject({
      zeiten: { abgelehnt: 2 },
      abwesenheiten: { neu: 0, abgelehnt: 1 },
    });
  });
});
