import { PETERSEN } from "@soll/import/zeiterfasser-fixtures";
import { describe, expect, it } from "vitest";
import { clockifyErsatz } from "../clockify-ersatz.ts";
import { testServer } from "../test-server.ts";
import { IMP, JETZT } from "./importe-testhilfen.ts";
import { json, mitProjektzeit } from "./projektzeit-testhilfen.ts";

const eintrag = (
  id: string,
  projectId: string | null,
  taskId: string | null,
  start: string,
  type = "REGULAR",
) => ({
  id,
  userId: PETERSEN.clockify.user.id,
  projectId,
  taskId,
  type,
  timeInterval: { start, end: start.replace(/:00:00Z/, ":30:00Z") },
});
const abrufen = async (timeEntries: Record<string, unknown>[], status = 404) => {
  const aufrufe: string[] = [];
  const ersatz = clockifyErsatz({
    schluessel: "k",
    aufrufe,
    seitengroesse: 1000,
    daten: {
      ...PETERSEN.clockify,
      clients: [],
      projects: [{ id: "p1", clientId: "", name: "Bad" }],
      tasks: { p1: [{ id: "t1", projectId: "p1", name: "Montage" }] },
      timeEntries,
    },
  });
  const server = testServer({
    clockifyFetch: (r) =>
      new URL(r.url).pathname.includes("/projects/weg/")
        ? Response.json({ message: "no" }, { status })
        : ersatz.fetch(r),
  });
  server.stelleUhr(JETZT);
  const solo = await mitProjektzeit(server, "Lina", "lina");
  const antwort = await solo.anfrage(`${IMP}/abruf`, {
    body: {
      quelle: "clockify",
      zugang: { schluessel: "k", region: "eu" },
      von: "2026-09-01",
      bis: "2026-09-30",
    },
  });
  return { antwort, aufrufe, solo };
};
describe("a Clockify account at its edges", () => {
  for (const status of [403, 404])
    it(`fetches the rest when an entry names a project the account no longer sees (${status})`, async () => {
      const { antwort } = await abrufen(
        [
          eintrag("e1", "p1", "t1", "2026-09-01T06:00:00Z"),
          eintrag("e2", "weg", "tx", "2026-09-02T06:00:00Z"),
        ],
        status,
      );
      expect({
        status: antwort.status,
        k: antwort.status === 200 ? 0 : await json(antwort),
      }).toEqual({ status: 200, k: 0 });
    });
  for (const n of [1000, 1001])
    it(`gets every one of ${n} entries`, async () => {
      const { antwort, aufrufe } = await abrufen(
        Array.from({ length: n }, (_, i) =>
          eintrag(
            `e${i}`,
            "p1",
            i % 2 ? "t1" : null,
            new Date(Date.UTC(2026, 8, 1, 0) + (i % 600) * 3600_000)
              .toISOString()
              .replace(".000", ""),
          ),
        ),
      );
      expect(antwort.status).toBe(200);
      const { datei } = (await json(antwort)) as { datei: { inhalt: string } };
      expect(
        Buffer.from(datei.inhalt, "base64")
          .toString()
          .match(/"kind":"time_entry"/g),
      ).toHaveLength(n);
      expect(aufrufe.length).toBe(4 + Math.ceil(n / 1000));
    });
});
