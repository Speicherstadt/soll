import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { betriebRouten } from "../../../server/src/routes/betrieb.ts";
import { sichtbar } from "../rahmen/module.ts";

/** The business of the session as GET /api/v1/betrieb returns it */
type Gesendet = RoutenAntwort<typeof betriebRouten, "/">;

/** What a business stored on the device by an older version may lack: it came later (S-603, S-604, #141) */
type Spaeter = "nutzerName" | "hinweis" | "auswertungJePersonSeit" | "stempeltNicht";

/** The business of the session: as the server sends it, or as the device kept it */
export type Betrieb = Omit<Gesendet, Spaeter> & Partial<Pick<Gesendet, Spaeter>>;

/** What the app knows of the person in front of it */
export type Zustand =
  | { art: "abgemeldet" }
  | { art: "ohne_betrieb" }
  | { art: "bereit"; betrieb: Betrieb }
  /** The server cannot be reached; the business as last seen on this device, if any */
  | { art: "offline"; betrieb: Betrieb | null };

/** Pages for people without a session */
export const OFFEN = ["/anmelden", "/registrieren", "/passwort-vergessen"];
export const EINRICHTUNG = "/einrichtung";
/** The page of a link someone was given: an invitation, or a new password (#208); for everyone */
export const istLinkSeite = (pfad: string) =>
  pfad.startsWith("/einladung/") || pfad.startsWith("/passwort/");
/** The check page of a Prüfwert: for everyone, signed in or not (S-306) */
export const PRUEFSEITE = "/pruefen";
/** The terminal on a tablet: no session at all, only the device token of its pairing (S-801) */
export const TERMINAL = "/terminal";

/** Better Auth joins several roles by commas (its parseRoles) */
export const istInhaber = (betrieb: Betrieb): boolean =>
  betrieb.rolle.split(",").some((rolle) => rolle.trim() === "inhaber");

const imBetrieb = (betrieb: Betrieb, pfad: string): string | null => {
  if (istInhaber(betrieb) && !betrieb.eingerichtet)
    return pfad === EINRICHTUNG ? null : EINRICHTUNG;
  if (OFFEN.includes(pfad) || pfad === EINRICHTUNG) return "/";
  return sichtbar(betrieb.module, pfad) ? null : "/";
};

/** The page to go to instead of `pfad`, or null to stay (pure, so the router only asks) */
export const zielFuer = (zustand: Zustand, pfad: string): string | null => {
  if (zustand.art === "offline" || istLinkSeite(pfad) || pfad === PRUEFSEITE || pfad === TERMINAL)
    return null;
  if (zustand.art === "abgemeldet") return OFFEN.includes(pfad) ? null : "/anmelden";
  if (zustand.art === "ohne_betrieb") return pfad === EINRICHTUNG ? null : EINRICHTUNG;
  return imBetrieb(zustand.betrieb, pfad);
};
