import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { kioskRouten } from "../../../server/src/routes/kiosk.ts";

/** What the tablet keeps of its pairing (POST /api/v1/kiosk/koppeln) */
export type Kopplung = RoutenAntwort<typeof kioskRouten, "/koppeln", "$post">;

/** GET /api/v1/kiosk, with the server's key the tablet encrypts its offline queue to */
export type KioskStand = RoutenAntwort<typeof kioskRouten, "/">;

/**
 * What identifies a person: the PIN alone, the value of a QR code, a card's UID with the PIN, the
 * SUN message of an NTAG 424 DNA or the receipt the server gave for one
 */
export type Ausweis =
  | { pin: string }
  | { qr: string }
  | { karte: string; pin: string }
  | { sun: { e: string; c: string } }
  | { beleg: string };

/**
 * A person recognised and their running day (POST /api/v1/kiosk/erkennen); after a SUN message with
 * the `beleg` to stamp with, as the message itself counts only once
 */
export type Erkannt = RoutenAntwort<typeof kioskRouten, "/erkennen", "$post">;

/** POST /api/v1/kiosk/stempeln */
export type Gestempelt = RoutenAntwort<typeof kioskRouten, "/stempeln", "$post">;

/** Why the server did not recognise anyone: how many tries are left, or until when it is locked */
export type Abgelehnt = { art: "unbekannt"; rest: number } | { art: "gesperrt"; bis: number };
