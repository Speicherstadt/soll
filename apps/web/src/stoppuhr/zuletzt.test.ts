import { describe, expect, it } from "vitest";
import { zuletztGruppen } from "./zuletzt.ts";

const w = (projektId: string | null, taetigkeitId: string) => ({ projektId, taetigkeitId });

describe("zuletztGruppen", () => {
  it("puts each order once, with its activities, in the order they were booked last", () => {
    expect(
      zuletztGruppen([w("wartung", "fahrt"), w("heizung", "fahrt"), w("wartung", "wartung")]),
    ).toEqual([
      { projektId: "wartung", taetigkeitIds: ["fahrt", "wartung"] },
      { projektId: "heizung", taetigkeitIds: ["fahrt"] },
    ]);
  });

  it("keeps internal time without an order as its own group", () => {
    expect(zuletztGruppen([w(null, "fahrt"), w("a", "fahrt"), w(null, "buero")])).toEqual([
      { projektId: null, taetigkeitIds: ["fahrt", "buero"] },
      { projektId: "a", taetigkeitIds: ["fahrt"] },
    ]);
  });

  it("caps the orders and the activities per order", () => {
    const viele = [
      w("a", "1"),
      w("a", "2"),
      w("a", "3"),
      w("a", "4"),
      w("b", "1"),
      w("c", "1"),
      w("d", "1"),
    ];
    expect(zuletztGruppen(viele, 3, 3)).toEqual([
      { projektId: "a", taetigkeitIds: ["1", "2", "3"] },
      { projektId: "b", taetigkeitIds: ["1"] },
      { projektId: "c", taetigkeitIds: ["1"] },
    ]);
  });

  it("is empty without recent bookings", () => {
    expect(zuletztGruppen([])).toEqual([]);
  });
});
