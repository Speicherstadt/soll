import { For, Show } from "solid-js";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import type { Auslastung, Gebucht } from "./typen.ts";

type Teil<W> = { name: () => string; minuten: (werte: W) => number; farbe: string };

/**
 * The parts of the booked time, in a fixed order and color: billable darkest, then internal; the
 * legend names each with its time, so no part is told by color alone
 */
const GEBUCHT: readonly Teil<Gebucht | Auslastung>[] = [
  { name: m.auslastung_abrechenbar, minuten: (a) => a.abrechenbarMinuten, farbe: "bg-primary" },
  { name: m.auslastung_intern, minuten: (a) => a.internMinuten, farbe: "bg-muted-foreground" },
];

/** The parts of the stamped time: the booked ones, then not booked as the quietest */
const ANWESEND: readonly Teil<Auslastung>[] = [
  ...GEBUCHT,
  { name: m.auslastung_ohne_buchung, minuten: (a) => a.ohneBuchungMinuten, farbe: "bg-border" },
];

export const prozentText = (prozent: number | null): string =>
  prozent === null ? "–" : m.auslastung_prozent({ prozent: String(prozent) });

/**
 * A month's whole with its share billable as the headline, one bar of its parts (widths as whole
 * minutes through flex-grow, no fractions), the legend with times and what the words mean
 */
const Werte = <W extends { abrechenbarProzent: number | null }>(props: {
  name: string;
  minuten: number;
  werte: W;
  teile: readonly Teil<W>[];
  erklaerung: string;
}) => (
  <div class="flex flex-col gap-3">
    <dl class="flex flex-wrap gap-x-8 gap-y-2">
      <div class="flex flex-col">
        <dt class="text-[12px] text-muted-foreground">{props.name}</dt>
        <dd class="font-mono font-semibold text-[22px] tabular-nums">{dauerText(props.minuten)}</dd>
      </div>
      <div class="flex flex-col">
        <dt class="text-[12px] text-muted-foreground">{m.auslastung_anteil()}</dt>
        <dd class="font-semibold text-[22px] tabular-nums">
          {prozentText(props.werte.abrechenbarProzent)}
        </dd>
      </div>
    </dl>
    <Show when={props.teile.some((teil) => teil.minuten(props.werte) > 0)}>
      <div aria-hidden="true" class="flex h-3 w-full gap-0.5 overflow-hidden rounded-sm">
        <For each={props.teile}>
          {(teil) => (
            <span
              class={`${teil.farbe} h-full first:rounded-s-sm last:rounded-e-sm`}
              style={{ "flex-grow": teil.minuten(props.werte), "flex-basis": "0" }}
            />
          )}
        </For>
      </div>
    </Show>
    <dl class="flex flex-wrap gap-x-6 gap-y-1.5">
      <For each={props.teile}>
        {(teil) => (
          <div class="flex items-center gap-2">
            <span aria-hidden="true" class={`${teil.farbe} size-2.5 rounded-sm`} />
            <dt class="text-muted-foreground">{teil.name()}</dt>
            <dd class="font-mono tabular-nums">{dauerText(teil.minuten(props.werte))}</dd>
          </div>
        )}
      </For>
    </dl>
    <p class="text-[12px] text-muted-foreground">{props.erklaerung}</p>
  </div>
);

/** A month's utilisation (S-604): the stamped time and what of it is booked */
export const AuslastungWerte = (props: { werte: Auslastung }) => (
  <Werte
    name={m.auslastung_anwesend()}
    minuten={props.werte.anwesendMinuten}
    werte={props.werte}
    teile={ANWESEND}
    erklaerung={m.auslastung_erklaerung()}
  />
);

/** A month's booked time where no working time is recorded (#146) */
export const GebuchtWerte = (props: { werte: Gebucht }) => (
  <Werte
    name={m.auslastung_gebucht()}
    minuten={props.werte.gebuchtMinuten}
    werte={props.werte}
    teile={GEBUCHT}
    erklaerung={m.auslastung_gebucht_erklaerung()}
  />
);
