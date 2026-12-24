import { onSettled } from "solid-js";

/** Keeps outside-click, Esc, and form-reset listeners for a popover-based picker */
export const pickerEreignisse = (
  offen: () => boolean,
  schliessen: () => void,
  huelle: () => HTMLDivElement | undefined,
  input: () => HTMLInputElement | undefined,
  beiReset: () => void,
) => {
  onSettled(() => {
    const beiKlick = (e: PointerEvent) => {
      if (offen() && huelle() && !huelle()?.contains(e.target as Node)) schliessen();
    };
    const beiEsc = (e: KeyboardEvent) => {
      if (!offen() || e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      schliessen();
      input()?.focus();
    };
    document.addEventListener("pointerdown", beiKlick);
    document.addEventListener("keydown", beiEsc, true);
    const formular = input()?.form;
    formular?.addEventListener("reset", beiReset);
    return () => {
      document.removeEventListener("pointerdown", beiKlick);
      document.removeEventListener("keydown", beiEsc, true);
      formular?.removeEventListener("reset", beiReset);
    };
  });
};
