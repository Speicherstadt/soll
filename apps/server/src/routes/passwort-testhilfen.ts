import { testServer } from "../test-server.ts";

/* Weber Haustechnik with Jonas, its owner, and Sandra, who was invited without an e-mail address */

export type Json = Record<string, unknown>;
export const json = async (antwort: Response) => (await antwort.json()) as Json;

/** What `eingeladen` of the test server signs people up with */
export const ALT = "lange-genug-123";
export const NEU = "ganz-neues-passwort-1";

export const weber = async (optionen: Parameters<typeof testServer>[0] = {}) => {
  const server = testServer(optionen);
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const sandra = await server.eingeladen(jonas, "mitarbeiter", "sandra");
  /** Signs in on a new device and answers with the status */
  const anmelden = async (username: string, password: string) =>
    (await server.browser().anfrage("/api/auth/sign-in/username", { body: { username, password } }))
      .status;
  const link = async (wer: typeof jonas, nutzerId: string) => {
    const antwort = await wer.anfrage(`/api/v1/mitglieder/${nutzerId}/passwortlink`, {
      method: "POST",
    });
    const inhalt = await json(antwort);
    return {
      status: antwort.status,
      fehler: inhalt.fehler,
      gueltigBis: inhalt.gueltigBis,
      token: String(inhalt.link ?? "").split("/passwort/")[1] ?? "",
    };
  };
  const lesen = (token: string) => server.browser().anfrage(`/api/v1/passwort/${token}`);
  const setzen = async (token: string, passwort = NEU) =>
    (await server.browser().anfrage(`/api/v1/passwort/${token}`, { body: { passwort } })).status;
  return { server, jonas, sandra, anmelden, link, lesen, setzen };
};
