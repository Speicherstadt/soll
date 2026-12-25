import { describe, expect, it } from "vitest";
import { json, mitProjektzeit } from "./projektzeit-testhilfen.ts";
import { buchen, stand, starten, stempeln, um, werkstatt } from "./stoppuhr-testhilfen.ts";

const fahrt = { projektId: null, taetigkeitId: "fahrt" };

/** Sandra stamps 7:00 to 12:00 and books 7:00 to 10:15 */
const mitLuecke = async () => {
  const w = await werkstatt();
  await stempeln(w.sandra, "kommen");
  w.server.stelleUhr(um("12:00"));
  await stempeln(w.sandra, "gehen");
  await buchen(w.sandra, { ...fahrt, beginn: um("07:00"), ende: um("10:15") });
  return w;
};

describe("stamped time without a booking (#197)", () => {
  it("names the gap with begin, end and minutes, and it is gone once booked", async () => {
    const { sandra } = await mitLuecke();
    expect((await stand(sandra, "tag=2026-11-20")).luecken).toEqual([
      { beginn: um("10:15"), ende: um("12:00"), minuten: 105 },
    ]);
    await buchen(sandra, { ...fahrt, beginn: um("10:15"), ende: um("12:00") });
    expect((await stand(sandra, "tag=2026-11-20")).luecken).toEqual([]);
  });

  it("shows no one the gaps of another person, the owner included", async () => {
    const { server, weber, sandra } = await mitLuecke();
    const fuerWeber = await stand(weber, `tag=2026-11-20&nutzerId=${sandra.nutzerId}`);
    expect(fuerWeber).toMatchObject({ nutzerId: sandra.nutzerId, gestempeltMinuten: 300 });
    expect(fuerWeber.luecken).toBeNull();
    expect((await stand(weber, "tag=2026-11-20")).luecken).toEqual([]);
    const mia = await mitProjektzeit(server, "Café Elbblick", "elbblick");
    expect((await stand(mia, "tag=2026-11-20")).luecken).toEqual([]);
  });

  it("has none without recorded working time", async () => {
    const { server } = await werkstatt();
    const solo = await server.inhaberMitBetrieb("Solo", "solo");
    await solo.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { projektzeit: true, arbeitszeit: false },
    });
    expect((await stand(solo)).luecken).toBeNull();
  });

  it("counts a booking filed under another day before its shift was corrected", async () => {
    const { server, sandra } = await werkstatt();
    server.stelleUhr(um("00:30", "2026-11-21"));
    // no shift yet: the booking belongs to the 21st
    await starten(sandra, fahrt);
    server.stelleUhr(um("02:00", "2026-11-21"));
    await sandra.anfrage("/api/v1/projektzeit/stoppuhr/stopp", { body: {} });
    for (const [art, zeitpunkt] of [
      ["kommen", um("23:00")],
      ["gehen", um("02:00", "2026-11-21")],
    ] as const) {
      const antwort = await sandra.anfrage("/api/v1/arbeitszeit/stempelungen/nachtrag", {
        body: { art, zeitpunkt, grund: "Handy war leer" },
      });
      expect(antwort.status).toBeLessThan(300);
    }
    expect((await stand(sandra, "tag=2026-11-20")).luecken).toEqual([
      { beginn: um("23:00"), ende: um("00:30", "2026-11-21"), minuten: 90 },
    ]);
  });

  it("takes only the person's own bookings out of their gaps", async () => {
    const { weber, sandra } = await mitLuecke();
    await buchen(weber, { ...fahrt, beginn: um("10:15"), ende: um("11:30") });
    expect((await stand(sandra, "tag=2026-11-20")).luecken).toEqual([
      { beginn: um("10:15"), ende: um("12:00"), minuten: 105 },
    ]);
  });

  it("offers no gap for the break the working-time model deducts", async () => {
    const { server, weber, sandra } = await werkstatt();
    await stempeln(sandra, "kommen");
    server.stelleUhr(um("15:00"));
    await stempeln(sandra, "gehen");
    await buchen(sandra, { ...fahrt, beginn: um("07:00"), ende: um("12:00") });
    await buchen(sandra, { ...fahrt, beginn: um("12:30"), ende: um("15:00") });
    expect((await stand(sandra, "tag=2026-11-20")).luecken).toEqual([
      { beginn: um("12:00"), ende: um("12:30"), minuten: 30 },
    ]);
    const modell = await json(
      await weber.anfrage("/api/v1/arbeitszeit/modelle", {
        body: {
          name: "Vollzeit mit Pausenabzug",
          sollMinuten: [480, 480, 480, 480, 480, 0, 0],
          lohnArt: "monat",
          lohnCent: null,
          minijob: false,
          pausenabzug: true,
          gueltigAb: "2026-01-01",
        },
      }),
    );
    const zugewiesen = await weber.anfrage(
      `/api/v1/arbeitszeit/personen/${sandra.nutzerId}/modell`,
      { method: "PUT", body: { modellId: modell.modellId, gueltigAb: "2026-11-01" } },
    );
    expect(zugewiesen.status).toBe(200);
    // 8:00 without a stamped break: 30 minutes deducted (§ 4 Satz 1 ArbZG)
    expect(await stand(sandra, "tag=2026-11-20")).toMatchObject({
      gestempeltMinuten: 450,
      luecken: [],
    });
  });
});
