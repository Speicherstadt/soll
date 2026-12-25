import { Button, Dialog } from "@soll/ui";
import { createSignal } from "solid-js";
import type { Antwort } from "../api.ts";
import { m } from "../paraglide/messages.js";

/** Whether something is gone as asked: taken away now, or already, in another tab or by a first tap */
export const istWeg = (antwort: Antwort<unknown>): boolean =>
  antwort.ok || antwort.fehler === "unbekannt";

/** To the heading, if the focus is nowhere: on the body, or still in a dialog that has closed */
const fokusHolen = (ueberschrift: string) => {
  const aktiv = document.activeElement;
  if (aktiv === document.body || aktiv?.closest("dialog:not([open])"))
    document.getElementById(ueberschrift)?.focus();
};

/**
 * Asks before something that cannot be taken back: what happens then, and the button that does it.
 * After the answer it closes itself, so the browser puts the focus back; `ueberschrift` is the id of
 * a heading that takes it when the button that asked has gone with its row.
 */
export const Rueckfrage = (props: {
  titel: string;
  text: string;
  knopf: string;
  ueberschrift: string;
  /** a write of the page is on its way, also one whose question was closed meanwhile */
  laeuft: boolean;
  onJa: () => Promise<unknown>;
  onSchliessen: () => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  // let: a signal is written later than the second click of a double click comes
  let gesendet = false;
  const ja = async () => {
    if (gesendet) return;
    gesendet = true;
    const { ueberschrift } = props;
    try {
      await props.onJa();
    } finally {
      setOffen(false);
      // closed with Esc meanwhile, so the row went only now, and its button with it
      fokusHolen(ueberschrift);
    }
  };
  return (
    <Dialog
      offen={offen()}
      titel={props.titel}
      onSchliessen={() => {
        const { ueberschrift } = props;
        props.onSchliessen();
        fokusHolen(ueberschrift);
      }}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button disabled={props.laeuft} onClick={() => void ja()}>
            {props.knopf}
          </Button>
        </>
      }
    >
      <p>{props.text}</p>
    </Dialog>
  );
};
