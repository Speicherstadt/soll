import { onSettled } from "solid-js";

/** Keeps the listeners of a date field outside of it: clicks elsewhere, Esc, reset and FormData */
export const pickerEreignisse = ({
  offen,
  schliessen,
  huelle,
  input,
  beiReset,
  lesen,
}: {
  offen: () => boolean;
  schliessen: () => void;
  huelle: () => HTMLDivElement | undefined;
  input: () => HTMLInputElement | undefined;
  beiReset: () => void;
  /** what the form reads for the text in the field, also while it still has the focus */
  lesen: (text: string) => string;
}) => {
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
    const beiFormData = ({ formData }: FormDataEvent) => {
      const feld = input();
      if (feld?.name && formData.has(feld.name)) formData.set(feld.name, lesen(feld.value));
    };
    document.addEventListener("pointerdown", beiKlick);
    document.addEventListener("keydown", beiEsc, true);
    const formular = input()?.form;
    formular?.addEventListener("reset", beiReset);
    formular?.addEventListener("formdata", beiFormData);
    return () => {
      document.removeEventListener("pointerdown", beiKlick);
      document.removeEventListener("keydown", beiEsc, true);
      formular?.removeEventListener("reset", beiReset);
      formular?.removeEventListener("formdata", beiFormData);
    };
  });
};
