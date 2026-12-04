import { describe, expect, it } from "vitest";
import { FARBWERTE, farbwert, PROJEKT_FARBEN } from "./farben.ts";

/** Relative luminance and contrast ratio after WCAG 2.2 */
const leuchtdichte = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const kontrast = (a: string, b: string) => {
  const [hell, dunkel] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hell + 0.05) / (dunkel + 0.05);
};

describe("the palette of orders (#156)", () => {
  it("has one fixed #rrggbb value per color", () => {
    expect(Object.keys(FARBWERTE)).toEqual([...PROJEKT_FARBEN]);
    for (const wert of Object.values(FARBWERTE)) expect(wert).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("gives the value of a name of the palette, and null for none or any other name", () => {
    expect(farbwert("tuerkis")).toBe("#0d9488");
    for (const name of [null, "rot", "constructor", "toString"]) expect(farbwert(name)).toBeNull();
  });

  it("keeps at least 3:1 against the surfaces of light and dark (DESIGN.md)", () => {
    for (const [farbe, wert] of Object.entries(FARBWERTE))
      for (const flaeche of ["#ffffff", "#fafafa", "#f4f4f5", "#09090b", "#18181b", "#27272a"])
        expect(kontrast(wert, flaeche), `${farbe} on ${flaeche}`).toBeGreaterThanOrEqual(3);
  });
});
