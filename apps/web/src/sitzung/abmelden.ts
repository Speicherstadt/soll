import { type Antwort, api } from "../api.ts";
import { browserUmgebung, geraetVergessen } from "../erinnerungen/push.ts";
import type { Zustand } from "./ziel.ts";

export type AbmeldenErgebnis = "" | "netz" | "fehler";

export type AbmeldenSchritte = {
  senden: () => Promise<Antwort<unknown>>;
  loeschen: () => void;
  pruefen: () => Promise<Zustand>;
  /** ends the reminders on this device; false without a connection */
  vergessen?: () => Promise<boolean>;
};

/**
 * Signs out with network/retry safety shared by Settings and Sidebar: without an answer the
 * session may still be alive; on a refusal (e.g. a second click) re-checks whether the server
 * already ended the session. The device's reminders end first: only a session can take them back.
 */
export const abmeldenAblauf = async ({
  senden,
  loeschen,
  pruefen,
  vergessen = () => geraetVergessen(browserUmgebung(api)),
}: AbmeldenSchritte): Promise<AbmeldenErgebnis> => {
  if (!(await vergessen())) return "netz";
  const antwort = await senden();
  if (antwort.status === 0) return "netz";
  if (antwort.ok) loeschen();
  else if ((await pruefen()).art !== "abgemeldet") return "fehler";
  return "";
};
