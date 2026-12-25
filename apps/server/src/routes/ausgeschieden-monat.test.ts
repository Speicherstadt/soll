import { expect, it } from "vitest";
import { lohndaten } from "../modules/arbeitszeit/index.ts";
import { genehmigt, weberMitAbwesenheiten } from "./abwesenheit-testhilfen.ts";
import { abschliessen, type Json, json, um } from "./monat-testhilfen.ts";

const A = "/api/v1/arbeitszeit/monat";
type Welt = Awaited<ReturnType<typeof weberMitAbwesenheiten>>;

/**
 * Sandra worked in October and took the rest of her leave in November; her night shift is gone, as
 * its end falls on 1 November
 */
const mitResturlaub = async () => {
  const w = await weberMitAbwesenheiten();
  for (const id of [w.ids.nachtKommen, w.ids.nachtGehen])
    await w.sandra.anfrage(`/api/v1/arbeitszeit/stempelungen/${id}/entfernen`, {
      body: { grund: "falscher Tag" },
    });
  await genehmigt(w, w.sandra, { von: "2026-11-02", bis: "2026-11-30" });
  return w;
};

const uebersicht = async (w: Welt, monat: string) => {
  const liste = await json(await w.jonas.anfrage(`${A}/uebersicht?monat=${monat}`));
  return (liste.personen as Json[]).map((p) => p.nutzerId);
};

const offen = (w: Welt, monat: string) =>
  lohndaten(w.server.db, w.jonas.betriebId, monat, "2027-01-04").offen;

it("lists the open month of someone who left and spent it on leave (#213)", async () => {
  const w = await mitResturlaub();
  // left before Soll knew a last day: the membership was simply gone
  w.server.sqlite.run("DELETE FROM mitgliedschaften WHERE nutzer_id = ?", [w.sandra.nutzerId]);
  w.server.stelleUhr(um("2026-12-02T09:00:00+01:00"));
  const einzeln = await w.jonas.anfrage(`${A}?monat=2026-11&nutzerId=${w.sandra.nutzerId}`);
  expect(await json(einzeln)).toMatchObject({ vorbei: true, abschluss: null });
  expect(await uebersicht(w, "2026-11")).toContain(w.sandra.nutzerId);
  expect(offen(w, "2026-11")).toContain(w.sandra.nutzerId);
});

it("lists the months up to the last day, and none after it (#180)", async () => {
  const w = await mitResturlaub();
  expect((await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, "2026-11-30")).status).toBe(204);
  w.server.stelleUhr(um("2027-01-04T09:00:00+01:00"));
  expect(await uebersicht(w, "2026-11")).toContain(w.sandra.nutzerId);
  expect(offen(w, "2026-11")).toContain(w.sandra.nutzerId);
  expect(await uebersicht(w, "2026-12")).not.toContain(w.sandra.nutzerId);
  expect(offen(w, "2026-12")).not.toContain(w.sandra.nutzerId);
});

it("asks for no month after the last day, though leave was planned past it (#180)", async () => {
  const w = await mitResturlaub();
  await genehmigt(w, w.sandra, { von: "2026-12-01", bis: "2026-12-04" });
  await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, "2026-11-30");
  expect(offen(w, "2026-11")).toContain(w.sandra.nutzerId);
  expect(offen(w, "2026-12")).not.toContain(w.sandra.nutzerId);
  expect(await uebersicht(w, "2026-12")).not.toContain(w.sandra.nutzerId);
});

it("counts no Soll after the last day (docs/regeln.md, R-33)", async () => {
  const w = await mitResturlaub();
  const soll = async () => {
    const monat = await json(
      await w.jonas.anfrage(`${A}?monat=2026-11&nutzerId=${w.sandra.nutzerId}`),
    );
    return ((monat.inhalt as Json).summen as Json).sollMinuten;
  };
  // 21 working days of 8 hours, no holiday in Hamburg
  expect(await soll()).toBe(21 * 480);
  await w.server.ausscheiden(w.jonas, w.sandra.nutzerId, "2026-11-13");
  expect(await soll()).toBe(10 * 480);
});

it("closes the month of someone on leave all month who no longer stamps", async () => {
  const w = await weberMitAbwesenheiten();
  await w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${w.max.nutzerId}/modell`, {
    method: "PUT",
    body: { modellId: w.modell.modellId, gueltigAb: "2026-10-01" },
  });
  await genehmigt(w, w.max, { von: "2026-11-02", bis: "2026-11-30" });
  await w.server.rolleAendern(w.jonas, w.max.nutzerId, "extern");
  w.server.stelleUhr(um("2026-12-02T09:00:00+01:00"));
  const liste = await json(
    await w.jonas.anfrage("/api/v1/arbeitszeit/monat/uebersicht?monat=2026-11"),
  );
  expect((liste.personen as Json[]).map((p) => p.nutzerId)).toContain(w.max.nutzerId);
  const zu = await abschliessen(w.jonas, w.max.nutzerId, { monat: "2026-11", grund: "Rolle" });
  expect(zu.status).toBe(201);
});

it("keeps whoever has records among the people whose times one can see, marked (#180)", async () => {
  const w = await mitResturlaub();
  const personen = async () => {
    const liste = await json(await w.jonas.anfrage("/api/v1/arbeitszeit/personen"));
    return new Map((liste.personen as Json[]).map((p) => [p.nutzerId, p.frueher]));
  };
  expect((await personen()).get(w.sandra.nutzerId)).toBe(false);
  await w.server.ausscheiden(w.jonas, w.sandra.nutzerId);
  await w.server.ausscheiden(w.jonas, w.max.nutzerId);
  const danach = await personen();
  expect(danach.get(w.sandra.nutzerId)).toBe(true);
  // nothing recorded, nothing to see
  expect(danach.has(w.max.nutzerId)).toBe(false);
  // removed before Soll knew a last day
  w.server.sqlite.run("DELETE FROM mitgliedschaften WHERE nutzer_id = ?", [w.sandra.nutzerId]);
  expect((await personen()).get(w.sandra.nutzerId)).toBe(true);
});
