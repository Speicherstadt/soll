import path from "node:path";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

type Client = { clear: () => void };
type Query = {
  QueryClient: new () => Client;
  QueryObserver: new (
    client: Client,
    options: { queryKey: readonly unknown[]; queryFn: () => Promise<never> },
  ) => { subscribe: (listener: () => void) => () => void };
};

/** Through Vite, as the app resolves solid-js: its node build cannot be imported here */
describe("today in the business after a change to stamps (#138)", () => {
  let vite: ViteDevServer;

  beforeAll(async () => {
    vite = await createServer({
      root: path.resolve(import.meta.dirname, "../.."),
      configFile: false,
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: "custom",
    });
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it("loads again although the first load is still running", async () => {
    const { QueryClient, QueryObserver } = (await vite.ssrLoadModule(
      "@tanstack/solid-query",
    )) as Query;
    const { betriebVeraltet } = (await vite.ssrLoadModule("/src/zeiten/quelle.ts")) as {
      betriebVeraltet: (client: Client) => void;
    };
    const { ressourcen } = (await vite.ssrLoadModule("/src/abfragen/schluessel.ts")) as {
      ressourcen: { betriebHeute: () => { schluessel: readonly unknown[] } };
    };
    const client = new QueryClient();
    // never answers, as a load on a slow server does not yet
    const queryFn = vi.fn(() => new Promise<never>(() => {}));
    const beobachter = new QueryObserver(client, {
      queryKey: ressourcen.betriebHeute().schluessel,
      queryFn,
    });
    const abbestellen = beobachter.subscribe(() => {});
    betriebVeraltet(client);
    await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    abbestellen();
    client.clear();
  });
});
