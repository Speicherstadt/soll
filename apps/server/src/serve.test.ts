import { existsSync, utimesSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { uebernehmen } from "./routes/importe-testhilfen.ts";
import { testServer } from "./test-server.ts";

const PORT = "28291";
/** More than any route takes: the largest is an import, about 6.7 MiB */
const UEBER_JEDER_GRENZE = 8 * 1024 * 1024;

/** The server as it starts in production, in a process of its own on the data directory of a test */
const serverProzess = (daten: string, geheimerSchluessel: Uint8Array) =>
  Bun.spawn(
    [
      process.execPath,
      "-e",
      `import { serverStarten } from ${JSON.stringify(join(import.meta.dirname, "serve.ts"))}; serverStarten();`,
    ],
    {
      env: {
        ...process.env,
        SOLL_PORT: PORT,
        SOLL_HOST: "127.0.0.1",
        SOLL_DATA_DIR: daten,
        SOLL_SECRET_KEY: Buffer.from(geheimerSchluessel).toString("base64"),
      },
      stdout: "ignore",
      stderr: "inherit",
    },
  );

it("the running server deletes the original file of an import whose retention period is over", {
  timeout: 60_000,
}, async () => {
  const server = testServer();
  // closed in 2016, 8 years as a voucher of payroll: may be removed from 1 January 2025
  server.stelleUhr(Date.parse("2016-11-25T12:00:00+01:00"));
  const weber = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const csv = [
    "Typ;Kennung;Person;Datum;Beginn;Ende;Pause;Bis;Art;Kunde;Name;Nummer",
    "zeit;z-1;Sandra;01.09.2016;7:00;15:30;30;;;;;",
  ].join("\r\n");
  const { dateiSha256, gesperrt } = await uebernehmen(weber, {
    quelle: "soll-csv",
    datei: { name: "zeiten.csv", inhalt: Buffer.from(csv).toString("base64") },
    spalten: {},
    zuordnung: {
      personen: { Sandra: weber.nutzerId },
      arten: {},
      kunden: {},
      projekte: {},
      taetigkeiten: {},
    },
    abgeschlossenBis: "2016-09",
  });
  expect(gesperrt).toHaveLength(1);
  const daten = dirname(server.pfad);
  const sha256 = String(dateiSha256);
  const original = join(daten, "dateien", sha256.slice(0, 2), sha256);
  expect(existsSync(original)).toBe(true);
  // the disk dates it by the real clock, and a file of the last 24 hours stays for its takeover
  const damals = new Date("2016-11-25T12:00:00+01:00");
  utimesSync(original, damals, damals);

  const prozess = serverProzess(daten, server.geheimerSchluessel);
  try {
    await expect.poll(() => existsSync(original), { timeout: 30_000 }).toBe(false);
  } finally {
    prozess.kill();
    await prozess.exited;
  }
});

/** A body without Content-Length, as a chunked upload */
const inStuecken = (bytes: number) => new Blob([new Uint8Array(bytes)]).stream();

it("the running server refuses bodies larger than it takes", {
  timeout: 60_000,
}, async () => {
  const server = testServer();
  const prozess = serverProzess(dirname(server.pfad), server.geheimerSchluessel);
  const url = `http://127.0.0.1:${PORT}`;
  const senden = async (pfad: string, body: BodyInit) =>
    (
      await fetch(`${url}${pfad}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer unbekannt" },
        body,
      })
    ).status;
  try {
    await expect
      .poll(async () => (await fetch(`${url}/health`).catch(() => null))?.ok, { timeout: 30_000 })
      .toBe(true);
    // neither route reads the body of an unknown token: only the server itself can refuse it
    const gross = new Uint8Array(UEBER_JEDER_GRENZE);
    expect(await senden("/api/v1/betrieb", gross)).toBe(413);
    expect(await senden("/mcp", gross)).toBe(413);
    // without a sign-in the route's own limit holds here too, also without Content-Length
    expect(await senden("/api/v1/kiosk/koppeln", inStuecken(128 * 1024))).toBe(413);
  } finally {
    prozess.kill();
    await prozess.exited;
  }
});
