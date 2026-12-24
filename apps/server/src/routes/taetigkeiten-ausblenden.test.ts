import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { testServer } from "../test-server.ts";
import { anlegen, json, type Person, PZ, weberMitAuftrag } from "./projektzeit-testhilfen.ts";

type Zeile = { taetigkeitId: string; archiviertAm: number | null };

const liste = async (person: Person) =>
  (await json(await person.anfrage(`${PZ}/taetigkeiten`))).taetigkeiten as Zeile[];
const offen = async (person: Person) =>
  (await liste(person)).filter((t) => t.archiviertAm === null).map((t) => t.taetigkeitId);
const aendern = (person: Person, id: string, body: unknown) =>
  person.anfrage(`${PZ}/taetigkeiten/${id}`, { method: "PATCH", body });

const FESTE = ["fahrt", "werkstatt", "lager", "schulung"];
const solo = { beschaeftigte: false, schichten: false, kunden: true, stempelort: false };
const cafe = { beschaeftigte: true, schichten: false, kunden: true, stempelort: false };

const eingerichtet = async (fragen: typeof solo) => {
  const server = testServer();
  const inhaber = await server.inhaberMitBetrieb("Lina Design", "lina");
  await inhaber.anfrage("/api/v1/einrichtung/betrieb", {
    method: "PUT",
    body: { name: "Lina Design", land: "SH", fragen },
  });
  return { server, inhaber };
};
const abschliessen = (person: Person) =>
  person.anfrage("/api/v1/einrichtung/abschliessen", { method: "POST" });

describe("hiding a fixed activity (#147)", () => {
  it("hides and shows it, and takes no booking while hidden", async () => {
    const { server, weber } = await weberMitAuftrag();
    expect((await aendern(weber, "fahrt", { archiviert: true })).status).toBe(200);
    expect(await offen(weber)).toEqual(["werkstatt", "lager", "schulung"]);
    const start = await weber.anfrage(`${PZ}/stoppuhr/start`, {
      body: { projektId: null, taetigkeitId: "fahrt" },
    });
    expect(start.status).toBe(409);
    expect(await json(start)).toEqual({ fehler: "archiviert" });
    expect((await aendern(weber, "fahrt", { archiviert: false })).status).toBe(200);
    expect(await offen(weber)).toEqual(FESTE);
    expect(kettePruefen(server.db, weber.betriebId)).toEqual([]);
  });

  it("keeps billing while hidden, and still refuses a name", async () => {
    const { weber } = await weberMitAuftrag();
    await aendern(weber, "lager", { abrechenbar: true });
    const weg = await json(await aendern(weber, "lager", { archiviert: true }));
    expect(weg).toMatchObject({ abrechenbar: true, fest: true });
    expect(weg.archiviertAm).not.toBeNull();
    expect((await aendern(weber, "lager", { name: "Depot" })).status).toBe(409);
  });

  it("lists own activities before the fixed ones", async () => {
    const { weber } = await weberMitAuftrag();
    const montage = await anlegen(weber, "/taetigkeiten", { name: "Montage" });
    expect(await offen(weber)).toEqual([montage.taetigkeitId, ...FESTE]);
  });
});

describe("the fixed activities of a new business (#147)", () => {
  it("are hidden once a business without employees finishes its setup", async () => {
    const { server, inhaber } = await eingerichtet(solo);
    expect((await abschliessen(inhaber)).status).toBe(200);
    expect(await offen(inhaber)).toEqual([]);
    expect(kettePruefen(server.db, inhaber.betriebId)).toEqual([]);
  });

  it("stay for a business with employees", async () => {
    const { inhaber } = await eingerichtet(cafe);
    await abschliessen(inhaber);
    expect(await offen(inhaber)).toEqual(FESTE);
  });

  it("are not hidden again when a finished setup is finished once more", async () => {
    const { inhaber } = await eingerichtet(solo);
    await abschliessen(inhaber);
    await aendern(inhaber, "fahrt", { archiviert: false });
    await abschliessen(inhaber);
    expect(await offen(inhaber)).toEqual(["fahrt"]);
  });

  it("keep the billing set during the setup", async () => {
    const { inhaber } = await eingerichtet(solo);
    await aendern(inhaber, "fahrt", { abrechenbar: true });
    await abschliessen(inhaber);
    expect((await liste(inhaber)).find((t) => t.taetigkeitId === "fahrt")).toMatchObject({
      abrechenbar: true,
    });
    expect(await offen(inhaber)).toEqual([]);
  });
});
