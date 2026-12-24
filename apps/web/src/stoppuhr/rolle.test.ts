import { expect, it } from "vitest";
import { rolleBucht } from "./rolle.ts";

it.each([
  ["inhaber", true],
  ["mitarbeiter", true],
  ["geraet, planer", true],
  ["geraet", false],
  ["", false],
])("the role %j books project time: %s", (rolle, bucht) => {
  expect(rolleBucht(rolle)).toBe(bucht);
});
