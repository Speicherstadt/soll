import { describe, expect, it } from "vitest";
import type { GespeicherteAbwesenheit } from "./plan-typen.ts";
import { abwesenheitWieder } from "./plan-wieder.ts";

const TAG = { von: "2026-09-01", bis: "2026-09-01" };

const wieder = (halb: { gespeichert: boolean; datei: boolean }) => {
  const alt: GespeicherteAbwesenheit = {
    nutzerId: "sandra",
    art: "urlaub",
    ...TAG,
    ersterHalb: halb.gespeichert,
    letzterHalb: false,
  };
  const satz = {
    externalId: "a-1",
    zeile: 2,
    person: "Sandra",
    art: "Urlaub",
    ...TAG,
    ...(halb.datei ? { ersterHalb: true } : {}),
  };
  return abwesenheitWieder(satz, { nutzerId: "sandra", art: "urlaub" }, new Map([["a-1", alt]]));
};

describe("an absence an earlier import took over", () => {
  it("counts as changed in the old tool when its day was halved, or made whole, since", () => {
    const geaendert = { grund: "geaendert_im_alten_tool" };
    expect(wieder({ gespeichert: false, datei: true })).toEqual(geaendert);
    expect(wieder({ gespeichert: true, datei: false })).toEqual(geaendert);
  });

  it("is there already while it is as whole or as half as before", () => {
    expect(wieder({ gespeichert: true, datei: true })).toEqual({ monate: ["2026-09"] });
    expect(wieder({ gespeichert: false, datei: false })).toEqual({ monate: ["2026-09"] });
  });
});
