import { Button, Icon } from "@soll/ui";
import { Link, useLocation } from "@tanstack/solid-router";
import { Square } from "lucide";
import { createSignal, Loading, onSettled, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { laufzeitText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { FarbPunkt, farbeVon } from "../projekte/farbe.tsx";
import { Fehler } from "../rahmen/karte.tsx";
import { buchtProjektzeit } from "./bucht.ts";
import { SEKUNDE_MS, stoppuhrAktionen } from "./quelle.ts";
import { buchungFehler, projektText } from "./text.ts";
import type { Buchung } from "./typen.ts";

/** The time since the begin, counted on each second while it is shown; never read out by itself */
const Laufzeit = (props: { beginn: number; abstand: number }) => {
  const [jetzt, setJetzt] = createSignal(Date.now());
  onSettled(() => {
    const takt = setInterval(() => setJetzt(Date.now()), SEKUNDE_MS);
    return () => clearInterval(takt);
  });
  return (
    <span dir="ltr" class="font-medium font-mono text-[13px] tabular-nums">
      {laufzeitText(jetzt() + props.abstand - props.beginn)}
    </span>
  );
};

/** The running booking: its order leads to Heute, and Stoppen does what it does there */
const Laufend = (props: { buchung: Buchung; abstand: number; class: string }) => {
  const projekte = abfrage(ressourcen.projekte);
  const aktionen = stoppuhrAktionen();
  const [fehler, setFehler] = createSignal("");
  const liste = () => daten(projekte.data)?.projekte ?? [];
  const name = () => projektText(liste(), props.buchung.projektId);
  const stoppen = async () => {
    const antwort = await aktionen.stoppen();
    setFehler(antwort.ok ? "" : buchungFehler(antwort.fehler));
  };
  return (
    <section aria-label={m.stoppuhr_leiste()} data-stoppuhr-leiste class={props.class}>
      <div class="flex flex-wrap items-center gap-x-3">
        <Link
          to="/"
          aria-label={m.stoppuhr_leiste_zu_heute({ name: name() })}
          class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-foreground md:min-h-8 md:basis-full"
        >
          <FarbPunkt farbe={farbeVon(liste(), props.buchung.projektId)} />
          <span class="truncate">{name()}</span>
        </Link>
        <Laufzeit beginn={props.buchung.beginn} abstand={props.abstand} />
        <Button
          variant="outline"
          class="min-h-11 px-3 text-[13px] md:ms-auto md:h-8 md:min-h-8"
          disabled={aktionen.arbeitet()}
          onClick={stoppen}
        >
          <Icon icon={Square} size={14} />
          {m.stoppuhr_stoppen()}
        </Button>
      </div>
      <Fehler text={fehler()} />
    </section>
  );
};

const Stand = (props: { class: string }) => {
  const stand = abfrage(() => ressourcen.stoppuhr({}));
  const ansicht = () => daten(stand.data);
  // the distance of the device's clock to the server's, from the moment the answer came: it may
  // have been in the cache for a while
  const abstand = () => (ansicht()?.jetzt ?? 0) - stand.dataUpdatedAt;
  return (
    <Show when={ansicht()?.laufend}>
      {(laufend) => <Laufend buchung={laufend()} abstand={abstand()} class={props.class} />}
    </Show>
  );
};

/**
 * The running stopwatch in the app's frame, on every page but Heute, which shows it itself (#194):
 * nothing while none runs, without the module and for a device
 */
export const StoppuhrLeiste = (props: { class: string }) => {
  const ort = useLocation();
  return (
    <Show when={buchtProjektzeit() && ort().pathname !== "/"}>
      <Loading>
        <Stand class={props.class} />
      </Loading>
    </Show>
  );
};
