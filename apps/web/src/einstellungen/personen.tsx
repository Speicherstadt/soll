import { CSV_ROLLEN, type CsvRolle } from "@soll/import";
import { Button, Input, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { createSignal, createUniqueId, For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { api } from "../api.ts";
import { type Einladung, LinkZeile } from "../einrichtung/einladungenSchritt.tsx";
import { ROLLEN_NAMEN } from "../einrichtung/namen.ts";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";

type Mitglied = { nutzerId: string; name: string; rolle: string };

/** Roles a planner may invite (routes/einladungen.ts, PLANER_DARF); the owner invites every role */
const PLANER_ROLLEN: readonly CsvRolle[] = ["mitarbeiter", "extern"];

/** Better Auth joins several roles by commas (its parseRoles) */
const rollenText = (rolle: string) =>
  rolle
    .split(",")
    .map((r) => ROLLEN_NAMEN[r.trim() as CsvRolle]?.() ?? r)
    .join(", ");

/**
 * The business's people and inviting someone after the setup (#152): a name and a role give a link
 * that is shown once here, as in the setup's last step; the person joins the list on accepting it
 */
export const Personen = (props: { inhaber: boolean }) => {
  const abgefragt = abfrage<{ mitglieder: Mitglied[] }>(ressourcen.mitglieder);
  const mitglieder = () => daten(abgefragt.data)?.mitglieder ?? [];
  const rollen = () => (props.inhaber ? CSV_ROLLEN : PLANER_ROLLEN);
  const rolleId = createUniqueId();
  const [einladungen, setEinladungen] = createSignal<Einladung[]>([]);
  const [fehler, setFehler] = createSignal("");
  const [arbeitet, setArbeitet] = createSignal(false);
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
    const antwort = await api<{ einladungId: string; link: string }>("/api/v1/einladungen", {
      body: { name, rolle },
    });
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
      <h2 class="font-semibold">{m.personen_titel()}</h2>
      <p class="text-muted-foreground">{m.personen_text()}</p>
      <Table beschriftung={m.personen_titel()}>
        <Thead>
          <Tr>
            <Th>{m.person_name()}</Th>
            <Th>{m.person_rolle()}</Th>
          </Tr>
        </Thead>
        <Tbody>
          <Loading>
            <For each={mitglieder()} keyed={(mitglied) => mitglied.nutzerId}>
              {(mitglied) => (
                <Tr>
                  <Td>{mitglied().name}</Td>
                  <Td>{rollenText(mitglied().rolle)}</Td>
                </Tr>
              )}
            </For>
          </Loading>
        </Tbody>
      </Table>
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
    </section>
  );
};
