import { describe, expect, it } from "vitest";
import { testServer } from "../test-server.ts";
import { betriebMitTerminal } from "./terminal-testhilfen.ts";
import { json, mitToken, tokenVon } from "./zugaenge-testhilfen.ts";

/**
 * What lets someone in, or sends a kept secret somewhere, needs the session of a person: a token
 * that leaked must not outlive its revocation by an account, a tablet, a card, a PIN or a device
 * for messages it made
 */
const NUR_SITZUNG: [methode: string, pfad: string, body?: unknown][] = [
  ["POST", "/api/v1/zugaenge", { name: "x", gueltigTage: null }],
  ["POST", "/api/v1/einladungen", { rolle: "inhaber", name: "Mallory" }],
  ["POST", "/api/v1/einladungen/liste", { personen: [{ rolle: "inhaber", name: "Mallory" }] }],
  ["DELETE", "/api/v1/einladungen/x"],
  ["POST", "/api/v1/mitglieder/:lea/passwortlink"],
  ["PUT", "/api/v1/mitglieder/:lea/rolle", { rolle: "planer" }],
  ["PUT", "/api/v1/terminal/pins/:lea", { pin: "135790" }],
  ["POST", "/api/v1/terminal/geraete", { name: "Fremd" }],
  ["DELETE", "/api/v1/terminal/geraete/x"],
  ["POST", "/api/v1/terminal/geraete/x/entsperren"],
  ["POST", "/api/v1/terminal/ausweise/:lea"],
  ["DELETE", "/api/v1/terminal/ausweise/:lea"],
  ["POST", "/api/v1/terminal/karten", { nutzerId: ":lea", art: "uid", uid: "04A1B2C3" }],
  ["DELETE", "/api/v1/terminal/karten/x"],
  ["POST", "/api/v1/arbeitszeit/erinnerungen/abos", { endpoint: "https://fcm.googleapis.com/x" }],
  ["DELETE", "/api/v1/arbeitszeit/erinnerungen/abos", { endpoint: "https://fcm.googleapis.com/x" }],
  ["PUT", "/api/v1/projektzeit/haben/zugang", { adresse: "https://haben.test", token: "t" }],
  ["DELETE", "/api/v1/projektzeit/haben/zugang"],
  ["PUT", "/api/v1/projektzeit/haben/abgleich", { aktiv: true }],
];

describe("what only a signed-in person may do", () => {
  it("refuses an owner's token, and reading stays open to it", async () => {
    const server = testServer();
    const { inhaber, mitarbeiterin } = await betriebMitTerminal(server);
    await inhaber.anfrage("/api/v1/betrieb/module", {
      method: "PATCH",
      body: { projektzeit: true },
    });
    const { token } = await tokenVon(inhaber);
    const mit = mitToken(server, token);
    for (const [method, pfad, body] of NUR_SITZUNG) {
      const antwort = await mit(pfad.replace(":lea", mitarbeiterin.nutzerId), {
        method,
        ...(body === undefined ? {} : { body }),
      });
      expect(antwort.status, `${method} ${pfad}`).toBe(403);
      expect(await json(antwort), `${method} ${pfad}`).toEqual({ fehler: "nur_sitzung" });
    }
    for (const pfad of [
      "/api/v1/einladungen",
      "/api/v1/terminal/geraete",
      "/api/v1/terminal/personen",
      "/api/v1/terminal/karten",
      "/api/v1/projektzeit/haben/zugang",
    ])
      expect((await mit(pfad)).status, pfad).toBe(200);
  });
});
