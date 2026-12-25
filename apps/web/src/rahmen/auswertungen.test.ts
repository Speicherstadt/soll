import type { Module } from "@soll/arbeitszeit";
import { describe, expect, it } from "vitest";
import type { Betrieb } from "../sitzung/ziel.ts";
import { hatAuslastung, hatAuswertungen, hatDatev, hatGebucht } from "./auswertungen.ts";

const SHK: Module = { arbeitszeit: true, dienstplan: false, projektzeit: true, terminal: true };
const CAFE: Module = { arbeitszeit: true, dienstplan: true, projektzeit: false, terminal: false };
const FREELANCER: Module = {
  arbeitszeit: false,
  dienstplan: false,
  projektzeit: true,
  terminal: false,
};

const betrieb = (rolle: string, module: Module, seit: number | null = null): Betrieb => ({
  betriebId: "b1",
  nutzerId: "n1",
  name: "Weber Haustechnik",
  land: "HH",
  eingerichtet: true,
  rolle,
  module,
  auswertungJePersonSeit: seit,
});

/** The roles of whom Auswertungen has something, with the utilisation per person off or on */
const wer = (module: Module, seit: number | null = null) =>
  ["inhaber", "planer", "mitarbeiter", "lohnbuero", "betriebsrat", "extern"].filter((rolle) =>
    hatAuswertungen(betrieb(rolle, module, seit)),
  );

describe("who has something on Auswertungen (#216)", () => {
  it("the utilisation for owner and planner, DATEV for owner and payroll", () => {
    expect(wer(SHK)).toEqual(["inhaber", "planer", "lohnbuero"]);
    expect(wer(CAFE)).toEqual(["inhaber", "lohnbuero"]);
  });

  it("their own booked time for everyone without Arbeitszeit, never the utilisation (#146)", () => {
    expect(wer(FREELANCER)).toHaveLength(6);
    // also with a switch per person the device kept from before
    for (const seit of [null, 1]) {
      expect(hatGebucht(betrieb("inhaber", FREELANCER, seit))).toBe(true);
      expect(hatAuslastung(betrieb("inhaber", FREELANCER, seit))).toBe(false);
    }
    expect(hatGebucht(betrieb("inhaber", SHK, 1))).toBe(false);
    expect(hatGebucht(betrieb("inhaber", { ...FREELANCER, projektzeit: false }))).toBe(false);
  });

  it("everyone once the business shows numbers per person, with project time only", () => {
    expect(wer(SHK, 1)).toHaveLength(6);
    expect(wer(CAFE, 1)).toEqual(["inhaber", "lohnbuero"]);
  });

  it("counts each of several roles", () => {
    expect(hatDatev(betrieb("mitarbeiter, lohnbuero", SHK))).toBe(true);
    expect(hatAuslastung(betrieb("mitarbeiter,planer", SHK))).toBe(true);
  });

  it("nobody while the business is not known, and with what an older version stored", () => {
    expect(hatAuswertungen(null)).toBe(false);
    const { auswertungJePersonSeit: _, ...alt } = betrieb("mitarbeiter", SHK);
    expect(hatAuswertungen(alt)).toBe(false);
  });
});
