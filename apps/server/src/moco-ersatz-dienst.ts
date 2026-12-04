import { mocoErsatz, WEBER_IN_MOCO } from "./moco-ersatz.ts";

/**
 * The stand-in for MOCO's API (built after MOCO's API docs) as a server of its own, for Playwright
 * (scripts/e2e-server.ts): the API server fetches from it instead of <domain>.mocoapp.com
 * (SOLL_MOCO_API). Never started outside the tests. Two records a page, so the Link header is
 * followed; Sandra's records as those of Jonas Weber, the owner and only member of the business
 * Playwright creates; the key is the one e2e/umzug-moco.spec.ts types in.
 */
const PORT = 28217;
const sandra = (r: Record<string, unknown>) => (r.user as { id: number }).id === 933;
const moco = mocoErsatz({
  schluessel: "moco-e2e-4711",
  daten: {
    users: [{ id: 933, firstname: "Jonas", lastname: "Weber", active: true }],
    presences: WEBER_IN_MOCO.presences.filter(sandra),
    schedules: WEBER_IN_MOCO.schedules.filter(sandra),
  },
  seitengroesse: 2,
});
Bun.serve({ port: PORT, hostname: "127.0.0.1", fetch: (anfrage) => moco.fetch(anfrage) });
