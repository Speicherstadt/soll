import { CSV_ROLLEN, type CsvRolle } from "@soll/import";
import { Button, Input } from "@soll/ui";
import { createSignal, createUniqueId, For, Show } from "solid-js";
import type { einladungRouten } from "../../../server/src/routes/einladungen.ts";
import { aenderung } from "../abfragen/abfrage.ts";
import { alle, PFAD } from "../abfragen/schluessel.ts";
import { anfrage, route } from "../api.ts";
import { type Einladung, LinkZeile } from "../einrichtung/einladungenSchritt.tsx";
import { ROLLEN_NAMEN } from "../einrichtung/namen.ts";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { OffeneEinladungen } from "./offeneEinladungen.tsx";
import { PLANER_ROLLEN } from "./personDialog.tsx";
import { PersonenListe } from "./personenListe.tsx";

/** One invitation link; shown once, as in the setup's last step */
const EINLADUNG = route<typeof einladungRouten, "/", "$post">("/api/v1/einladungen");

/**
 * The business's people and inviting someone after the setup (#152): a name and a role give a link
 * that is shown once here, as in the setup's last step; the person joins the list on accepting it
 */
export const Personen = (props: { inhaber: boolean }) => {
  const titel = createUniqueId();
  const rollen = () => (props.inhaber ? CSV_ROLLEN : PLANER_ROLLEN);
  const rolleId = createUniqueId();
  const [einladungen, setEinladungen] = createSignal<Einladung[]>([]);
  const [fehler, setFehler] = createSignal("");
  const [arbeitet, setArbeitet] = createSignal(false);
  const einladen = aenderung(
    (body: { name: string; rolle: CsvRolle }) => anfrage(EINLADUNG, { body }),
    () => [alle(PFAD.einladungen)],
  );
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    // a second click while the first is on its way would invite the person twice
    if (arbeitet()) return;
    const form = event.currentTarget as HTMLFormElement;
    const eingabe = new FormData(form);
    const name = String(eingabe.get("name")).trim();
    const rolle = String(eingabe.get("rolle")) as CsvRolle;
    if (!name) return;
    setArbeitet(true);
    const antwort = await einladen.mutate({ name, rolle });
    setArbeitet(false);
    if (!antwort.ok)
      return setFehler(antwort.status === 0 ? m.fehler_netz() : m.fehler_speichern());
    setFehler("");
    setEinladungen([{ ...antwort.daten, name, rolle }, ...einladungen()]);
    form.reset();
    // reset() falls back to the first option, which for the owner is the owner role
    (form.elements.namedItem("rolle") as HTMLSelectElement).value = "mitarbeiter";
  };
  return (
    <section class="flex flex-col gap-3">
      <h2 id={titel} tabindex={-1} class="font-semibold outline-hidden">
        {m.personen_titel()}
      </h2>
      <p class="text-muted-foreground">{m.personen_text()}</p>
      <PersonenListe inhaber={props.inhaber} />
      <h3 class="mt-2 font-semibold">{m.personen_einladen_titel()}</h3>
      <form class="flex flex-wrap items-end gap-3" onSubmit={absenden}>
        <Input
          label={m.person_name()}
          name="name"
          required
          pattern=".*\S.*"
          maxlength={100}
          class="min-w-48 flex-1"
        />
        <div class="flex min-w-40 flex-col gap-1.5">
          <label for={rolleId} class="font-medium">
            {m.person_rolle()}
          </label>
          <select id={rolleId} name="rolle" class={feld} value="mitarbeiter">
            <For each={rollen()}>
              {(rolle) => <option value={rolle}>{ROLLEN_NAMEN[rolle]()}</option>}
            </For>
          </select>
        </div>
        <Button type="submit" disabled={arbeitet()}>
          {m.personen_einladen()}
        </Button>
      </form>
      <Fehler text={fehler()} />
      <Show when={einladungen().length > 0}>
        <ul
          aria-label={m.einladungen_liste()}
          class="flex flex-col divide-y divide-border rounded-lg border border-border"
        >
          <For each={einladungen()}>{(einladung) => <LinkZeile einladung={einladung} />}</For>
        </ul>
      </Show>
      <OffeneEinladungen
        ueberschrift={titel}
        onWiderrufen={(id) =>
          setEinladungen(einladungen().filter(({ einladungId }) => einladungId !== id))
        }
      />
    </section>
  );
};
