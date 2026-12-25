import type { kioskRouten } from "../../../server/src/routes/kiosk.ts";
import { PFAD } from "../abfragen/schluessel.ts";
import { type Antwort, anfrage, type Route, route, vonSoll } from "../api.ts";
import { mitFrist } from "../frist.ts";
import type { Kopplung } from "./typen.ts";

/** Where the tablet keeps its pairing: one per browser, the kiosk has no other user */
const SCHLUESSEL = "soll.kiosk";

/** The browser's storage, or null where it is blocked (private mode, a policy) */
export const speicher = (): Storage | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

export const kopplungLesen = (s: Storage | null): Kopplung | null => {
  try {
    const wert = JSON.parse(s?.getItem(SCHLUESSEL) ?? "null") as Partial<Kopplung> | null;
    return wert?.token && wert.terminalId ? (wert as Kopplung) : null;
  } catch {
    return null;
  }
};

export const kopplungMerken = (s: Storage | null, kopplung: Kopplung): void => {
  s?.setItem(SCHLUESSEL, JSON.stringify(kopplung));
};

export const kopplungVergessen = (s: Storage | null): void => {
  s?.removeItem(SCHLUESSEL);
};

/** The routes of the kiosk's API the tablet calls online */
export const KIOSK = {
  stand: route<typeof kioskRouten, "/">(PFAD.kiosk),
  koppeln: route<typeof kioskRouten, "/koppeln", "$post">(`${PFAD.kiosk}/koppeln`),
  erkennen: route<typeof kioskRouten, "/erkennen", "$post">(`${PFAD.kiosk}/erkennen`),
  stempeln: route<typeof kioskRouten, "/stempeln", "$post">(`${PFAD.kiosk}/stempeln`),
};

/**
 * A call of the kiosk's API with the device token, the only credential the tablet holds; a server
 * that does not answer within FRIST_MS counts as no network (S-803), as does a proxy that answers in
 * its place: the stamp then waits on the tablet
 */
export const kioskAnfrage = <T>(
  token: string,
  ziel: Route<T>,
  body?: unknown,
): Promise<Antwort<T>> =>
  mitFrist(
    anfrage(ziel, {
      ...(body === undefined ? {} : { body }),
      headers: { authorization: `Bearer ${token}` },
    }).then((antwort) =>
      vonSoll(antwort) ? antwort : { ok: false as const, status: 0, fehler: "netz" },
    ),
  );
