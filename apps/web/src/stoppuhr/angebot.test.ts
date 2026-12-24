import { describe, expect, it } from "vitest";
import type { Kunde, Projekt, Taetigkeit } from "../projekte/typen.ts";
import { angebotAus } from "./zuletzt.ts";

const w = (projektId: string | null, taetigkeitId: string) => ({ projektId, taetigkeitId });
const projekt = (projektId: string, archiviertAm: number | null = null) =>
  ({ projektId, kundeId: "elbhof", archiviertAm }) as Projekt;
const kunde = (archiviertAm: number | null = null) =>
  ({ kundeId: "elbhof", archiviertAm }) as Kunde;
const taetigkeit = (archiviertAm: number | null = null) =>
  ({ taetigkeitId: "montage", archiviertAm }) as Taetigkeit;
const zuletzt = [w("bad", "montage"), w("heizung", "montage")];
const projekte = [projekt("bad"), projekt("heizung")];

describe("angebotAus", () => {
  it("offers the order and activity booked last", () => {
    expect(angebotAus(zuletzt, projekte, [kunde()], [taetigkeit()])).toEqual(w("bad", "montage"));
  });

  it("offers internal time without an order", () => {
    const intern = [w(null, "montage")];
    expect(angebotAus(intern, projekte, [kunde()], [taetigkeit()])).toEqual(w(null, "montage"));
  });

  it("offers nothing, not the one before, once it can no longer be booked", () => {
    const heizung = projekt("heizung");
    // the order archived, or gone from the list
    expect(angebotAus(zuletzt, [projekt("bad", 1), heizung], [kunde()], [taetigkeit()])).toBeNull();
    expect(angebotAus(zuletzt, [heizung], [kunde()], [taetigkeit()])).toBeNull();
    // the activity archived, or gone
    expect(angebotAus(zuletzt, projekte, [kunde()], [taetigkeit(1)])).toBeNull();
    expect(angebotAus(zuletzt, projekte, [kunde()], [])).toBeNull();
    // the customer archived: the server refuses its orders too
    expect(angebotAus(zuletzt, projekte, [kunde(1)], [taetigkeit()])).toBeNull();
  });

  it("offers nothing before the first booking", () => {
    expect(angebotAus([], projekte, [kunde()], [taetigkeit()])).toBeNull();
  });
});
