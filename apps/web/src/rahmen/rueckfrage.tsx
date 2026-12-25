import { Button, Dialog } from "@soll/ui";
import { createSignal } from "solid-js";
import { m } from "../paraglide/messages.js";

/** Whether the focus is nowhere on the page: on the body, or still in the dialog that just closed */
const fokusVerloren = () =>
  document.activeElement === document.body ||
  document.activeElement?.closest("dialog:not([open])") != null;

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
  onJa: () => Promise<unknown>;
  onSchliessen: () => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  const [laeuft, setLaeuft] = createSignal(false);
  // let: the signal is written later than the second click of a double click comes
  let gesendet = false;
  const ja = async () => {
    if (gesendet) return;
    gesendet = true;
    setLaeuft(true);
    try {
      await props.onJa();
    } finally {
      setLaeuft(false);
      setOffen(false);
    }
  };
  return (
    <Dialog
      offen={offen()}
      titel={props.titel}
      onSchliessen={() => {
        const { ueberschrift } = props;
        props.onSchliessen();
        if (fokusVerloren()) document.getElementById(ueberschrift)?.focus();
      }}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button disabled={laeuft()} onClick={() => void ja()}>
            {props.knopf}
          </Button>
        </>
      }
    >
      <p>{props.text}</p>
    </Dialog>
  );
};
