import type { Stempelzustand } from "@soll/arbeitszeit";
import { Button, Dialog, Icon } from "@soll/ui";
import { ListChecks, Play, Square } from "lucide";
import { createSignal, createUniqueId, Loading, Show } from "solid-js";
import { laufzeitText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { FarbPunkt, farbeVon } from "../projekte/farbe.tsx";
import { BeiWechsel } from "../rahmen/beiWechsel.tsx";
import { mitFokus } from "../rahmen/fokus.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { uhrzeitText } from "../zeiten/text.ts";
import { buchtProjektzeit } from "./bucht.ts";
import { Wechsel } from "./laufend.tsx";
import { type StoppuhrQuelle, stoppuhrAktionen, stoppuhrQuelle } from "./quelle.ts";
import { stoppuhrSteuern } from "./steuern.ts";
import { projektText, taetigkeitText } from "./text.ts";
import type { Buchung, Wahl } from "./typen.ts";
import { angebotAus } from "./zuletzt.ts";

/** What runs with its time, or what was booked last, or nothing where neither is there */
const Stand = (props: {
  quelle: StoppuhrQuelle;
  laufend: Buchung | null;
  angebot: Wahl | null;
}) => (
  <Show when={props.laufend ?? props.angebot}>
    {(wahl) => (
      <div class="flex items-start justify-between gap-3">
        <div class="flex min-w-0 flex-col gap-0.5">
          <span class="text-[12px] text-muted-foreground">
            {props.laufend
              ? m.stoppuhr_laeuft({ uhrzeit: uhrzeitText(props.laufend.beginn) })
              : m.stoppuhr_zuletzt()}
          </span>
          <span class="flex min-w-0 items-center gap-1.5 font-medium">
            <FarbPunkt farbe={farbeVon(props.quelle.projekte(), wahl().projektId)} />
            <span class="wrap-anywhere line-clamp-2">
              {projektText(props.quelle.projekte(), wahl().projektId)}
            </span>
          </span>
          {/* never cut off: the tap books it */}
          <span class="wrap-anywhere text-[13px]">
            {taetigkeitText(props.quelle.taetigkeiten(), wahl().taetigkeitId)}
          </span>
        </div>
        <Show when={props.laufend}>
          {(laufend) => (
            <span dir="ltr" class="shrink-0 font-medium font-mono text-[15px] tabular-nums">
              {laufzeitText(props.quelle.jetztGenau() - laufend().beginn)}
            </span>
          )}
        </Show>
      </div>
    )}
  </Show>
);

type ZeileProps = {
  zustand: Stempelzustand;
  /** the stamp buttons rest, so does the row: a double tap on one of them may land here */
  ruht: boolean;
  /** the dialog closes after a start or switch: a second tap may land on the stamp buttons under it */
  onGewechselt: () => void;
};

const Zeile = (props: ZeileProps) => {
  const id = createUniqueId();
  const quelle = stoppuhrQuelle(() => undefined);
  const aktionen = stoppuhrAktionen();
  const { fehler, haelt, leeren, starten, stoppen } = stoppuhrSteuern(aktionen);
  const [waehlt, setWaehlt] = createSignal(false);
  const laufend = () => quelle.ansicht()?.laufend ?? null;
  const angebot = () =>
    angebotAus(
      quelle.ansicht()?.zuletzt ?? [],
      quelle.projekte(),
      quelle.kunden(),
      quelle.taetigkeiten(),
    );
  const gehalten = () => props.ruht || haelt();
  const tippen = () => {
    const wahl = angebot();
    if (gehalten()) return;
    if (laufend())
      void mitFokus(
        stoppen,
        () => document.getElementById(`${id}-waehlen`) ?? document.getElementById("main"),
      );
    else if (wahl) void starten(null, wahl, "");
  };
  return (
    <>
      {/* outside of what a break hides, or a refusal from before it would be back after it */}
      <BeiWechsel wert={props.zustand} onWechsel={leeren} />
      {/* out, only what still runs; on a break nothing is offered, it would book the break */}
      <Show when={quelle.ansicht() && (laufend() || props.zustand === "arbeit")}>
        <section
          aria-label={m.stoppuhr_zeile()}
          class="flex flex-col gap-2.5 rounded-lg border border-border p-3"
        >
          <BeiWechsel wert={laufend()?.buchungId ?? ""} onWechsel={leeren} />
          <Stand quelle={quelle} laufend={laufend()} angebot={angebot()} />
          {/* one button for start and stop, so it keeps the focus as its meaning changes */}
          <div class="flex flex-wrap gap-2">
            <Show when={Boolean(laufend() ?? angebot())}>
              <Button
                variant="outline"
                class="min-h-11 grow px-3!"
                aria-disabled={gehalten() ? "true" : undefined}
                onClick={tippen}
              >
                <Icon icon={laufend() ? Square : Play} size={16} />
                {laufend() ? m.stoppuhr_stoppen() : m.stoppuhr_starten()}
              </Button>
            </Show>
            <Button
              id={`${id}-waehlen`}
              variant="outline"
              class="min-h-11 grow px-3!"
              aria-haspopup="dialog"
              aria-disabled={gehalten() ? "true" : undefined}
              onClick={() => {
                if (!gehalten()) setWaehlt(true);
              }}
            >
              <Icon icon={ListChecks} size={16} />
              {laufend() ? m.stoppuhr_wechseln() : m.stoppuhr_waehlen()}
            </Button>
          </div>
          <Show when={!waehlt()}>
            <Fehler text={fehler()} />
          </Show>
          <Dialog
            offen={waehlt()}
            titel={laufend() ? m.stoppuhr_wechseln() : m.stoppuhr_neu()}
            onSchliessen={() => setWaehlt(false)}
            aktionen={
              <Button variant="outline" class="min-h-11" onClick={() => setWaehlt(false)}>
                {m.abbrechen()}
              </Button>
            }
          >
            <Show when={waehlt()}>
              <Wechsel
                quelle={quelle}
                zuletzt={quelle.ansicht()?.zuletzt ?? []}
                laufend={laufend()}
                arbeitet={haelt()}
                onStarten={async (wahl, notiz) => {
                  const ok = await starten(laufend(), wahl, notiz);
                  if (ok) {
                    props.onGewechselt();
                    setWaehlt(false);
                  }
                  return ok;
                }}
              />
              <Fehler text={fehler()} />
            </Show>
          </Dialog>
        </section>
      </Show>
    </>
  );
};

/**
 * The stopwatch as a short row under the stamp buttons, on phones only, where its card lies below the
 * first screen (#142): what runs with Stoppen and Wechseln, or the choice booked last to start with
 * one tap. Nothing is booked without that tap.
 */
export const HeuteZeile = (props: ZeileProps) => (
  <Show when={buchtProjektzeit()}>
    <Loading>
      <Zeile {...props} />
    </Loading>
  </Show>
);
