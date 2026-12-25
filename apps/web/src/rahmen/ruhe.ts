import { createSignal } from "solid-js";

/** How long buttons rest once the next step stands where the last one was tapped */
export const RUHE_MS = 2_000;

/**
 * Holds buttons back for a moment, so the second tap of a double tap does not press the button that
 * took the place of the first. `sofort`: resting from the start, for a view that opens under a tap.
 */
export const ruhe = (ms = RUHE_MS, sofort = false) => {
  const [ruht, setRuht] = createSignal(sofort);
  // only the last rest ends it: one that began earlier must not cut the next one short
  const letzte: { uhr?: ReturnType<typeof setTimeout> } = {};
  const enden = () => {
    clearTimeout(letzte.uhr);
    letzte.uhr = setTimeout(() => setRuht(false), ms);
  };
  if (sofort) enden();
  return {
    ruht,
    ruhen: () => {
      setRuht(true);
      enden();
    },
  };
};
