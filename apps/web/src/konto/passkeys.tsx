import { Button, Icon } from "@soll/ui";
import { Pencil, Trash2 } from "lucide";
import { createSignal, createUniqueId, For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { m } from "../paraglide/messages.js";
import { tagVon } from "../zugaenge/text.ts";
import {
  AnlegenDialog,
  EntfernenDialog,
  type Passkey,
  UmbenennenDialog,
} from "./passkeyDialoge.tsx";
import { passkeysMoeglich } from "./webauthn.ts";

const nameVon = (passkey: Passkey) => passkey.name ?? m.passkey();

/** One's passkeys, each with the day it was made, to rename or remove */
const Liste = (props: {
  passkeys: Passkey[];
  umbenennen: (passkey: Passkey) => void;
  entfernen: (passkey: Passkey) => void;
}) => (
  <ul
    aria-label={m.passkeys_titel()}
    class="divide-y divide-border rounded-lg border border-border"
  >
    <For each={props.passkeys}>
      {(passkey) => (
        <li class="flex items-center gap-2 py-2 ps-3 pe-2">
          <div class="min-w-0 flex-1">
            <p class="break-words font-medium" dir="auto">
              {nameVon(passkey)}
            </p>
            <Show when={passkey.angelegtAm}>
              {(ms) => (
                <p class="text-[12px] text-muted-foreground">
                  {m.passkey_angelegt_am({ datum: tagVon(ms()) })}
                </p>
              )}
            </Show>
          </div>
          <Button
            variant="icon"
            class="max-md:size-11"
            aria-label={m.passkey_umbenennen_knopf({ name: nameVon(passkey) })}
            onClick={() => props.umbenennen(passkey)}
          >
            <Icon icon={Pencil} />
          </Button>
          <Button
            variant="icon"
            class="max-md:size-11"
            aria-label={m.entfernen({ name: nameVon(passkey) })}
            onClick={() => props.entfernen(passkey)}
          >
            <Icon icon={Trash2} />
          </Button>
        </li>
      )}
    </For>
  </ul>
);

type Offen =
  | { art: "anlegen" }
  | { art: "umbenennen"; passkey: Passkey }
  | { art: "entfernen"; passkey: Passkey };

/**
 * One's own passkeys (#211). Where the browser cannot make one there is a sentence instead of a
 * button, but the list stays: a passkey of a lost phone can be removed from anywhere.
 */
export const Passkeys = () => {
  const abgefragt = abfrage(ressourcen.passkeys);
  const liste = () => daten(abgefragt.data)?.passkeys;
  const [offen, setOffen] = createSignal<Offen | null>(null);
  const [meldung, setMeldung] = createSignal("");
  const titel = createUniqueId();
  const oeffnen = (neu: Offen) => {
    setMeldung("");
    setOffen(neu);
  };
  const passkey = <A extends "umbenennen" | "entfernen">(art: A) => {
    const o = offen();
    return o?.art === art ? (o as { passkey: Passkey }).passkey : null;
  };
  const schliessen = () => setOffen(null);
  return (
    <section class="flex max-w-sm flex-col gap-3 border-border border-t pt-4">
      <h3 id={titel} tabindex={-1} class="font-medium outline-hidden">
        {m.passkeys_titel()}
      </h3>
      <p class="text-muted-foreground">{m.passkeys_text()}</p>
      <Loading>
        <Show when={liste()}>
          {(passkeys) => (
            <Show
              when={passkeys().length > 0}
              fallback={<p class="text-muted-foreground">{m.passkeys_leer()}</p>}
            >
              <Liste
                passkeys={passkeys()}
                umbenennen={(p) => oeffnen({ art: "umbenennen", passkey: p })}
                entfernen={(p) => oeffnen({ art: "entfernen", passkey: p })}
              />
            </Show>
          )}
        </Show>
      </Loading>
      <p role="status" class="break-words empty:-mt-3">
        {meldung()}
      </p>
      <Show
        when={passkeysMoeglich()}
        fallback={<p class="text-muted-foreground">{m.passkeys_nicht_moeglich()}</p>}
      >
        <Button
          variant="outline"
          class="self-start max-md:h-11"
          onClick={() => oeffnen({ art: "anlegen" })}
        >
          {m.passkey_anlegen()}
        </Button>
      </Show>
      <Show when={offen()?.art === "anlegen"}>
        <AnlegenDialog
          onSchliessen={schliessen}
          onAngelegt={(name) => setMeldung(m.passkey_angelegt({ name }))}
        />
      </Show>
      <Show when={passkey("umbenennen")}>
        {(p) => <UmbenennenDialog passkey={p()} name={nameVon(p())} onSchliessen={schliessen} />}
      </Show>
      <Show when={passkey("entfernen")}>
        {(p) => (
          <EntfernenDialog
            passkey={p()}
            name={nameVon(p())}
            onSchliessen={() => {
              schliessen();
              // the button that opened the dialog has gone with its row
              if (document.activeElement === document.body) document.getElementById(titel)?.focus();
            }}
            onEntfernt={(name) => setMeldung(m.passkey_entfernt({ name }))}
          />
        )}
      </Show>
    </section>
  );
};
