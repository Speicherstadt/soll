import { tagInBerlin } from "@soll/arbeitszeit";
import { PETERSEN, tageBisVor, togglEintraegeVerschoben } from "@soll/import/zeiterfasser-fixtures";
import { clockifyErsatz } from "./clockify-ersatz.ts";
import { togglErsatz } from "./toggl-ersatz.ts";

/**
 * Stand-in server for Toggl Track and Clockify (BAULISTE.md S-707) for Playwright
 * (scripts/e2e-server.ts, SOLL_TOGGL_API / SOLL_CLOCKIFY_API). Never started outside tests.
 * The server under test runs on the real clock and fetches at most 89 days back from Toggl, so
 * Toggl's week lies near today (fixtures/verschoben.ts); the test moves its CSV export the same way.
 */
const PORT = 28216;

const toggl = togglErsatz({
  token: "toggl-e2e",
  daten: {
    ...PETERSEN.toggl,
    time_entries: togglEintraegeVerschoben(
      PETERSEN.toggl.time_entries,
      tageBisVor(tagInBerlin(Date.now())),
    ),
  },
});

const clockify = clockifyErsatz({
  schluessel: "clockify-e2e",
  daten: PETERSEN.clockify,
  seitengroesse: 2,
});

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  fetch: (anfrage) => {
    const pfad = new URL(anfrage.url).pathname;
    if (pfad === "/me" || pfad.startsWith("/me/")) return toggl.fetch(anfrage);
    return clockify.fetch(anfrage);
  },
});
