import { aktuelleModule, aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { rolleBucht } from "./rolle.ts";

/** Whether the person signed in books project time: the module is on and the role books */
export const buchtProjektzeit = (): boolean =>
  aktuelleModule().projektzeit && rolleBucht(aktuellerBetrieb()?.rolle ?? "");
