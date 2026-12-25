import { describe, expect, it } from "vitest";
import type { AuswertungBuchung } from "../projekte/auswertungDaten.ts";
import { wochenSpanne, wocheVon } from "./woche.ts";

const buchung = (
  tag: string,
  minuten: number,
  { nutzerId = "jonas", abrechenbar = true } = {},
): AuswertungBuchung => ({
  buchungId: `${tag}-${minuten}-${nutzerId}`,
  tag,
  beginn: 0,
  ende: 0,
  minuten,
  notiz: "",
  person: { nutzerId, name: nutzerId },
  kunde: null,
  auftrag: { projektId: "p", name: "Bad", nummer: "" },
  taetigkeit: { taetigkeitId: "t", name: "Montage", abrechenbar },
  stand: "offen",
});

describe("wochenSpanne (#143)", () => {
  it("runs from Monday to Sunday, on both of them and over the turn of a year", () => {
    const woche = { von: "2026-12-28", bis: "2027-01-03" };
    for (const tag of ["2026-12-28", "2026-12-31", "2027-01-03"])
      expect(wochenSpanne(tag), tag).toEqual(woche);
    expect(wochenSpanne("2027-01-04").von).toBe("2027-01-04");
  });

  it("has seven days in the weeks the clock changes", () => {
    expect(wochenSpanne("2026-10-25")).toEqual({ von: "2026-10-19", bis: "2026-10-25" });
    expect(wochenSpanne("2026-03-29")).toEqual({ von: "2026-03-23", bis: "2026-03-29" });
  });
});

describe("wocheVon (#143)", () => {
  const spanne = { von: "2026-11-16", bis: "2026-11-22" };

  it("sums each day, billable and internal, and the week; a day without a booking is 0", () => {
    const { tage, minuten } = wocheVon(
      {
        ...spanne,
        buchungen: [
          buchung("2026-11-16", 61),
          buchung("2026-11-16", 30, { abrechenbar: false }),
          buchung("2026-11-22", 45),
        ],
      },
      "jonas",
    );
    expect(tage).toEqual([
      { tag: "2026-11-16", minuten: 91 },
      { tag: "2026-11-17", minuten: 0 },
      { tag: "2026-11-18", minuten: 0 },
      { tag: "2026-11-19", minuten: 0 },
      { tag: "2026-11-20", minuten: 0 },
      { tag: "2026-11-21", minuten: 0 },
      { tag: "2026-11-22", minuten: 45 },
    ]);
    expect(minuten).toBe(136);
  });

  it("counts the person's own bookings only: the owner's evaluation holds everyone's", () => {
    const { tage, minuten } = wocheVon(
      {
        ...spanne,
        buchungen: [buchung("2026-11-17", 60), buchung("2026-11-17", 20, { nutzerId: "extern" })],
      },
      "jonas",
    );
    expect(tage[1]?.minuten).toBe(60);
    expect(minuten).toBe(60);
  });
});
