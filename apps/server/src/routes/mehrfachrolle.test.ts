import { describe, expect, it } from "vitest";
import { testServer } from "../test-server.ts";

const _json = async (antwort: Response) => (await antwort.json()) as Record<string, unknown>;

describe("an owner with a second role", () => {
  it("still invites every role", async () => {
    const server = testServer();
    const weber = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
    // two roles of one person, as Better Auth joins them; Soll itself gives only one
    server.aufnehmen(weber.nutzerId, weber.betriebId, "inhaber,mitarbeiter");
    const einladung = await weber.anfrage("/api/v1/einladungen", {
      body: { rolle: "lohnbuero", name: "Steuerbüro" },
    });
    expect(einladung.status).toBe(201);
  });
});
