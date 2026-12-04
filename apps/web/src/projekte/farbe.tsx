import { PROJEKT_FARBEN, type ProjektFarbe } from "@soll/arbeitszeit";
import { For, Show } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import type { Projekt } from "./typen.ts";

/** One shade per color, at least 3:1 against the surface in light and dark (#156) */
const PUNKT: Record<ProjektFarbe, string> = {
  blau: "bg-blue-500",
  tuerkis: "bg-teal-600",
  gruen: "bg-lime-600",
  indigo: "bg-indigo-500",
  violett: "bg-violet-500",
  pink: "bg-pink-600",
  orange: "bg-orange-600",
  grau: "bg-stone-500",
};

const NAME: Record<ProjektFarbe, () => string> = {
  blau: m.farbe_blau,
  tuerkis: m.farbe_tuerkis,
  gruen: m.farbe_gruen,
  indigo: m.farbe_indigo,
  violett: m.farbe_violett,
  pink: m.farbe_pink,
  orange: m.farbe_orange,
  grau: m.farbe_grau,
};

/** The color of a booking's order, or null for none and for internal time */
export const farbeVon = (projekte: readonly Projekt[], projektId: string | null) =>
  projekte.find((projekt) => projekt.projektId === projektId)?.farbe ?? null;

/** The dot of an order's color beside its name; nothing without a color, as before */
export const FarbPunkt = (props: { farbe: ProjektFarbe | null | undefined }) => (
  <Show when={props.farbe}>
    {(farbe) => (
      <span
        aria-hidden="true"
        class={`inline-block size-2.5 shrink-0 rounded-full ${PUNKT[farbe()]}`}
      />
    )}
  </Show>
);

/** The palette as a select, the color named in words; empty is none */
export const FarbWahl = (props: {
  id?: string;
  name?: string;
  label?: string;
  wert?: ProjektFarbe | null;
  onChange?: (farbe: ProjektFarbe | null) => void;
}) => (
  <select
    id={props.id}
    name={props.name}
    aria-label={props.label}
    class={feld}
    onChange={(event) =>
      props.onChange?.((event.currentTarget.value || null) as ProjektFarbe | null)
    }
  >
    <option value="" selected={!props.wert}>
      {m.auftrag_farbe_keine()}
    </option>
    <For each={PROJEKT_FARBEN}>
      {(farbe) => (
        <option value={farbe} selected={props.wert === farbe}>
          {NAME[farbe]()}
        </option>
      )}
    </For>
  </select>
);
