import { aktuellerBetrieb } from "./sitzung.ts";

/** Whether the person has one of these roles in the business; only what to show, the server decides */
export const hatRolle = (...rollen: string[]) =>
  (aktuellerBetrieb()?.rolle ?? "").split(",").some((rolle) => rollen.includes(rolle.trim()));
