import { describe, expect, it } from "vitest";
import { abgerechneteBaustelle, auswerten, auswertung, NOVEMBER } from "./auswertung-testhilfen.ts";
import { mitProjektzeit } from "./projektzeit-testhilfen.ts";

/** Weber's building site beside Mia's café, which has project time and no bookings */
const zwei = async () => {
  const weber = await abgerechneteBaustelle();
  const mia = await mitProjektzeit(weber.server, "Café Elbblick", "elbblick");
  return { ...weber, mia };
};

describe("no business sees another's evaluation (#140)", () => {
  it("GET /auswertung lists one's own bookings only, also when filtered by another's ids", async () => {
    const { mia, kunde, projekt } = await zwei();
    const leer = { ...NOVEMBER, buchungen: [], summe: { minuten: 0, cent: 0, offenCent: 0 } };
    expect(await auswertung(mia)).toEqual(leer);
    expect(await auswertung(mia, { ...NOVEMBER, kundeId: kunde.kundeId })).toEqual(leer);
    expect(
      (await auswertung(mia, { ...NOVEMBER, projektId: projekt.projektId })).buchungen,
    ).toEqual([]);
  });

  it("refuses a person of another business as filter", async () => {
    const { mia, sandra, weber } = await zwei();
    const an = await mia.anfrage("/api/v1/projektzeit/auslastung/einstellung", {
      method: "PUT",
      body: { jePerson: true },
    });
    expect(an.status).toBe(200);
    expect((await auswerten(mia, { ...NOVEMBER, nutzerId: sandra.nutzerId })).status).toBe(422);
    expect((await auswertung(weber)).buchungen).toHaveLength(4);
  });

  it("GET /auswertung/csv and /pdf hold one's own bookings only", async () => {
    const { mia, kunde } = await zwei();
    const csv = await auswerten(mia, NOVEMBER, "/csv");
    expect(csv.status).toBe(200);
    expect((await csv.text()).trim().split("\r\n")).toHaveLength(1);
    expect((await auswerten(mia, { ...NOVEMBER, kundeId: kunde.kundeId }, "/pdf")).status).toBe(
      404,
    );
  });
});
