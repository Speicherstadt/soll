import { createEffect, createSignal, Show, untrack } from "solid-js";
import { datumLesen, datumPlatzhalter } from "./datumEingabe.ts";
import { type DatumFehler, datumAnzeigen, datumGueltig } from "./pickerDaten.ts";

export type DatumFeldProps = {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** what the browser says at the field: the form to type a day in, or the first or last day allowed */
  fehler: Record<DatumFehler, (text: string) => string>;
  onValue?: (wert: string) => void;
};

/** An existing day as YYYY-MM-DD */
export const istDatum = (wert: string) => wert !== "" && datumGueltig(wert) === "";

/**
 * What is being typed, and the values of the owner it stands for: the one before and those handed on.
 * Once cleared, until a day is typed, any: the owner may put its default, which must not get between
 * the keys.
 */
type Entwurf = { text: string; werte: (string | undefined)[] };

/**
 * The value of a date field. Every input is handed on at once, as YYYY-MM-DD or, while it is no day,
 * as typed: whatever is saved is what stands in the field. A view that loads takes only the days.
 */
export const datumWert = (
  props: DatumFeldProps,
  sprache: () => string,
  input: () => HTMLInputElement | undefined,
) => {
  const [intern, setIntern] = createSignal(untrack(() => props.value ?? props.defaultValue ?? ""));
  const [entwurf, setEntwurf] = createSignal<Entwurf | null>(null);
  const aktuell = () => (props.value !== undefined ? props.value : intern());
  const lesen = (text: string) => datumLesen(text, sprache()) ?? text;
  const pruefen = (wert: string) => {
    const art = datumGueltig(wert, props.min, props.max);
    const grenze = art === "min" ? props.min : art === "max" ? props.max : undefined;
    const text = grenze ? datumAnzeigen(grenze, sprache()) : datumPlatzhalter(sprache());
    input()?.setCustomValidity(art === "" ? "" : props.fehler[art](text));
  };

  // another day set from outside while the field has the focus replaces what was typed
  createEffect(
    () => props.value,
    (wert) => {
      setEntwurf((alt) =>
        alt && wert !== undefined && !alt.werte.includes(wert) && !alt.werte.includes("")
          ? null
          : alt,
      );
    },
  );
  createEffect(
    () => props.defaultValue,
    (standard) => {
      const el = input();
      if (el && props.value === undefined) el.defaultValue = standard ?? "";
    },
  );
  createEffect(
    () => [lesen(entwurf()?.text ?? aktuell()), props.min, props.max] as const,
    ([wert]) => pruefen(wert),
  );

  return {
    aktuell,
    lesen,
    text: () => entwurf()?.text ?? aktuell(),
    tippen: (text: string) => {
      const wert = lesen(text);
      setEntwurf((alt) => {
        const bisher = alt?.werte ?? [props.value];
        return {
          text,
          werte: [...(istDatum(wert) ? bisher.filter((w) => w !== "") : bisher), wert],
        };
      });
      pruefen(wert);
      setIntern(wert);
      props.onValue?.(wert);
      return wert;
    },
    waehlen: (tag: string) => {
      const el = input();
      setEntwurf(null);
      setIntern(tag);
      if (el) el.value = tag;
      pruefen(tag);
      props.onValue?.(tag);
    },
    /** From here on the field shows the value of its owner */
    verlassen: () => setEntwurf(null),
    zuruecksetzen: () => {
      const standard = props.defaultValue ?? "";
      const el = input();
      setEntwurf(null);
      setIntern(standard);
      if (el && props.value === undefined) el.defaultValue = standard;
    },
  };
};

/** The text input, with the day in the form of the language over it while it has no focus */
export const DatumInput = (props: {
  feld: DatumFeldProps;
  wert: ReturnType<typeof datumWert>;
  sprache: string;
  fokussiert: boolean;
  onFokus: (fokussiert: boolean) => void;
  onTippen: (text: string) => void;
  onClick: () => void;
  ref: (el: HTMLInputElement) => void;
}) => (
  <>
    <input
      ref={(el) => {
        props.ref(el);
        if (props.feld.value === undefined) el.defaultValue = props.feld.defaultValue ?? "";
      }}
      id={props.feld.id}
      name={props.feld.name}
      type="text"
      inputmode="numeric"
      autocomplete="off"
      required={props.feld.required}
      disabled={props.feld.disabled}
      placeholder={props.feld.placeholder ?? datumPlatzhalter(props.sprache)}
      value={props.wert.text()}
      dir="ltr"
      class="h-9 max-md:min-h-11 w-full rounded-md border border-control-border bg-background ps-3 pe-9 rtl:ps-9 rtl:pe-3 font-mono text-[13px] tabular-nums transition-colors hover:border-foreground/40 outline-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50"
      onInput={(e) => props.onTippen(e.currentTarget.value)}
      onFocus={() => props.onFokus(true)}
      onBlur={() => {
        props.wert.verlassen();
        props.onFokus(false);
      }}
      onClick={() => props.onClick()}
    />
    <Show when={!props.fokussiert && istDatum(props.wert.aktuell())}>
      <span
        aria-hidden="true"
        dir="ltr"
        class="pointer-events-none absolute inset-y-[3px] start-[3px] end-9 rtl:start-9 rtl:end-[3px] flex items-center rounded-sm bg-background ps-2.5 rtl:ps-0 font-mono text-[13px] text-foreground tabular-nums"
      >
        {datumAnzeigen(props.wert.aktuell(), props.sprache)}
      </span>
    </Show>
  </>
);
