import { leserFolge, mitSteuertaste, zeichenAus } from "../terminal/leser.ts";

/** Sets a list back to what it showed, as if the person had chosen it */
const zuruecksetzen = (liste: HTMLSelectElement, wert: string) => {
  if (liste.value === wert) return;
  liste.value = wert;
  liste.dispatchEvent(new Event("change", { bubbles: true }));
};

/**
 * Reads a tag with a USB reader while the dialog is open (#171), wherever the focus is; returns the
 * cleanup. Typing stays as it is, only the reader's Enter is taken away: it must not save the card
 * before the owner has checked the person. In a list the first character chooses the entry that
 * begins with it, so the list goes back to what it showed. Another field than the UID's is left alone.
 */
export const kartenleser = (uidFeld: string, onNummer: (nummer: string) => void) => {
  const beruehrt = new Map<HTMLSelectElement, string>();
  const folge = leserFolge({
    onNummer: (nummer) => {
      for (const [liste, wert] of beruehrt) zuruecksetzen(liste, wert);
      onNummer(nummer);
    },
    onHand: () => undefined,
  });
  const gedrueckt = (event: KeyboardEvent) => {
    const ziel = event.target;
    if (mitSteuertaste(event) || (ziel instanceof HTMLInputElement && ziel.name !== uidFeld))
      return;
    const zeichen = zeichenAus(event);
    if (zeichen !== null) {
      const weiter = folge.zeichen(zeichen, event.timeStamp);
      if (!weiter) beruehrt.clear();
      if (!(ziel instanceof HTMLSelectElement)) return;
      if (weiter) event.preventDefault();
      else beruehrt.set(ziel, ziel.value);
      return;
    }
    const vomLeser =
      (event.key === "Enter" && folge.enter(event.timeStamp)) ||
      (event.key === " " && folge.trenner(event.timeStamp));
    if (vomLeser) event.preventDefault();
  };
  window.addEventListener("keydown", gedrueckt);
  return () => {
    window.removeEventListener("keydown", gedrueckt);
    folge.vergessen();
  };
};
