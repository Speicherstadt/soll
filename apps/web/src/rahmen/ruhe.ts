import { createSignal } from "solid-js";

/** How long buttons rest once the next step stands where the last one was tapped */
export const RUHE_MS = 2_000;

/**
 * Holds buttons back for a moment, so the second tap of a double tap does not press the button that
 * took the place of the first. `sofort`: resting from the start, for a view that opens under a tap.
 */
export const ruhe = (ms = RUHE_MS, sofort = false) => {
  const [ruht, setRuht] = createSignal(sofort);
  const enden = () => {
    setTimeout(() => setRuht(false), ms);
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
