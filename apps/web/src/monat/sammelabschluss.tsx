import type { Monat } from "@soll/arbeitszeit";
import { Button, Checkbox, Dialog } from "@soll/ui";
import { useQueryClient } from "@tanstack/solid-query";
import { Link } from "@tanstack/solid-router";
import { createSignal, For, onSettled, Show } from "solid-js";
import { anfrage } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { ABSCHLIESSEN, MONAT_AENDERT } from "./quelle.ts";
import { type Abgearbeitet, nacheinander, ohneMail, type PersonStand } from "./sammeln.ts";
import { MAIL } from "./stand.tsx";
import { FEHLER, monatText } from "./text.ts";

/** What closing several did, of `von` chosen in `monat` */
export type Bericht = { monat: Monat; von: number; ergebnis: Abgearbeitet[] };

/** How many months closed, who was left open and why, whose time sheet did not go out by mail */
export const Ergebnis = (props: { bericht: Bericht }) => {
  const offen = () => props.bericht.ergebnis.flatMap((eintrag) => (eintrag.ok ? [] : [eintrag]));
  return (
    <div
      // the dialog is gone, and the button that opened it often too: go on reading here
      ref={(el) => {
        queueMicrotask(() => el.focus());
      }}
      tabindex={-1}
      role="status"
      class="flex flex-col gap-1.5 rounded-xl border border-border p-4 outline-hidden"
    >
      <p class="font-medium">
        {m.monat_alle_ergebnis({
          anzahl: props.bericht.ergebnis.length - offen().length,
          von: props.bericht.von,
        })}
      </p>
      <Show when={offen().length > 0}>
        <ul class="flex flex-col gap-1">
          <For each={offen()}>
            {(eintrag) => (
              <li>
                <Link
                  to="/monat"
                  search={{ monat: props.bericht.monat, person: eintrag.nutzerId }}
                  class="font-medium underline underline-offset-4"
                >
                  {eintrag.name}
                </Link>
                {": "}
                <span class="text-danger">
                  {(FEHLER[eintrag.fehler] ?? (() => m.monat_alle_fehler_sonst()))()}
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <For each={[...ohneMail(props.bericht.ergebnis)]}>
        {([mail, namen]) => (
          <p class="text-muted-foreground">
            {MAIL[mail]?.()}
            {mail === "nicht_eingerichtet" ? "" : ` (${namen.join(", ")})`}
          </p>
        )}
      </For>
    </div>
  );
};

/**
 * Asks once more, as a closed month stays closed, then closes the chosen months one by one and shows
 * how far it is; closing the dialog or leaving the page stops after the month being closed
 */
export const Rueckfrage = (props: {
  monat: Monat;
  personen: PersonStand[];
  onAbbrechen: () => void;
  onFertig: (bericht: Bericht) => void;
}) => {
  const client = useQueryClient();
  const [offen, setOffen] = createSignal(true);
  const [fertig, setFertig] = createSignal<number | null>(null);
  const lauf = { gestartet: false, weiter: true };
  onSettled(() => () => {
    lauf.weiter = false;
  });
  const starten = async () => {
    // the second of a double click comes before the button is drawn disabled
    if (lauf.gestartet) return;
    lauf.gestartet = true;
    const { monat, personen, onFertig } = props;
    const ergebnis = await nacheinander(
      personen,
      (nutzerId) => anfrage(ABSCHLIESSEN, { body: { monat, nutzerId, gesammelt: true } }),
      (anzahl) => {
        setFertig(anzahl);
        return lauf.weiter;
      },
    );
    await Promise.all(MONAT_AENDERT.map((queryKey) => client.invalidateQueries({ queryKey })));
    onFertig({ monat, von: personen.length, ergebnis });
  };
  return (
    <Dialog
      offen={offen()}
      titel={m.monat_alle_frage({ monat: monatText(props.monat) })}
      onSchliessen={() => {
        lauf.weiter = false;
        // a closing on its way still reports what it did
        if (!lauf.gestartet) props.onAbbrechen();
      }}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {fertig() === null ? m.abbrechen() : m.monat_alle_anhalten()}
          </Button>
          <Button disabled={fertig() !== null} onClick={() => void starten()}>
            {m.monat_alle_abschliessen({ anzahl: props.personen.length })}
          </Button>
        </>
      }
    >
      <p>{m.monat_alle_frage_text()}</p>
      <p role="status" class="mt-2 font-medium">
        {fertig() === null
          ? ""
          : m.monat_alle_fortschritt({ fertig: fertig() ?? 0, von: props.personen.length })}
      </p>
    </Dialog>
  );
};

/** Choosing every month without anything to look at, and closing the chosen ones (owner only) */
export const Sammelabschluss = (props: {
  waehlbar: PersonStand[];
  gewaehlt: ReadonlySet<string>;
  onAlle: (an: boolean) => void;
  onAbschliessen: (personen: PersonStand[]) => void;
}) => {
  const auswahl = () => props.waehlbar.filter((person) => props.gewaehlt.has(person.nutzerId));
  return (
    <div class="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-border bg-background px-3 py-2">
      <Checkbox
        class="min-h-11"
        checked={auswahl().length === props.waehlbar.length}
        onChange={(event) => props.onAlle(event.currentTarget.checked)}
      >
        {m.monat_alle_unauffaellige({ anzahl: props.waehlbar.length })}
      </Checkbox>
      <Button
        class="max-md:min-h-11"
        disabled={auswahl().length === 0}
        onClick={() => props.onAbschliessen(auswahl())}
      >
        {m.monat_alle_abschliessen({ anzahl: auswahl().length })}
      </Button>
    </div>
  );
};
