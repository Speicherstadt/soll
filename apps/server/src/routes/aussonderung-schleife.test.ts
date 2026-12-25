import { describe, expect, it } from "vitest";
import { aussonderungsSchleife } from "../modules/arbeitszeit/index.ts";
import { testServer } from "../test-server.ts";

const NEUJAHR = Date.parse("2036-01-02T03:00:00Z");

/** Three months of one person closed in 2024: all are due on the same 1 January */
const dreiFaellige = async () => {
  const server = testServer();
  server.stelleUhr(Date.parse("2024-12-10T12:00:00Z"));
  const inhaber = await server.inhaberMitBetrieb("Weber", "weber");
  const { nutzerId } = await server.eingeladen(inhaber, "mitarbeiter", "sandra");
  for (const monat of ["2024-01", "2024-02", "2024-03"])
    expect(
      (
        await inhaber.anfrage("/api/v1/arbeitszeit/monat/abschliessen", {
          body: { nutzerId, monat, grund: "Test" },
        })
      ).status,
    ).toBe(201);
  const entfernt = () =>
    (server.sqlite.query("SELECT count(*) AS n FROM aussonderungen").get() as { n: number }).n;
  return { ...server, entfernt };
};

const pause = () => new Promise((weiter) => setTimeout(weiter, 0));

describe("the loop of the removal", () => {
  it("lets other work in between two months, and one run end before the next", async () => {
    const s = await dreiFaellige();
    const zeilen: string[] = [];
    const staende = new Set<number>();
    const log = (zeile: string) => void zeilen.push(zeile);
    const halt = aussonderungsSchleife(s.db, s.schreibDb, () => NEUJAHR, log, 1);
    await expect
      .poll(
        async () => {
          for (const _ of Array(20)) {
            staende.add(s.entfernt());
            await pause();
          }
          return s.entfernt();
        },
        { interval: 0 },
      )
      .toBe(3);
    halt();
    expect([...staende]).toEqual([0, 1, 2, 3]);
    expect(zeilen).toEqual([JSON.stringify({ msg: "aussonderung", monate: 3, aufgeschoben: 0 })]);
  });

  it("removes nothing more once it is stopped", async () => {
    const s = await dreiFaellige();
    const halt = aussonderungsSchleife(
      s.db,
      s.schreibDb,
      () => NEUJAHR,
      () => undefined,
    );
    await expect.poll(s.entfernt, { interval: 0 }).toBeGreaterThan(0);
    halt();
    const stand = s.entfernt();
    for (const _ of Array(20)) await pause();
    expect(s.entfernt()).toBe(stand);
  });
});
