import { Button, Dialog, Icon } from "@soll/ui";
import { CircleAlert, CloudOff, TriangleAlert } from "lucide";
import { createSignal, For, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { ART_NAMEN, zeitpunktText } from "../zeiten/text.ts";
import type { Luecke } from "../zeiten/typen.ts";
import type { Eintrag } from "./warteschlange.ts";

/** A device as people read it: the start of its id is enough to tell two apart */
const geraetName = (geraetId: string) => geraetId.slice(0, 8);

/**
 * Heute without a network or with stamps not sent yet (S-305): how many wait, and that they go out
 * by themselves; read out when it appears
 */
export const WartendKarte = (props: { anzahl: number; ohneNetz: boolean }) => (
  <Show when={props.anzahl > 0 || props.ohneNetz}>
    <div
      role="status"
      class="flex items-start gap-2.5 rounded-xl border border-border bg-muted px-3.5 py-3"
    >
      <Icon icon={CloudOff} size={20} class="mt-px shrink-0 text-muted-foreground" />
      <div class="flex flex-col gap-0.5">
        <Show when={props.anzahl > 0} fallback={<span>{m.offline_ohne_netz()}</span>}>
          <span class="font-semibold text-[15px]" data-testid="wartend">
            {m.offline_wartend({ anzahl: String(props.anzahl) })}
          </span>
          <span class="text-[13px]">
            {props.ohneNetz ? m.offline_ohne_netz() : m.offline_wartend_text()}
          </span>
        </Show>
      </div>
    </div>
  </Show>
);

const GRUENDE: Record<string, () => string> = {
  abgeschlossen: () => m.terminal_grund_abgeschlossen(),
  doppelt: () => m.offline_grund_doppelt(),
  signatur: () => m.offline_grund_signatur(),
  zukunft: () => m.offline_grund_zukunft(),
};

/** The reason in words, "" for one the app has none for: a code helps nobody */
const grundText = (eintrag: Eintrag) => GRUENDE[eintrag.abgelehnt ?? ""]?.() ?? "";

/** In a closed month adding the stamp is refused too: only a counter-entry by the office helps */
const imAbgeschlossenen = (eintrag: Eintrag) => eintrag.abgelehnt === "abgeschlossen";

/** Asks before a refused entry leaves the device: nothing else has it */
const EntfernenDialog = (props: {
  eintrag: Eintrag;
  onEntfernen: () => void;
  onSchliessen: () => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  const entfernen = () => {
    setOffen(false);
    props.onEntfernen();
  };
  return (
    <Dialog
      offen={offen()}
      titel={m.offline_entfernen()}
      onSchliessen={props.onSchliessen}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button onClick={entfernen}>{m.offline_entfernen()}</Button>
        </>
      }
    >
      <p>
        {(imAbgeschlossenen(props.eintrag)
          ? m.offline_entfernen_text_abgeschlossen
          : m.offline_entfernen_text)({
          art: ART_NAMEN[props.eintrag.art](),
          zeit: zeitpunktText(props.eintrag.geraetZeitpunkt),
        })}
      </p>
    </Dialog>
  );
};

/**
 * Entries the server refused, with day, time and reason: they stay in sight until the person, who
 * may have to add them by hand, takes them off the device
 */
export const AbgelehntListe = (props: {
  eintraege: Eintrag[];
  onEntfernen: (eintrag: Eintrag) => void;
}) => {
  const [gewaehlt, setGewaehlt] = createSignal<Eintrag | null>(null);
  return (
    <>
      <Show when={props.eintraege.length > 0}>
        <section aria-labelledby="abgelehnt-titel" class="flex flex-col gap-2">
          <h2 id="abgelehnt-titel" class="font-semibold text-[13px] text-muted-foreground">
            {m.offline_abgelehnt_titel()}
          </h2>
          <ul class="flex flex-col gap-2">
            <For each={props.eintraege}>
              {(eintrag) => (
                <li class="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2">
                  <Icon icon={TriangleAlert} class="mt-0.5 shrink-0 text-danger" />
                  <div class="flex min-w-0 flex-col items-start gap-1.5">
                    <span>
                      {(imAbgeschlossenen(eintrag)
                        ? m.offline_abgelehnt_abgeschlossen
                        : m.offline_abgelehnt)({
                        art: ART_NAMEN[eintrag.art](),
                        uhrzeit: zeitpunktText(eintrag.geraetZeitpunkt),
                        nummer: String(eintrag.nummer),
                      })}
                    </span>
                    <Show when={grundText(eintrag)}>
                      {(grund) => (
                        <span class="text-muted-foreground">
                          {m.abw_grund_zeile({ grund: grund() })}
                        </span>
                      )}
                    </Show>
                    <Button
                      variant="outline"
                      class="h-auto! min-h-11 max-w-full whitespace-normal! py-1.5 md:min-h-9"
                      onClick={() => setGewaehlt(eintrag)}
                    >
                      {m.offline_entfernen()}
                      <span class="sr-only">
                        {`${ART_NAMEN[eintrag.art]()} ${zeitpunktText(eintrag.geraetZeitpunkt)}`}
                      </span>
                    </Button>
                  </div>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>
      <Show when={gewaehlt()}>
        {(eintrag) => (
          <EntfernenDialog
            eintrag={eintrag()}
            onEntfernen={() => props.onEntfernen(eintrag())}
            onSchliessen={() => setGewaehlt(null)}
          />
        )}
      </Show>
    </>
  );
};

/**
 * Numbers missing from a device of the person: a stamp may be lost, so the person and whoever reads
 * their times see it, with the duty to record it (§ 3 Abs. 2 Nr. 1 ArbSchG, as R-01)
 */
export const LueckenKarte = (props: { luecken: Luecke[] }) => (
  <Show when={props.luecken.length > 0}>
    <section
      aria-labelledby="luecken-titel"
      class="flex flex-col gap-1.5 rounded-xl border border-border px-3.5 py-3"
    >
      <h2 id="luecken-titel" class="flex items-center gap-2 font-semibold text-[15px]">
        <Icon icon={CircleAlert} size={20} class="shrink-0 text-warning" />
        {m.luecke_titel()}
      </h2>
      <ul class="flex flex-col">
        <For each={props.luecken}>
          {(luecke) => {
            // read in JSX: a row from a query follows its data
            const werte = () => ({
              geraet: geraetName(luecke.geraetId),
              von: String(luecke.von),
              bis: String(luecke.bis),
            });
            return (
              <li class="font-mono text-[13px] tabular-nums">
                {luecke.von === luecke.bis ? m.luecke_eine(werte()) : m.luecke_mehrere(werte())}
              </li>
            );
          }}
        </For>
      </ul>
      <p class="text-[13px]">{m.luecke_text()}</p>
      <p class="text-[12px] text-muted-foreground">
        {`${m.befund_hinweis()} · § 3 Abs. 2 Nr. 1 ArbSchG`}
      </p>
    </section>
  </Show>
);
