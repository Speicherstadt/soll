import { PETERSEN } from "@soll/import/zeiterfasser-fixtures";
import { expect, it } from "vitest";
import { clockifyErsatz } from "../clockify-ersatz.ts";
import { testServer } from "../test-server.ts";
import { IMP, JETZT } from "./importe-testhilfen.ts";
import { json, mitProjektzeit } from "./projektzeit-testhilfen.ts";

it("fetches an account with 40 projects within the 30 requests an hour of Clockify's free plan", async () => {
  const aufrufe: string[] = [];
  const projects = Array.from({ length: 40 }, (_, i) => ({
    id: `p${i}`,
    clientId: "",
    name: `Projekt ${i}`,
  }));
  const eintrag = (id: string, projectId: string, taskId: string | null, tag: string) => ({
    id,
    userId: PETERSEN.clockify.user.id,
    projectId,
    taskId,
    type: "REGULAR",
    timeInterval: { start: `2026-09-${tag}T06:00:00Z`, end: `2026-09-${tag}T07:00:00Z` },
  });
  const ersatz = clockifyErsatz({
    schluessel: "k",
    aufrufe,
    daten: {
      ...PETERSEN.clockify,
      clients: [],
      projects,
      tasks: { p7: [{ id: "t7", projectId: "p7", name: "Montage" }] },
      timeEntries: [eintrag("e1", "p7", "t7", "01"), eintrag("e2", "p8", null, "02")],
    },
  });
  const server = testServer({ clockifyFetch: ersatz.fetch });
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
  expect(antwort.status).toBe(200);
  // user, clients, projects, entries and the tasks of the one project whose entries name one
  expect(aufrufe).toHaveLength(5);
  const { datei } = (await json(antwort)) as { datei: { inhalt: string } };
  const text = Buffer.from(datei.inhalt, "base64").toString("utf8");
  expect(text).toContain("Montage");
  expect(text.match(/"kind":"project"/g)).toHaveLength(40);
});
