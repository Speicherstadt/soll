import { afterEach, expect, it } from "vitest";
import { overwriteGetLocale } from "../paraglide/runtime.js";
import { achsenTag, ohneRichtung, spanneText } from "./auswertungTage.ts";

afterEach(() => overwriteGetLocale(() => "de"));

it("names a day with its weekday and a week as a span", () => {
  overwriteGetLocale(() => "de");
  expect(spanneText({ von: "2026-12-20", bis: "2026-12-20" })).toMatch(/^So\.?, 20\.12\.$/);
  expect(spanneText({ von: "2026-12-14", bis: "2026-12-20" })).toMatch(/^14\.–20\.12\.$/);
  expect(achsenTag("2026-12-20")).toBe("20.12.");
});

it("leaves no marks of direction in what is drawn left to right in Arabic", () => {
  overwriteGetLocale(() => "ar");
  expect(achsenTag("2026-12-18")).toMatch(/^[\p{Nd}]+\/[\p{Nd}]+$/u);
  const tag = ohneRichtung(spanneText({ von: "2026-12-18", bis: "2026-12-18" }));
  expect(tag).not.toMatch(/[\u200e\u200f\u061c]/);
});
