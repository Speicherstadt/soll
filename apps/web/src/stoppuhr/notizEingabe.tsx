import { ComboboxEingabe } from "@soll/ui";
import { createMemo, createSignal } from "solid-js";
import { m } from "../paraglide/messages.js";
import type { FruehereNotiz } from "./typen.ts";
import { notizVorschlaege } from "./vorschlaege.ts";

/** The order chosen in the form around the field (auswahl.tsx) */
const auftragImFormular = (eingabe: HTMLInputElement): string | null => {
  const auftrag = eingabe.form?.elements.namedItem("projekt");
  return auftrag instanceof HTMLSelectElement ? auftrag.value || null : null;
};

/**
 * The field of a note, which proposes the person's earlier ones while typing (#195). A choice fills
 * the text only: order and activity stay, and free text is always possible.
 */
export const NotizEingabe = (props: {
  id: string;
  class: string;
  name?: string;
  placeholder?: string;
  value?: string;
  notizen: readonly FruehereNotiz[];
  /** the order of the booking the note is on; without it the one chosen in the form counts */
  projektId?: string | null;
  onText?: (text: string) => void;
  onChange?: (text: string) => void;
  /** after a choice, which the browser does not report as a change */
  onWaehlen?: (text: string) => void;
}) => {
  const [getippt, setGetippt] = createSignal<{ text: string; projektId: string | null }>({
    text: "",
    projektId: null,
  });
  const treffer = createMemo(() =>
    notizVorschlaege(props.notizen, getippt().projektId, getippt().text).map((notiz) => ({
      wert: notiz,
      label: notiz,
    })),
  );
  const suchen = (text: string, eingabe: HTMLInputElement) =>
    setGetippt({
      text,
      projektId: props.projektId === undefined ? auftragImFormular(eingabe) : props.projektId,
    });
  return (
    <ComboboxEingabe
      id={props.id}
      listenname={m.stoppuhr_notiz_vorschlaege()}
      treffer={treffer()}
      class={props.class}
      name={props.name}
      placeholder={props.placeholder}
      value={props.value}
      maxlength={500}
      onText={(text, eingabe) => {
        suchen(text, eingabe);
        props.onText?.(text);
      }}
      onOeffnen={suchen}
      onChange={props.onChange}
      onWaehlen={({ wert }, eingabe) => {
        eingabe.value = wert;
        setGetippt({ text: "", projektId: null });
        props.onWaehlen?.(wert);
      }}
    />
  );
};
