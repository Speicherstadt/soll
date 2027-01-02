import { Button, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { createSignal, createUniqueId, For, Show } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import type { Kunde } from "../projekte/typen.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { kontakteQuelle, kontaktVerbinden } from "./quelle.ts";
import { habenFehler } from "./text.ts";
import type { HabenKontakt } from "./typen.ts";

/** A contact not linked yet: choose a customer of the business, or take it over as a new one */
const Verbinden = (props: {
  kontakt: HabenKontakt;
  kunden: Kunde[];
  onFehler: (text: string) => void;
}) => {
  const id = createUniqueId();
  const [kundeId, setKundeId] = createSignal(() => props.kontakt.vorschlag ?? "");
  const verbinden = kontaktVerbinden();
  const doppelt = () => props.kunden.find((k) => k.kundeId === props.kontakt.vorschlag)?.name;
  return (
    <div class="flex flex-col gap-2 md:flex-row md:items-center">
      <label for={id} class="sr-only">
        {m.haben_kunde_fuer({ name: props.kontakt.name })}
      </label>
      <select
        id={id}
        class={`${feld} md:w-56`}
        value={kundeId()}
        aria-describedby={doppelt() ? `${id}-doppelt` : undefined}
        onChange={(event) => setKundeId(event.currentTarget.value)}
      >
        <option value="">{m.haben_neuer_kunde()}</option>
        <For each={props.kunden}>
          {(kunde) => (
            <option value={kunde.kundeId} selected={kunde.kundeId === kundeId()}>
              {kunde.name}
            </option>
          )}
        </For>
      </select>
      <Button
        variant="outline"
        disabled={verbinden.isPending}
        aria-label={m.haben_verbinden_mit({ name: props.kontakt.name })}
        onClick={async () => {
          const antwort = await verbinden.mutate({
            kontaktId: props.kontakt.id,
            kundeId: kundeId(),
          });
          props.onFehler(antwort.ok ? "" : habenFehler(antwort.fehler));
        }}
      >
        {m.haben_verbinden()}
      </Button>
      <Show when={doppelt()}>
        {(name) => (
          <span id={`${id}-doppelt`} class="text-[12px] text-muted-foreground">
            {m.haben_doppelt_moeglich({ name: name() })}
          </span>
        )}
      </Show>
    </div>
  );
};

/**
 * The contacts in Haben ("Kunden lesen"), each with the customer of the business it is
 * linked to; only a linked customer's bookings can go to Haben
 */
export const KontaktListe = (props: { kunden: Kunde[] }) => {
  const quelle = kontakteQuelle();
  const [fehler, setFehler] = createSignal("");
  const kundeName = (kundeId: string) =>
    props.kunden.find((k) => k.kundeId === kundeId)?.name ?? "";
  // also a customer imported from another tool (the import remembers where it came from), and a
  // possible double even when archived or linked to a contact Haben no longer has
  const frei = (vorschlag: string | null) =>
    props.kunden.filter(
      (k) => k.kundeId === vorschlag || (k.externQuelle !== "haben" && k.archiviertAm === null),
    );
  const offen = () => quelle.kontakte().filter((k) => !k.kundeId).length;
  return (
    <div class="flex flex-col gap-3">
      <Show when={offen() > 0}>
        <p>{m.haben_kontakte_offen({ anzahl: String(offen()) })}</p>
      </Show>
      <Fehler text={quelle.fehler() ? habenFehler(quelle.fehler()) : fehler()} />
      <Show
        when={quelle.kontakte().length > 0 || quelle.fehler()}
        fallback={<p class="text-muted-foreground">{m.haben_kontakte_leer()}</p>}
      >
        <Table beschriftung={m.haben_kontakte()}>
          <Thead>
            <Tr>
              <Th>{m.haben_kontakt()}</Th>
              <Th>{m.haben_kunde_in_soll()}</Th>
            </Tr>
          </Thead>
          <Tbody>
            <For each={quelle.kontakte()}>
              {(kontakt) => (
                <Tr>
                  <Td>
                    <span class="block">{kontakt.name}</span>
                    <Show when={kontakt.kundennummer}>
                      <span class="block text-[12px] text-muted-foreground">
                        {kontakt.kundennummer}
                      </span>
                    </Show>
                  </Td>
                  <Td>
                    <Show
                      when={kontakt.kundeId}
                      fallback={
                        <Verbinden
                          kontakt={kontakt}
                          kunden={frei(kontakt.vorschlag)}
                          onFehler={setFehler}
                        />
                      }
                    >
                      {(kundeId) => (
                        <span>{m.haben_verbunden_kunde({ name: kundeName(kundeId()) })}</span>
                      )}
                    </Show>
                  </Td>
                </Tr>
              )}
            </For>
          </Tbody>
        </Table>
      </Show>
    </div>
  );
};
