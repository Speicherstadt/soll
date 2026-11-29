import { describe, expect, it } from "vitest";
import { zuletztAuftraege } from "./zuletzt.ts";

const w = (projektId: string | null, taetigkeitId: string) => ({ projektId, taetigkeitId });

describe("zuletztAuftraege", () => {
  it("lists each order once, newest first, with the activity booked last on it", () => {
    expect(
      zuletztAuftraege([w("wartung", "fahrt"), w("heizung", "montage"), w("wartung", "wartung")]),
    ).toEqual([w("wartung", "fahrt"), w("heizung", "montage")]);
  });

  it("keeps internal time without an order as an entry of its own", () => {
    expect(zuletztAuftraege([w(null, "lager"), w("a", "fahrt"), w(null, "fahrt")])).toEqual([
      w(null, "lager"),
      w("a", "fahrt"),
    ]);
  });

  it("stops at the given number of orders", () => {
    expect(zuletztAuftraege([w("a", "1"), w("b", "1"), w("c", "1"), w("d", "1")], 3)).toEqual([
      w("a", "1"),
      w("b", "1"),
      w("c", "1"),
    ]);
  });

  it("is empty without recent bookings", () => {
    expect(zuletztAuftraege([])).toEqual([]);
  });
});
