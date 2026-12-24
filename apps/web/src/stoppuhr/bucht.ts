import { aktuelleModule, aktuellerBetrieb } from "../sitzung/sitzung.ts";

/**
 * Whether the person signed in books project time: the module is on, and every role but a device
 * does (rollen.ts on the server, "projekte:lesen")
 */
export const buchtProjektzeit = (): boolean =>
  aktuelleModule().projektzeit &&
  (aktuellerBetrieb()?.rolle ?? "")
    .split(",")
    .some((rolle) => rolle.trim() !== "" && rolle.trim() !== "geraet");
