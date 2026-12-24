import { expect, it } from "vitest";
import { achsenTag, ohneRichtung, spanneText } from "./auswertungTage.ts";

it("names a day with its weekday and a week as a span", () => {
  expect(spanneText({ von: "2026-12-20", bis: "2026-12-20" }, "de")).toMatch(/^So\.?, 20\.12\.$/);
  expect(spanneText({ von: "2026-12-14", bis: "2026-12-20" }, "de")).toMatch(/^14\.–20\.12\.$/);
  expect(achsenTag("2026-12-20", "de")).toBe("20.12.");
});

it("leaves no marks of direction in what is drawn left to right in Arabic", () => {
  expect(achsenTag("2026-12-18", "ar")).toMatch(/^[\p{Nd}]+\/[\p{Nd}]+$/u);
  const tag = ohneRichtung(spanneText({ von: "2026-12-18", bis: "2026-12-18" }, "ar"));
  expect(tag).not.toMatch(/[\u200e\u200f\u061c]/);
});
