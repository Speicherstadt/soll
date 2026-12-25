import { type Taste, tasteAus } from "./eingabe.ts";

/*
 * USB readers that type a tag's number like a keyboard, the usual kind for 125 kHz tags (EM4100,
 * #171). Nothing in a key event says who typed it, only the interval between two characters does:
 * onScan.js expects 30 ms on average from a scanner (`avgTimeByChar`), while nobody among 168,000
 * people typed faster than 60 ms on average (Dhakal et al., "Observations on Typing from 136 Million
 * Keystrokes", CHI 2018: "a lower bound of about 60 ms").
 */

/** Two characters at most this far apart belong to one run */
const ABSTAND_MS = 50;
/**
 * After this silence a run is over, also without Enter. Until then its characters are held back, so
 * a digit typed by hand shows this late: a tenth of a second still feels immediate
 */
export const RUHE_MS = 100;
/**
 * A run this long comes from a reader; a shorter one can be fingers rolling over the keys. The server
 * takes no shorter number either (apps/server, modules/terminal/geheimnis.ts, `uidNormalisieren`)
 */
const NUMMER_MIN = 6;
/** What the server takes at most (apps/server, routes/kiosk.ts); a QR code from a hand scanner is longer */
const NUMMER_MAX = 40;

type Folge = { zeichen: string; zuletzt: number };
const LEER: Folge = { zeichen: "", zuletzt: Number.NEGATIVE_INFINITY };

/**
 * Gathers characters into runs and says who typed each: a reader (`onNummer`) or a person
 * (`onHand`). Nothing gets out before that is clear.
 */
export const leserFolge = (deps: {
  onNummer: (nummer: string) => void;
  onHand: (zeichen: string) => void;
}) => {
  const stand = {
    folge: LEER,
    uhr: undefined as ReturnType<typeof setTimeout> | undefined,
    /** When the reader pressed its last key, until somebody types again */
    leser: Number.NEGATIVE_INFINITY,
  };
  const vergessen = () => {
    clearTimeout(stand.uhr);
    stand.folge = LEER;
  };
  /** Ends the run, by a key at `zeit` or by silence; true if a reader typed it */
  const abschliessen = (zeit = stand.folge.zuletzt): boolean => {
    const { zeichen } = stand.folge;
    vergessen();
    if (zeichen.length < NUMMER_MIN) {
      if (zeichen) deps.onHand(zeichen);
      return false;
    }
    stand.leser = zeit;
    if (zeichen.length <= NUMMER_MAX) deps.onNummer(zeichen);
    return true;
  };
  const fortsetzen = (folge: Folge) => {
    clearTimeout(stand.uhr);
    stand.folge = folge;
    stand.uhr = setTimeout(() => abschliessen(), RUHE_MS);
  };
  /** One more character at `zeit` in ms; true if it goes on with the run */
  const zeichen = (neu: string, zeit: number): boolean => {
    const weiter = zeit - stand.folge.zuletzt <= ABSTAND_MS;
    if (!weiter) abschliessen();
    stand.leser = Number.NEGATIVE_INFINITY;
    fortsetzen({ zeichen: stand.folge.zeichen + neu, zuletzt: zeit });
    return weiter;
  };
  /**
   * A space or an Enter at `zeit`, which is no part of the number: true if it comes from the reader,
   * between two characters (the run goes on) or right behind the last. It must press no button then
   */
  const trenner = (zeit: number): boolean => {
    if (stand.folge.zeichen && zeit - stand.folge.zuletzt <= ABSTAND_MS) {
      fortsetzen({ ...stand.folge, zuletzt: zeit });
      return true;
    }
    if (zeit - stand.leser > ABSTAND_MS) return false;
    stand.leser = zeit;
    return true;
  };
  /** An Enter at `zeit`: ends the run; true if it is the reader's, also a second one */
  const enter = (zeit: number): boolean => abschliessen(zeit) || trenner(zeit);
  return { zeichen, abschliessen, trenner, enter, vergessen };
};

/**
 * The character a key types, or null: not for shortcuts, for a key held down (it repeats about every
 * 30 ms, as fast as a reader) and for the space bar, which presses buttons
 */
export const zeichenAus = (event: KeyboardEvent): string | null =>
  event.key.length === 1 && event.key !== " " && !event.repeat ? event.key : null;

export const mitSteuertaste = (event: KeyboardEvent): boolean =>
  event.ctrlKey || event.altKey || event.metaKey;

const knopfImFokus = (): HTMLElement | null =>
  document.activeElement?.closest<HTMLElement>("button") ?? null;

/**
 * The kiosk's keyboard: a tag from a reader goes to `onNummer` in every view, so its Enter never
 * presses a button, and what a person types goes to the number pad while it shows (`hoeren`).
 */
export const kioskTastatur = (onNummer: (nummer: string) => void) => {
  const ziffernfelder = new Set<(taste: Taste) => void>();
  const weitergeben = (taste: Taste) => {
    if (ziffernfelder.size === 0) return;
    // a pad button pressed before keeps the focus: the Enter after the digits confirms the PIN
    knopfImFokus()?.blur();
    for (const ziffernfeld of ziffernfelder) ziffernfeld(taste);
  };
  const folge = leserFolge({
    onNummer,
    onHand: (zeichen) => {
      for (const eines of zeichen) {
        const taste = tasteAus(eines);
        if (taste) weitergeben(taste);
      }
    },
  });
  const gedrueckt = (event: KeyboardEvent) => {
    if (mitSteuertaste(event) || document.activeElement?.closest("input")) return;
    const zeichen = zeichenAus(event);
    if (zeichen !== null) {
      event.preventDefault();
      folge.zeichen(zeichen, event.timeStamp);
      return;
    }
    if (event.key === " " && folge.trenner(event.timeStamp)) return event.preventDefault();
    const taste = tasteAus(event.key);
    if (!taste) return;
    const vomLeser = taste.art === "ok" ? folge.enter(event.timeStamp) : folge.abschliessen();
    if (taste.art === "ok" && !vomLeser && knopfImFokus()) return;
    event.preventDefault();
    if (!vomLeser) weitergeben(taste);
  };
  return {
    /** Listens until the returned cleanup */
    starten: () => {
      window.addEventListener("keydown", gedrueckt);
      return () => {
        window.removeEventListener("keydown", gedrueckt);
        folge.vergessen();
      };
    },
    /** The number pad takes what a person types until the returned cleanup */
    hoeren: (ziffernfeld: (taste: Taste) => void) => {
      ziffernfelder.add(ziffernfeld);
      return () => {
        ziffernfelder.delete(ziffernfeld);
      };
    },
  };
};
