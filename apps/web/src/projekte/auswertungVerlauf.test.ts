import { describe, expect, it } from "vitest";
import type { AuswertungBuchung } from "./auswertungDaten.ts";
import { verlaufSichtbar, verlaufVon } from "./auswertungVerlauf.ts";

const buchung = (
  tag: string,
  minuten: number,
  abrechenbar = true,
  nutzerId = "jonas",
): AuswertungBuchung => ({
  buchungId: `${tag}-${minuten}`,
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

describe("verlaufVon (#196)", () => {
  it("has a bar per day of a month, split by billable, days without a booking at 0", () => {
    const { jeWoche, balken } = verlaufVon({
      von: "2026-10-01",
      bis: "2026-10-31",
      buchungen: [
        buchung("2026-10-01", 61),
        buchung("2026-10-03", 30),
        buchung("2026-10-03", 45, false),
        buchung("2026-10-03", 7),
      ],
    });
    expect(jeWoche).toBe(false);
    expect(balken).toHaveLength(31);
    expect(balken.slice(0, 3)).toEqual([
      { von: "2026-10-01", bis: "2026-10-01", abrechenbarMinuten: 61, internMinuten: 0 },
      { von: "2026-10-02", bis: "2026-10-02", abrechenbarMinuten: 0, internMinuten: 0 },
      { von: "2026-10-03", bis: "2026-10-03", abrechenbarMinuten: 37, internMinuten: 45 },
    ]);
  });

  it("counts time without an order as internal, whatever the activity, as the utilisation does", () => {
    const { balken } = verlaufVon({
      von: "2026-10-01",
      bis: "2026-10-01",
      buchungen: [{ ...buchung("2026-10-01", 25), auftrag: null }],
    });
    expect(balken).toMatchObject([{ abrechenbarMinuten: 0, internMinuten: 25 }]);
  });

  it("has a bar per week from Monday above 31 days, cut to the span, an empty week at 0", () => {
    // 1.10.2026 is a Thursday, 1.11. a Sunday
    const { jeWoche, balken } = verlaufVon({
      von: "2026-10-01",
      bis: "2026-11-02",
      buchungen: [
        buchung("2026-10-04", 10),
        buchung("2026-10-05", 20),
        buchung("2026-10-11", 5, false),
        buchung("2026-11-02", 40),
      ],
    });
    expect(jeWoche).toBe(true);
    expect(balken.map((b) => [b.von, b.bis, b.abrechenbarMinuten, b.internMinuten])).toEqual([
      ["2026-10-01", "2026-10-04", 10, 0],
      ["2026-10-05", "2026-10-11", 20, 5],
      ["2026-10-12", "2026-10-18", 0, 0],
      ["2026-10-19", "2026-10-25", 0, 0],
      ["2026-10-26", "2026-11-01", 0, 0],
      ["2026-11-02", "2026-11-02", 40, 0],
    ]);
  });

  it.each([
    ["2026-11-01", "2026-11-30"],
    ["2026-01-01", "2026-12-31"],
  ])("adds up to the minutes of the bookings from %s to %s", (von, bis) => {
    const buchungen = Array.from({ length: 30 }, (_, i) =>
      buchung(`2026-11-${String(i + 1).padStart(2, "0")}`, 7 * i + 1, i % 3 !== 0),
    );
    const { balken } = verlaufVon({ von, bis, buchungen });
    const gesamt = balken.reduce((s, b) => s + b.abrechenbarMinuten + b.internMinuten, 0);
    expect(gesamt).toBe(buchungen.reduce((s, b) => s + b.minuten, 0));
  });
});

describe("verlaufSichtbar (#196, BetrVG § 87)", () => {
  const eigene = buchung("2026-11-02", 60);
  const fremde = buchung("2026-11-02", 60, true, "sandra");

  it("shows own bookings, and others' only with the evaluation per person switched on", () => {
    expect(verlaufSichtbar([eigene], "jonas", false)).toBe(true);
    expect(verlaufSichtbar([eigene, fremde], "jonas", false)).toBe(false);
    expect(verlaufSichtbar([fremde], "jonas", false)).toBe(false);
    expect(verlaufSichtbar([fremde], undefined, false)).toBe(false);
    expect(verlaufSichtbar([eigene, fremde], "jonas", true)).toBe(true);
  });

  it("shows nothing without a booking", () => {
    expect(verlaufSichtbar([], "jonas", true)).toBe(false);
  });
});
