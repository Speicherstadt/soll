import type { Betrieb } from "../sitzung/ziel.ts";

/**
 * Who finds something on Auswertungen (#216): asked of the session, so the menu knows it before the
 * page renders and offline from the device. The server decides again on every route (rollen.ts).
 */
const hatRolle = (betrieb: Betrieb | null, ...rollen: string[]): boolean =>
  (betrieb?.rolle ?? "").split(",").some((rolle) => rollen.includes(rolle.trim()));

/** Owner and planner see the utilisation of the team and, switched on, of the people (S-604) */
export const verwaltetAuslastung = (betrieb: Betrieb | null): boolean =>
  hatRolle(betrieb, "inhaber", "planer");

/** The utilisation: the team's for owner and planner, one's own once it is shown per person */
export const hatAuslastung = (betrieb: Betrieb | null): boolean =>
  betrieb?.module.projektzeit === true &&
  (verwaltetAuslastung(betrieb) || (betrieb.auswertungJePersonSeit ?? null) !== null);

/** The DATEV payroll export (S-308), "lohn:datev" on the server */
export const hatDatev = (betrieb: Betrieb | null): boolean =>
  betrieb?.module.arbeitszeit === true && hatRolle(betrieb, "inhaber", "lohnbuero");

/** Nobody while the business is not known: nothing could be shown without the server */
export const hatAuswertungen = (betrieb: Betrieb | null): boolean =>
  hatAuslastung(betrieb) || hatDatev(betrieb);
