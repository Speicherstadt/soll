import type { Stempelart } from "@soll/arbeitszeit";
import { type Antwort, vonSoll } from "../../api.ts";
import { entkoppelt } from "../meldung.ts";
import type { Ausweis } from "../typen.ts";

/**
 * The offline queue of a tablet terminal (S-803), as data: what an entry holds, what goes to the
 * server, what an answer means. The effects live in dienst.ts, the storage in ablage.ts.
 */

/** An entry of the queue: numbered per terminal, the credential only encrypted, signed */
export type KioskEintrag = {
  terminalId: string;
  nummer: number;
  art: Stempelart;
  geraetZeitpunkt: number;
  /** the credential, encrypted to the server's key (`ausweisVerschluesseln`) */
  ausweis: string;
  signatur: string;
};

/**
 * What may wait in the queue: every credential but the server's receipt after a SUN message, which
 * holds only 20 seconds (docs/plan.md, "Beleg nach der SUN-Nachricht")
 */
export type OfflineAusweis = Exclude<Ausweis, { beleg: string }>;

export const offlineAusweis = (ausweis: Ausweis): OfflineAusweis | null =>
  "beleg" in ausweis ? null : ausweis;

/**
 * After /erkennen went unanswered, where the queue is ready: a SUN message asks for a new tap, as
 * the server may already have taken its read counter and would refuse it from the queue as a
 * replay; any other credential waits. Without a ready queue a new tap would not help: the kiosk says
 * it has no network (review of S-803, rounds 3 and 4)
 */
export const nachErkennenOhneAntwort = (
  ausweis: Ausweis,
  bereit: boolean,
): "nochmal" | "warteschlange" | "meldung" => {
  if (!bereit || !offlineAusweis(ausweis)) return "meldung";
  return "sun" in ausweis ? "nochmal" : "warteschlange";
};

/**
 * After /stempeln went unanswered: a PIN, QR code or card with PIN waits in the ready queue (the
 * server takes a live stamp of the same tap as the entry's, "Derselbe Tipp mit und ohne Netz"); the
 * receipt after a SUN message cannot wait, and the stamp may be on the server, so the person is
 * told; else the kiosk says it has no network
 */
export const nachStempelnOhneAntwort = (
  ausweis: Ausweis,
  bereit: boolean,
): "warteschlange" | "unklar" | "meldung" => {
  if ("beleg" in ausweis) return "unklar";
  return bereit ? "warteschlange" : "meldung";
};

/**
 * Whether a SUN message goes straight into the queue without asking the server: while the kiosk
 * knows it has no network, so the message never reaches the server before its entry does
 */
export const direktInWarteschlange = (
  ausweis: Ausweis,
  lage: { ohneNetz: boolean; bereit: boolean },
): boolean => "sun" in ausweis && lage.ohneNetz && lage.bereit;

/** The entries in the order they were stamped */
export const nachNummer = (eintraege: readonly KioskEintrag[]): KioskEintrag[] =>
  [...eintraege].sort((a, b) => a.nummer - b.nummer);

/** The body of POST /api/v1/kiosk/offline, with the time of sending by the tablet's clock */
export const koerperFuer = (eintrag: KioskEintrag, gesendetAm: number) => ({
  nummer: eintrag.nummer,
  art: eintrag.art,
  geraetZeitpunkt: eintrag.geraetZeitpunkt,
  gesendetAm,
  ausweis: eintrag.ausweis,
  signatur: eintrag.signatur,
});

/**
 * What an answer means for an entry: taken (2xx, the same entry again too); try later (no network,
 * the server failing, the terminal locked or its module off, its key not yet registered); refused
 * for good (the server kept it with its reason, or the entry is wrong: it leaves the tablet, the
 * owner sees the refusal or the gap); or the terminal is revoked and sends nothing more. What a
 * proxy in front of the server answers never decides over an entry: try later.
 */
export const folge = (
  antwort: Antwort<unknown>,
): "uebertragen" | "spaeter" | "abgelehnt" | "entkoppelt" => {
  if (!vonSoll(antwort)) return "spaeter";
  if (antwort.ok) return "uebertragen";
  if (entkoppelt(antwort)) return "entkoppelt";
  if ([401, 403, 408, 423, 429].includes(antwort.status) || antwort.status >= 500) return "spaeter";
  if (antwort.status === 409 && antwort.fehler === "schluessel_fehlt") return "spaeter";
  return "abgelehnt";
};
