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
  /** a failure of Haben is kept at the access too; say it once */
  const melden = (antwort: { ok: true } | { ok: false; fehler: string }) =>
    setFehler(antwort.ok ? "" : habenFehler(antwort.fehler));
  const grund = () =>
    props.zugang.abgleich && props.zugang.abgleichFehler
      ? habenFehler(props.zugang.abgleichFehler)
      : fehler();
  return (
    <div class="flex flex-col gap-2 rounded-lg border border-border p-3">
      <Show when={props.inhaber}>
        <Checkbox
          class="min-h-11 self-start md:min-h-9"
          checked={an()}
          disabled={laeuft()}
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
      <Show
        when={props.zugang.abgleich}
        fallback={<p class="text-muted-foreground">{m.haben_abgleich_aus()}</p>}
      >
        <p class="text-muted-foreground">{m.haben_abgleich_an()}</p>
        <div class="flex flex-col items-start gap-2 md:flex-row md:items-center md:gap-4">
          <Button
            variant="outline"
            disabled={laeuft()}
            onClick={async () => melden(await jetzt.mutate())}
          >
            {m.haben_abgleich_jetzt()}
          </Button>
          <p role="status">
            {props.zugang.abgeglichenAm === null
              ? m.haben_abgleich_nie()
              : m.haben_abgleich_stand({ zeit: zeitpunkt(props.zugang.abgeglichenAm) })}
          </p>
        </div>
      </Show>
      <Fehler text={grund()} />
    </div>
  );
};
