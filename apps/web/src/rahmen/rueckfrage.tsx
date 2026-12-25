import { Button, Dialog } from "@soll/ui";
import { createSignal } from "solid-js";
import { m } from "../paraglide/messages.js";

/** Asks before something that cannot be taken back: what happens then, and the button that does it */
export const Rueckfrage = (props: {
  titel: string;
  text: string;
  knopf: string;
  laeuft: boolean;
  onJa: () => void;
  onSchliessen: () => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  return (
    <Dialog
      offen={offen()}
      titel={props.titel}
      onSchliessen={props.onSchliessen}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button disabled={props.laeuft} onClick={props.onJa}>
            {props.knopf}
          </Button>
        </>
      }
    >
      <p>{props.text}</p>
    </Dialog>
  );
};
