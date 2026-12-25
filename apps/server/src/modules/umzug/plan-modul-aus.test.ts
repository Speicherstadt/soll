import { leer } from "@soll/import";
import { expect, it } from "vitest";
import { planen } from "./plan.ts";
import { stand, um, ZUORDNUNG, zeit } from "./plan-testhilfen.ts";

it("leaves the booking of an employee's refused time out while working time is off", () => {
  const beginn = um("2026-09-01T08:00:00+02:00"),
    ende = um("2026-09-01T10:00:00+02:00");
  const z = zeit("10", "2026-09-01", beginn, ende);
  const satz = {
    externalId: "10",
    zeile: 2,
    person: z.person,
    zeit: "10",
    beginn,
    ende,
    tag: "2026-09-01",
  };
  const zuordnung = {
    ...ZUORDNUNG,
    personen: { [z.person]: "sandra" },
    buchung: { taetigkeiten: { "": "montage" } },
  };
  const s = stand({ module: { arbeitszeit: false, projektzeit: true, dienstplan: true } });
  const plan = planen(
    { ...leer(), zeiten: [z], buchungen: [satz] } as never,
    zuordnung as never,
    null,
    s,
  );
  expect(plan.buchungen).toEqual([]);
  expect(plan.zahlen.buchungen.ausgelassen).toBe(1);
});
