import { describe, expect, it } from "vitest";
import { testServer } from "../test-server.ts";

type Liste = { mitglieder: Record<string, unknown>[] };

describe("GET /api/v1/mitglieder", () => {
  it("lists the business's members with name and role, without e-mail, and no one else's", async () => {
    const server = testServer();
    const mia = await server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const lea = await server.eingeladen(mia, "mitarbeiter", "lea");
    const tom = await server.eingeladen(mia, "planer", "tom");
    const fremd = await server.inhaberMitBetrieb("Hafenkiosk", "kiosk");
    await server.eingeladen(fremd, "mitarbeiter", "jan");

    const inhaberin = { nutzerId: mia.nutzerId, name: "Inhaber Café Elbblick", rolle: "inhaber" };
    const personen = [
      { ...inhaberin, benutzername: null },
      { nutzerId: lea.nutzerId, name: "lea", rolle: "mitarbeiter", benutzername: "lea" },
      { nutzerId: tom.nutzerId, name: "tom", rolle: "planer", benutzername: "tom" },
    ];
    const dabei = { letzterTag: null, ausgeschieden: false, stempeltNichtAb: null };
    const antwort = await mia.anfrage("/api/v1/mitglieder");
    expect(antwort.status).toBe(200);
    expect(((await antwort.json()) as Liste).mitglieder).toEqual(
      personen.map((person) => ({ ...person, ...dabei, rolleAenderbar: true })),
    );

    // usernames are the owner's to help with; a planner changes employees and externals only (#180)
    const fuerTom = ((await (await tom.anfrage("/api/v1/mitglieder")).json()) as Liste).mitglieder;
    expect(fuerTom).toEqual(
      personen.map((person) => ({
        ...person,
        ...dabei,
        benutzername: null,
        rolleAenderbar: person.rolle === "mitarbeiter",
      })),
    );
  });

  it("is for whoever may read the members: the planner yes, an employee no", async () => {
    const server = testServer();
    const mia = await server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const tom = await server.eingeladen(mia, "planer", "tom");
    const lea = await server.eingeladen(mia, "mitarbeiter", "lea");
    expect((await tom.anfrage("/api/v1/mitglieder")).status).toBe(200);
    expect((await lea.anfrage("/api/v1/mitglieder")).status).toBe(403);
  });
});
