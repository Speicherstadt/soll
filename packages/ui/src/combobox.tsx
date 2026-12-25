import { createEffect, createMemo, createSignal, createUniqueId, For, flush, Show } from "solid-js";
import { verankert } from "./popover.tsx";
import { naechsterIndex } from "./tastatur.ts";

export type Option = { wert: string; label: string };

export type ComboboxProps = {
  label: string;
  optionen: readonly Option[];
  /** Shown when the text matches no option */
  leer: string;
  onWaehlen: (wert: string) => void;
};

export type ComboboxEingabeProps = {
  id: string;
  class: string;
  /** written to the field when it changes; in between the field keeps what is typed */
  value?: string | undefined;
  name?: string | undefined;
  placeholder?: string | undefined;
  maxlength?: number | undefined;
  onChange?: ((text: string) => void) | undefined;
  /** the name of the list, as the field's label says it */
  listenname: string;
  /** what the text typed matches; the caller filters */
  treffer: readonly Option[];
  /** Shown when nothing matches; without it the list stays closed then */
  leer?: string;
  onText: (text: string, eingabe: HTMLInputElement) => void;
  /** before an arrow opens the list: the field, or what the search depends on, may have changed since typing */
  onOeffnen?: (text: string, eingabe: HTMLInputElement) => void;
  onWaehlen: (option: Option, eingabe: HTMLInputElement) => void;
  /** Esc while the list is closed; without it the key keeps its meaning (closing a dialog) */
  onEscape?: () => void;
};

/** The options in a popover at the field, the marked one named by `aria-activedescendant` there */
const Liste = (props: {
  id: string;
  anker: string;
  name: string;
  treffer: readonly Option[];
  markiert: number;
  leer: string | undefined;
  onListe: (liste: HTMLDivElement) => void;
  onWaehlen: (option: Option) => void;
}) => (
  <div
    ref={props.onListe}
    popover="manual"
    style={{ ...verankert(props.anker), width: "anchor-size(width)" }}
    class="max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-border bg-background p-1 text-foreground shadow-lg"
  >
    {/* a listbox may own options only, so the note for no match sits next to it (axe aria-required-children) */}
    <div id={`${props.id}-liste`} role="listbox" aria-label={props.name}>
      <For each={props.treffer} keyed={(option) => option.wert}>
        {(option, index) => (
          // biome-ignore lint/a11y/useFocusableInteractive: focus stays in the field, aria-activedescendant points here (ARIA combobox pattern)
          // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard choice runs via Enter on the combobox input (ARIA combobox pattern)
          <div
            id={`${props.id}-option-${index()}`}
            role="option"
            aria-selected={props.markiert === index() ? "true" : "false"}
            class={[
              "flex min-h-11 items-center rounded-sm px-2 py-1.5 hover:bg-accent md:min-h-8",
              { "bg-accent outline-1 outline-control-border": props.markiert === index() },
            ]}
            onMouseDown={(event) => {
              // keep focus in the field on mouse and touch taps so blur does not close the list before click
              event.preventDefault();
            }}
            onClick={() => props.onWaehlen(option())}
          >
            <span class="line-clamp-2 min-w-0 wrap-anywhere">{option().label}</span>
          </div>
        )}
      </For>
    </div>
    <Show when={props.treffer.length === 0 && props.leer}>
      <p class="px-2 py-1.5 text-muted-foreground">{props.leer}</p>
    </Show>
  </div>
);

/**
 * The field and the list of a combobox, for a caller with its own label and its own search: role
 * combobox with aria-activedescendant, so focus stays in the field while the arrows move through the
 * list; Enter chooses what is marked and else does what it does in any field, Esc closes the list
 * (ARIA Authoring Practices, combobox with list autocomplete).
 */
export const ComboboxEingabe = (props: ComboboxEingabeProps) => {
  const anker = () => `--combobox-${props.id}`;
  const [offen, setOffen] = createSignal(false);
  const [markiert, setMarkiert] = createSignal(-1);
  let liste: HTMLDivElement | undefined;
  const [eingabe, setEingabe] = createSignal<HTMLInputElement | null>(null);
  const sichtbar = createMemo(
    () => offen() && (props.treffer.length > 0 || props.leer !== undefined),
  );
  // written on a change only: as an attribute it is written again with every other attribute of the
  // field, which would undo what is typed into a field without a value of its own
  createEffect(
    () => ({ feld: eingabe(), wert: props.value }),
    ({ feld, wert }) => {
      if (feld && wert !== undefined) feld.value = wert;
    },
  );
  createEffect(sichtbar, (auf) => {
    if (auf !== liste?.matches(":popover-open")) liste?.togglePopover(auf);
  });
  // the focus stays in the field, so the browser does not scroll the list by itself
  createEffect(markiert, (index) => {
    liste?.querySelectorAll('[role="option"]')[index]?.scrollIntoView({ block: "nearest" });
  });
  const oeffnen = (auf: boolean) => {
    setOffen(auf);
    setMarkiert(-1);
  };
  const waehlen = (option: Option) => {
    oeffnen(false);
    const feld = eingabe();
    if (feld) props.onWaehlen(option, feld);
  };
  const taste = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      if (!sichtbar() && !props.onEscape) return;
      event.preventDefault();
      if (sichtbar()) oeffnen(false);
      else props.onEscape?.();
      return;
    }
    if (event.key === "Enter") {
      const option = sichtbar() ? props.treffer[markiert()] : undefined;
      if (option) event.preventDefault();
      if (option) waehlen(option);
      else oeffnen(false);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const feld = eingabe();
    if (feld && props.onOeffnen && !sichtbar()) {
      props.onOeffnen(feld.value, feld);
      // the matches read below are the new ones
      flush();
    }
    setOffen(true);
    const ziel = naechsterIndex(event.key, markiert(), props.treffer.length, "vertikal");
    if (ziel !== undefined) setMarkiert(ziel);
  };
  return (
    <>
      <input
        autocomplete="off"
        id={props.id}
        class={props.class}
        name={props.name}
        placeholder={props.placeholder}
        maxlength={props.maxlength}
        ref={setEingabe}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={sichtbar() ? "true" : "false"}
        aria-controls={`${props.id}-liste`}
        aria-activedescendant={
          sichtbar() && markiert() >= 0 ? `${props.id}-option-${markiert()}` : undefined
        }
        style={{ "anchor-name": anker() }}
        onInput={(event) => {
          props.onText(event.currentTarget.value, event.currentTarget);
          oeffnen(true);
        }}
        onChange={(event) => props.onChange?.(event.currentTarget.value)}
        onBlur={() => oeffnen(false)}
        onKeyDown={taste}
      />
      <Liste
        id={props.id}
        anker={anker()}
        name={props.listenname}
        treffer={props.treffer}
        markiert={markiert()}
        leer={props.leer}
        onListe={(el) => {
          liste = el;
        }}
        onWaehlen={waehlen}
      />
    </>
  );
};

/** A field that filters a list as you type and keeps the option chosen */
export const Combobox = (props: ComboboxProps) => {
  const id = createUniqueId();
  const [text, setText] = createSignal("");
  const treffer = createMemo(() =>
    props.optionen.filter((option) =>
      option.label.toLocaleLowerCase().includes(text().toLocaleLowerCase()),
    ),
  );
  return (
    <div class="flex flex-col gap-1.5">
      <label for={id} class="font-medium">
        {props.label}
      </label>
      <ComboboxEingabe
        id={id}
        listenname={props.label}
        treffer={treffer()}
        leer={props.leer}
        value={text()}
        class="h-9 max-md:min-h-11 rounded-md border border-control-border bg-background px-3 outline-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-foreground"
        onText={setText}
        onEscape={() => setText("")}
        onWaehlen={(option) => {
          setText(option.label);
          props.onWaehlen(option.wert);
        }}
      />
    </div>
  );
};
