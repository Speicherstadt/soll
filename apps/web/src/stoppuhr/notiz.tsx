import { createSignal, createUniqueId, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { NotizEingabe } from "./notizEingabe.tsx";
import type { Buchung, FruehereNotiz } from "./typen.ts";

type Speichern = (buchungId: string, notiz: string) => Promise<boolean>;

const NotizFeld = (props: {
  buchungId: string;
  projektId: string | null;
  notiz: string;
  notizen: readonly FruehereNotiz[];
  onSpeichern: Speichern;
}) => {
  const id = createUniqueId();
  // the note as saved last: follows a change elsewhere (the dialog), and is set at once on saving so
  // the field does not fall back to the old note until the day has loaded again
  const [gespeichert, setGespeichert] = createSignal(() => props.notiz);
  // what is typed and not saved yet: a load that lands meanwhile does not overwrite it
  const [getippt, setGetippt] = createSignal<string | null>(null);
  // `change` comes once per committed value, on Enter or on leaving the field, so the two never
  // send the same note twice
  const speichern = async (text: string) => {
    const vorher = gespeichert();
    const bereinigt = text.trim();
    setGetippt(null);
    if (bereinigt === vorher) return;
    setGespeichert(bereinigt);
    // a refusal shows its notice, and the field shows what is saved again
    if (!(await props.onSpeichern(props.buchungId, bereinigt))) setGespeichert(vorher);
  };
  return (
    <>
      <label for={id} class="sr-only">
        {m.stoppuhr_notiz_laufend()}
      </label>
      <NotizEingabe
        id={id}
        placeholder={m.stoppuhr_notiz_laufend_platzhalter()}
        class="h-full w-full min-w-0 text-ellipsis rounded-md border border-control-border bg-background px-2 outline-hidden placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground focus-visible:outline-solid"
        value={getippt() ?? gespeichert()}
        notizen={props.notizen}
        projektId={props.projektId}
        onText={setGetippt}
        onChange={speichern}
        onWaehlen={speichern}
      />
    </>
  );
};

/**
 * The note of the running booking, changed in place: a fixed-height slot that is empty while
 * nothing runs, so the card does not move when a booking starts. The field starts anew with each
 * booking and keeps to one line, a long note is cut off.
 */
export const LaufendNotiz = (props: {
  laufend: Buchung | null;
  notizen: readonly FruehereNotiz[];
  onSpeichern: Speichern;
}) => (
  <div class="h-11 md:h-9">
    <Show when={props.laufend?.buchungId} keyed>
      {(buchungId) => (
        <NotizFeld
          buchungId={buchungId}
          projektId={props.laufend?.projektId ?? null}
          notiz={props.laufend?.notiz ?? ""}
          notizen={props.notizen}
          onSpeichern={props.onSpeichern}
        />
      )}
    </Show>
  </div>
);
