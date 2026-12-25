import { Button, Icon } from "@soll/ui";
import { Play, Square } from "lucide";
import { createUniqueId, Show } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { laufzeitText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { FarbPunkt, farbeVon } from "../projekte/farbe.tsx";
import { uhrzeitText } from "../zeiten/text.ts";
import { Auswahl, wahlAus } from "./auswahl.tsx";
import { buchbar } from "./buchbar.ts";
import { LaufendNotiz } from "./notiz.tsx";
import { NotizEingabe } from "./notizEingabe.tsx";
import type { StoppuhrQuelle } from "./quelle.ts";
import { notizAus } from "./start.ts";
import { projektText, taetigkeitText } from "./text.ts";
import type { Buchung, Wahl } from "./typen.ts";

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
  onNotiz: (buchungId: string, notiz: string) => Promise<boolean>;
}) => {
  // seconds run from the booking's beginn, which lies on the minute: the hours and minutes shown
  // are the ones the booking counts
  const dauer = () =>
    laufzeitText(props.laufend ? props.quelle.jetztGenau() - props.laufend.beginn : 0);
  const anteil = () => {
    const ziel = props.gestempeltMinuten ?? 0;
    if (ziel <= 0) return 0;
    return Math.min(100, Math.round((props.gebuchtMinuten / ziel) * 100));
  };

  return (
    <div data-testid="stoppuhr-karte" class="flex flex-col gap-3">
      {/* on phones Stoppen shares the line of the order; without it the line keeps the height */}
      <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
        <div class="col-span-2 inline-flex w-fit items-center gap-2 rounded-full bg-muted px-2.5 py-1 text-[13px] sm:col-span-1 sm:col-start-1">
          <span
            aria-hidden="true"
            data-testid="stoppuhr-punkt"
            class={[
              "size-2 rounded-full",
              props.laufend ? "bg-success motion-safe:animate-pulse" : "bg-muted-foreground/50",
            ]}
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
          data-testid="stoppuhr-zeit"
          class={[
            "col-span-2 font-mono font-semibold text-[42px] tabular-nums leading-none tracking-tight sm:col-span-1 sm:col-start-1",
            props.laufend ? "text-foreground" : "text-muted-foreground",
          ]}
        >
          {dauer()}
        </p>
        <p class="flex min-h-11 min-w-0 items-center gap-1.5 font-medium text-[13px] text-muted-foreground leading-5 sm:col-start-1 sm:min-h-0">
          <FarbPunkt
            farbe={props.laufend && farbeVon(props.quelle.projekte(), props.laufend.projektId)}
          />
          {/* a long order is cut off, never the activity after it; idle, the line keeps its height */}
          <Show when={props.laufend} fallback={"\u00A0"}>
            {(laufend) => (
              <span class="flex min-w-0 flex-col sm:flex-row">
                <span class="truncate">
                  {projektText(props.quelle.projekte(), laufend().projektId)}
                </span>
                <span class="truncate sm:max-w-2/3 sm:shrink-0">
                  <span class="whitespace-pre max-sm:sr-only"> · </span>
                  {taetigkeitText(props.quelle.taetigkeiten(), laufend().taetigkeitId)}
                </span>
              </span>
            )}
          </Show>
        </p>
        <Show when={props.laufend}>
          <Button
            variant="outline"
            class="h-11 sm:col-start-2 sm:row-span-3 sm:row-start-1 sm:px-5"
            aria-disabled={props.arbeitet ? "true" : undefined}
            onClick={() => {
              if (!props.arbeitet) props.onStoppen();
            }}
          >
            <Icon icon={Square} size={16} />
            {m.stoppuhr_stoppen()}
          </Button>
        </Show>
      </div>
      <LaufendNotiz
        laufend={props.laufend}
        notizen={props.quelle.notizen()}
        onSpeichern={props.onNotiz}
      />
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

/**
 * Starting or switching: order and activity in an inline form, the orders booked last at the top of
 * the order select, so nothing below the form grows with the number of orders.
 */
export const Wechsel = (props: {
  quelle: StoppuhrQuelle;
  zuletzt: Wahl[];
  laufend: Buchung | null;
  arbeitet: boolean;
  /** resolves with whether it was done, so the note field empties after a start only */
  onStarten: (wahl: Wahl, notiz: string) => Promise<boolean>;
  /** the id of the button that starts, for the focus */
  startId?: string;
}) => {
  const id = createUniqueId();
  // what the form proposes: the choice booked last that is not the running one, so one tap on
  // start resumes it, or switches back to what came before
  const vorschlag = () =>
    props.zuletzt.find(
      (wahl) =>
        buchbar(
          props.quelle.projekte(),
          props.quelle.kunden(),
          props.quelle.taetigkeiten(),
          wahl,
        ) &&
        !(
          props.laufend &&
          wahl.projektId === props.laufend.projektId &&
          wahl.taetigkeitId === props.laufend.taetigkeitId
        ),
    );
  return (
    <form
      aria-label={m.stoppuhr_neu()}
      class="grid grid-cols-1 gap-3 rounded-lg bg-muted/25 p-3.5 sm:grid-cols-2 sm:items-start"
      onSubmit={async (event) => {
        event.preventDefault();
        if (props.arbeitet) return;
        const formular = event.currentTarget;
        const daten = new FormData(formular);
        if (!(await props.onStarten(wahlAus(daten), notizAus(daten)))) return;
        const notiz = formular.elements.namedItem("notiz");
        if (notiz instanceof HTMLInputElement) notiz.value = "";
      }}
    >
      <Auswahl
        projekte={props.quelle.projekte()}
        kunden={props.quelle.kunden()}
        taetigkeiten={props.quelle.taetigkeiten()}
        zuletzt={props.zuletzt}
        projektId={vorschlag()?.projektId ?? null}
        taetigkeitId={vorschlag()?.taetigkeitId}
      />
      <div class="flex flex-col gap-1.5 sm:col-span-2">
        <label for={`${id}-notiz`} class="font-medium">
          {m.stoppuhr_notiz()}
        </label>
        <NotizEingabe
          id={`${id}-notiz`}
          name="notiz"
          class={feld}
          placeholder={m.stoppuhr_notiz_platzhalter()}
          notizen={props.quelle.notizen()}
        />
      </div>
      <Button
        id={props.startId}
        type="submit"
        variant="outline"
        class="min-h-11 w-full sm:col-span-2 sm:w-auto sm:justify-self-end sm:px-4 md:h-9 md:min-h-9"
        aria-disabled={props.arbeitet ? "true" : undefined}
      >
        <Icon icon={Play} size={15} />
        {props.laufend ? m.stoppuhr_wechseln() : m.stoppuhr_starten()}
      </Button>
    </form>
  );
};
