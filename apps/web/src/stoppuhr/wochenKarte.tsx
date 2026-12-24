import { tagInBerlin } from "@soll/arbeitszeit";
import { cn } from "@soll/ui";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { tagDerZahl, wochentagKurz } from "../dienstplan/text.ts";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import type { StoppuhrTag } from "./typen.ts";
import { wochenSpanne, wocheVon } from "./woche.ts";

/**
 * The running week of a business without working time (#143): what the person booked each day and in
 * all; a tap on a day shows its bookings below. On a phone the days stand in two rows, so each
 * stays wide enough for a finger.
 */
export const WochenKarte = (props: {
  /** the stopwatch's day on screen */
  ansicht: StoppuhrTag;
  jetzt: number;
  onTag: (tag: string) => void;
}) => {
  const id = createUniqueId();
  const heute = createMemo(() => tagInBerlin(props.jetzt));
  const auswertung = abfrage(() => ressourcen.auswertung(wochenSpanne(heute())));
  const woche = () => {
    const geladen = daten(auswertung.data);
    return geladen && wocheVon(geladen, props.ansicht.nutzerId);
  };
  const laufendZaehltNoch = () =>
    woche()?.tage.some(({ tag }) => tag === props.ansicht.laufend?.tag) ?? false;
  return (
    <section aria-labelledby={id} class="flex flex-col gap-3 border-border border-t pt-4">
      <Fehler text={auswertung.data.ok ? "" : m.laden_fehler()} />
      <div class="flex items-baseline justify-between gap-3">
        <h3 id={id} class="font-semibold text-[15px]">
          {m.heute_woche()}
        </h3>
        <Show when={woche()}>
          {(aktuell) => (
            <span
              dir="ltr"
              data-testid="woche-summe"
              class="font-mono font-semibold text-[17px] tabular-nums"
            >
              {dauerText(aktuell().minuten)}
            </span>
          )}
        </Show>
      </div>
      <Show when={woche()}>
        {(aktuell) => (
          <div class="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            <For each={aktuell().tage} keyed={false}>
              {(eintrag) => (
                <button
                  type="button"
                  aria-pressed={eintrag().tag === props.ansicht.tag ? "true" : "false"}
                  class={cn(
                    "flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border border-control-border py-2 text-[13px] hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground focus-visible:outline-offset-2",
                    eintrag().tag === props.ansicht.tag &&
                      "border-foreground bg-accent font-semibold",
                  )}
                  onClick={() => props.onTag(eintrag().tag)}
                >
                  <span>{wochentagKurz(eintrag().tag)}</span>
                  <span>{tagDerZahl(eintrag().tag)}</span>
                  <span dir="ltr" class="font-mono tabular-nums">
                    {dauerText(eintrag().minuten)}
                  </span>
                </button>
              )}
            </For>
          </div>
        )}
      </Show>
      <Show when={laufendZaehltNoch()}>
        <p class="text-[12px] text-muted-foreground">{m.heute_woche_laufend()}</p>
      </Show>
    </section>
  );
};
