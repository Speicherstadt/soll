import { buchungsMinuten } from "@soll/arbeitszeit";
import { Button, Icon } from "@soll/ui";
import { Play, Square } from "lucide";
import { For, Show } from "solid-js";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { taetigkeitName } from "../projekte/werte.ts";
import { uhrzeitText } from "../zeiten/text.ts";
import { Auswahl, wahlAus } from "./auswahl.tsx";
import type { StoppuhrQuelle } from "./quelle.ts";
import { buchbar, projektText, wahlText } from "./text.ts";
import type { Buchung, Wahl } from "./typen.ts";
import { zuletztGruppen } from "./zuletzt.ts";

/**
 * Fixed-height stopwatch hero card: identical layout in idle and running states so starting or
 * stopping never shifts the page below (0px CLS).
 */
export const LaufendKarte = (props: {
  quelle: StoppuhrQuelle;
  laufend: Buchung | null;
  gebuchtMinuten: number;
  gestempeltMinuten: number | null;
  summe: string;
  arbeitet: boolean;
  onStoppen: () => void;
}) => {
  const dauer = () =>
    props.laufend
      ? dauerText(buchungsMinuten(props.laufend.beginn, null, props.quelle.jetzt()))
      : "0:00";
  const beschreibung = () =>
    props.laufend
      ? wahlText(props.quelle.projekte(), props.quelle.taetigkeiten(), props.laufend)
      : "\u00A0";
  const anteil = () => {
    const ziel = props.gestempeltMinuten ?? 0;
    if (ziel <= 0) return 0;
    return Math.min(100, Math.round((props.gebuchtMinuten / ziel) * 100));
  };

  return (
    <div class="flex flex-col gap-3">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex min-w-0 flex-col gap-1.5">
          <div class="inline-flex w-fit items-center gap-2 rounded-full bg-muted px-2.5 py-1 text-[13px]">
            <span
              aria-hidden="true"
              class={`size-2 rounded-full ${props.laufend ? "bg-success" : "bg-muted-foreground/50"}`}
            />
            <Show
              when={props.laufend}
              fallback={<span class="text-muted-foreground">{m.stoppuhr_steht()}</span>}
            >
              {(laufend) => (
                <span data-testid="stoppuhr-laufend">
                  {m.stoppuhr_laeuft({ uhrzeit: uhrzeitText(laufend().beginn) })}
                </span>
              )}
            </Show>
          </div>
          <p
            class={`font-mono font-semibold text-[42px] tabular-nums leading-none tracking-tight ${
              props.laufend ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {dauer()}
          </p>
          <p class="truncate font-medium text-[13px] text-muted-foreground leading-5">
            {beschreibung()}
          </p>
        </div>
        <Button
          variant="outline"
          class="h-11 w-full shrink-0 sm:w-auto sm:px-5"
          disabled={!props.laufend || props.arbeitet}
          onClick={() => props.onStoppen()}
        >
          <Icon icon={Square} size={16} />
          {m.stoppuhr_stoppen()}
        </Button>
      </div>
      <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          class="h-full rounded-full bg-foreground/80 transition-[width] duration-300"
          style={{ width: `${anteil()}%` }}
        />
      </div>
      <div class="flex items-center justify-between border-border border-t pt-2.5 text-[13px] text-muted-foreground">
        <span class="font-mono tabular-nums">{props.summe}</span>
        <Show when={props.gestempeltMinuten !== null && props.gestempeltMinuten > 0}>
          <span class="font-mono font-medium text-foreground tabular-nums">{`${anteil()} %`}</span>
        </Show>
      </div>
    </div>
  );
};

const gleich = (a: Wahl, b: Wahl | null) =>
  b !== null && a.projektId === b.projektId && a.taetigkeitId === b.taetigkeitId;

/**
 * The switch in one tap: an inline single-row form in a subtle surface strip followed by the recent
 * choices, one row per order with its activities beside it, so the list stays short.
 */
export const Wechsel = (props: {
  quelle: StoppuhrQuelle;
  zuletzt: Wahl[];
  laufend: Buchung | null;
  arbeitet: boolean;
  onStarten: (wahl: Wahl) => void;
}) => {
  const gruppen = () =>
    zuletztGruppen(
      props.zuletzt.filter((wahl) =>
        buchbar(props.quelle.projekte(), props.quelle.taetigkeiten(), wahl),
      ),
    );
  const taetigkeit = (taetigkeitId: string) => {
    const gefunden = props.quelle.taetigkeiten().find((t) => t.taetigkeitId === taetigkeitId);
    return gefunden ? taetigkeitName(gefunden) : "";
  };
  const name = (wahl: Wahl) => wahlText(props.quelle.projekte(), props.quelle.taetigkeiten(), wahl);
  return (
    <div class="flex flex-col gap-3">
      <form
        aria-label={m.stoppuhr_neu()}
        class="grid grid-cols-1 gap-3 rounded-lg bg-muted/25 p-3.5 sm:grid-cols-2 sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          props.onStarten(wahlAus(new FormData(event.currentTarget)));
        }}
      >
        <Auswahl projekte={props.quelle.projekte()} taetigkeiten={props.quelle.taetigkeiten()} />
        <Button
          type="submit"
          variant="outline"
          class="min-h-11 w-full sm:col-span-2 sm:w-auto sm:justify-self-end sm:px-4 md:h-9 md:min-h-9"
          disabled={props.arbeitet}
        >
          <Icon icon={Play} size={15} />
          {props.laufend ? m.stoppuhr_wechseln() : m.stoppuhr_starten()}
        </Button>
      </form>
      <Show when={gruppen().length > 0}>
        <div class="flex flex-col gap-1">
          <span class="font-medium text-[12px] text-muted-foreground">{m.stoppuhr_zuletzt()}</span>
          <ul class="flex flex-col divide-y divide-border">
            <For each={gruppen()}>
              {(gruppe) => (
                <li class="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1.5">
                  <span class="min-w-0 flex-1 basis-32 truncate font-medium text-[13px]">
                    {projektText(props.quelle.projekte(), gruppe.projektId)}
                  </span>
                  <div class="flex flex-wrap gap-1.5">
                    <For each={gruppe.taetigkeitIds}>
                      {(taetigkeitId) => {
                        const wahl: Wahl = { projektId: gruppe.projektId, taetigkeitId };
                        return (
                          <Button
                            variant="outline"
                            class="min-h-11 px-3 text-[13px] aria-pressed:border-foreground aria-pressed:bg-muted"
                            aria-pressed={gleich(wahl, props.laufend) ? "true" : "false"}
                            aria-label={m.stoppuhr_wechseln_zu({ name: name(wahl) })}
                            disabled={props.arbeitet}
                            onClick={() => props.onStarten(wahl)}
                          >
                            {taetigkeit(taetigkeitId)}
                          </Button>
                        );
                      }}
                    </For>
                  </div>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
    </div>
  );
};
