import { Button, Checkbox } from "@soll/ui";
import { createSignal, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import { Fehler } from "../rahmen/karte.tsx";
import { abgleichen, abgleichSchalten } from "./quelle.ts";
import { habenFehler } from "./text.ts";
import type { HabenZugang } from "./typen.ts";

/** Day and time in Berlin, with Latin digits in every language (DESIGN.md, "Texte") */
const zeitpunkt = (ms: number) =>
  new Intl.DateTimeFormat(getLocale(), {
    timeZone: "Europe/Berlin",
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  }).format(ms);

/**
 * "Kunden abgleichen": the owner's switch, when the last sync ran, why the latest one did not, and
 * the button for one now. The planner sees the state and may run it.
 */
export const Abgleich = (props: { zugang: HabenZugang; inhaber: boolean }) => {
  const [fehler, setFehler] = createSignal("");
  const schalten = abgleichSchalten();
  const jetzt = abgleichen();
  /** what the box shows: the owner's click at once, then what the server says */
  const [an, setAn] = createSignal(() => props.zugang.abgleich);
  const laeuft = () => schalten.isPending || jetzt.isPending;
  /** how many customers the run asked for here created; null before one */
  const [neu, setNeu] = createSignal<number | null>(null);
  /** a failure of Haben is kept at the access too; say it once */
  const melden = (
    antwort: { ok: true; daten: { neu: number } } | { ok: false; fehler: string },
  ) => {
    setFehler(antwort.ok ? "" : habenFehler(antwort.fehler));
    setNeu(antwort.ok ? antwort.daten.neu : null);
  };
  const grund = () =>
    props.zugang.abgleich && props.zugang.abgleichFehler
      ? habenFehler(props.zugang.abgleichFehler)
      : fehler();
  return (
    <div class="flex flex-col gap-2 rounded-lg border border-border p-3">
      <Show when={props.inhaber}>
        <Checkbox
          class={`min-h-11 self-start md:min-h-9 ${laeuft() ? "opacity-50" : ""}`}
          checked={an()}
          // not `disabled`: that would throw the keyboard focus away
          aria-disabled={laeuft() ? "true" : undefined}
          onClick={(event) => laeuft() && event.preventDefault()}
          onChange={async (event) => {
            const gewaehlt = event.currentTarget.checked;
            setAn(gewaehlt);
            const antwort = await schalten.mutate(gewaehlt);
            melden(antwort);
            // refused, nothing changed on the server: back to what it says
            if (!antwort.ok) setAn(props.zugang.abgleich);
          }}
        >
          {m.haben_abgleich()}
        </Checkbox>
      </Show>
      <Show when={props.zugang.abgleich}>
        <p class="text-muted-foreground">{m.haben_abgleich_an()}</p>
      </Show>
      <div class="flex flex-col items-start gap-2 md:flex-row md:items-center md:gap-4">
        <Show when={props.zugang.abgleich}>
          <Button
            variant="outline"
            aria-disabled={laeuft() ? "true" : undefined}
            onClick={async () => {
              if (!laeuft()) melden(await jetzt.mutate());
            }}
          >
            {m.haben_abgleich_jetzt()}
          </Button>
        </Show>
        {/* always there, so that a screen reader hears what appears in it */}
        <p role="status" class={props.zugang.abgleich ? "" : "text-muted-foreground"}>
          <Show when={props.zugang.abgleich} fallback={m.haben_abgleich_aus()}>
            {props.zugang.abgeglichenAm === null
              ? m.haben_abgleich_nie()
              : m.haben_abgleich_stand({ zeit: zeitpunkt(props.zugang.abgeglichenAm) })}
            <Show when={neu() !== null}>
              <span class="block">{m.haben_abgleich_neu({ anzahl: String(neu()) })}</span>
            </Show>
          </Show>
        </p>
      </div>
      <Fehler text={grund()} />
    </div>
  );
};
