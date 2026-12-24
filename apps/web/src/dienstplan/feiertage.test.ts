import { expect, test } from "vitest";
import { feiertagName } from "./feiertage.ts";

test("names the holiday of the day, both of two on one day, and nothing on another day", () => {
  const feiertage = [
    { tag: "2008-05-01", name: "Tag der Arbeit" },
    { tag: "2008-05-01", name: "Christi Himmelfahrt" },
  ];
  expect(feiertagName(feiertage, "2008-05-01")).toBe("Tag der Arbeit · Christi Himmelfahrt");
  expect(feiertagName(feiertage, "2008-05-02")).toBe("");
});
