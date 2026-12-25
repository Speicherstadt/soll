import { Button, Icon } from "@soll/ui";
import { Copy } from "lucide";
import { createSignal, Show } from "solid-js";
import { m } from "../paraglide/messages.js";

/** A person's link to pass on; selecting the field or the button copies it */
export const LinkFeld = (props: { name: string; link: string }) => {
  const [kopiert, setKopiert] = createSignal(false);
  const kopieren = async () => {
    try {
      await navigator.clipboard.writeText(props.link);
      setKopiert(true);
    } catch {
      // no clipboard (an insecure origin): the link stays selectable in its field
    }
  };
  return (
    <>
      <div class="flex items-center gap-2">
        <input
          readonly
          aria-label={m.einladung_link({ name: props.name })}
          value={props.link}
          class="h-9 max-md:min-h-11 min-w-0 flex-1 rounded-md border border-border bg-muted px-2 font-mono text-[12px]"
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button
          variant="icon"
          aria-label={m.einladung_kopieren({ name: props.name })}
          onClick={kopieren}
        >
          <Icon icon={Copy} />
        </Button>
      </div>
      <Show when={kopiert()}>
        <span role="status" class="text-[12px] text-success">
          {m.einladung_kopiert()}
        </span>
      </Show>
    </>
  );
};
