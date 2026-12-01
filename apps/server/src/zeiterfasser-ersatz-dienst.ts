import { beginnInBerlin, plusTage, tagInBerlin } from "@soll/arbeitszeit";
import { heuteInBerlin, PETERSEN, togglVersatzTage } from "@soll/import/zeiterfasser-fixtures";
import { clockifyErsatz } from "./clockify-ersatz.ts";
import { togglErsatz } from "./toggl-ersatz.ts";

/**
 * Stand-in server for Toggl Track and Clockify (BAULISTE.md S-707) for Playwright
 * (scripts/e2e-server.ts, SOLL_TOGGL_API / SOLL_CLOCKIFY_API). Never started outside tests.
 */
const PORT = 28216;

/** Moves an instant by whole days, keeping its wall-clock time in Berlin */
const verschieben = (iso: unknown, tage: number) => {
  if (typeof iso !== "string") return iso;
  const ms = Date.parse(iso);
  const tag = tagInBerlin(ms);
  const neu = beginnInBerlin(plusTage(tag, tage)) + (ms - beginnInBerlin(tag));
  return new Date(neu).toISOString().replace(".000Z", "+00:00");
};

// Toggl reaches only 89 days back: the fixture weeks move into that window (versatz.ts)
const versatz = togglVersatzTage(heuteInBerlin());

const toggl = togglErsatz({
  token: "toggl-e2e",
  daten: {
    ...PETERSEN.toggl,
    time_entries: PETERSEN.toggl.time_entries.map((e) => ({
      ...e,
      start: verschieben(e.start, versatz),
      stop: verschieben(e.stop, versatz),
      at: verschieben(e.at, versatz),
    })),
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
    // the spec moves its Toggl CSV by the same days (one source, even across a week boundary)
    if (pfad === "/e2e/toggl-versatz") return Response.json({ tage: versatz });
    if (pfad === "/me" || pfad.startsWith("/me/")) return toggl.fetch(anfrage);
    return clockify.fetch(anfrage);
  },
});
