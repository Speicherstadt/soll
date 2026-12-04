import { describe, expect, it } from "vitest";
import type { Holen } from "./kimai-holen.ts";
import { mocoAbrufen } from "./moco-abruf.ts";

/*
 * MOCO allows 120 requests in 2 minutes (OpenAPI docs.mocoapp.com/api/docs/v1.yaml, "Rate
 * Limiting"): a fetch waits between its requests instead of running into 429.
 */

const seite = (link: string | null) => ({
  ok: true as const,
  wert: { status: 200, kopf: (name: string) => (name === "link" ? link : null), text: "[{}]" },
});

describe("mocoAbrufen", () => {
  it("waits the pause between two requests, not before the first", async () => {
    const zeiten: number[] = [];
    const holen: Holen = async (url) => {
      zeiten.push(Date.now());
      const naechste = url.pathname === "/api/v1/users" && !url.searchParams.has("page");
      return seite(
        naechste ? `<${url.origin}/api/v1/users?include_archived=true&page=2>; rel="next"` : null,
      );
    };
    const beginn = Date.now();
    const abruf = await mocoAbrufen(
      { holen, basis: "https://{domain}.moco.test", pauseMs: 60 },
      { domain: "firma", schluessel: "k" },
      { von: "2026-09-01", bis: "2026-09-30" },
    );
    expect(abruf.ok).toBe(true);
    // two pages of users, presences, schedules
    expect(zeiten).toHaveLength(4);
    expect((zeiten[0] as number) - beginn).toBeLessThan(50);
    for (let i = 1; i < zeiten.length; i++)
      expect((zeiten[i] as number) - (zeiten[i - 1] as number)).toBeGreaterThanOrEqual(59);
  });
});
