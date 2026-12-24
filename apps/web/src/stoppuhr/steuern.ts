import { createSignal } from "solid-js";
import type { Antwort } from "../api.ts";
import { ruhe } from "../rahmen/ruhe.ts";
import { type StoppuhrAktionen, VERALTET } from "./quelle.ts";
import { notizAn } from "./start.ts";
import { buchungFehler } from "./text.ts";
import type { Buchung, Wahl } from "./typen.ts";

/**
 * Starting, switching and stopping with the text of a refusal. After each the buttons rest: the next
 * step stands in the place of the last one, or gets its focus, so a double tap would undo it.
 */
export const stoppuhrSteuern = (aktionen: StoppuhrAktionen) => {
  const [fehler, setFehler] = createSignal("");
  const { ruht, ruhen } = ruhe();
  const nach = async (schreiben: Promise<Antwort<unknown>>) => {
    const antwort = await schreiben;
    setFehler(antwort.ok ? "" : buchungFehler(antwort.fehler));
    // stopped on another device, or the choice is gone: another step or order shows in its place
    if (!antwort.ok && ["laeuft_nicht", ...VERALTET].includes(antwort.fehler)) ruhen();
    return antwort.ok;
  };
  const mitRuhe = async (schreiben: Promise<Antwort<unknown>>) => {
    const ok = await nach(schreiben);
    if (ok) ruhen();
    return ok;
  };
  return {
    fehler,
    /** what runs has changed, here or elsewhere: a refusal from before no longer holds */
    leeren: () => setFehler(""),
    /** a write is on its way, or the buttons rest after one */
    haelt: () => aktionen.arbeitet() || ruht(),
    nach,
    starten: (laufend: Buchung | null, wahl: Wahl, notiz: string) => {
      const buchungId = notizAn(laufend, wahl, notiz);
      return mitRuhe(
        buchungId ? aktionen.aendern(buchungId, { notiz }) : aktionen.starten(wahl, notiz),
      );
    },
    stoppen: () => mitRuhe(aktionen.stoppen()),
  };
};
