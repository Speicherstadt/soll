import { expect, it } from "vitest";
import { json, weber } from "./monat-testhilfen.ts";

it.each([20, 0])(
  "names the leave of a model without fixed days not on file, with %i half days in the contract",
  async (urlaubHalbtage) => {
    const w = await weber();
    const { modellId } = await json(
      await w.jonas.anfrage("/api/v1/arbeitszeit/modelle", {
        body: {
          name: "Minijob nach Plan",
          sollMinuten: [0, 0, 0, 0, 0, 0, 0],
          lohnArt: "stunde",
          lohnCent: 1390,
          minijob: true,
          gueltigAb: "2026-01-01",
          urlaubHalbtage,
        },
      }),
    );
    await w.jonas.anfrage(`/api/v1/arbeitszeit/personen/${w.anna.nutzerId}/modell`, {
      method: "PUT",
      body: { modellId, gueltigAb: "2026-01-01" },
    });
    const { urlaub } = await json(await w.anna.anfrage("/api/v1/arbeitszeit/konten"));
    expect(JSON.stringify(urlaub)).toContain("nicht_hinterlegt");
  },
);
