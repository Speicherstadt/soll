import type { Monat } from "@soll/arbeitszeit";
import { Badge, Checkbox, Icon, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { Link } from "@tanstack/solid-router";
import { Check } from "lucide";
import { For, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import type { PersonStand } from "./sammeln.ts";
import { datumText, tageText, zeitpunktText } from "./text.ts";
import { saldoText } from "./zeilen.ts";

const Bestaetigung = (props: { person: PersonStand }) => (
  <Show when={props.person.bestaetigung} fallback={<Badge>{m.monat_nicht_bestaetigt()}</Badge>}>
    {(bestaetigung) => (
      <Show
        when={bestaetigung().gueltig}
        fallback={<Badge ton="warning">{m.monat_bestaetigung_veraltet()}</Badge>}
      >
        <Badge ton="success">
          <Icon icon={Check} size={14} />
          {m.monat_alle_bestaetigt({ datum: datumText(bestaetigung().am) })}
        </Badge>
      </Show>
    )}
  </Show>
);

/** What an open month still waits for: an open shift, the end of the last one, a Soll */
const Offenes = (props: { person: PersonStand; vorbei: boolean }) => (
  <>
    <Show when={props.person.offeneTage.length > 0}>
      <Badge ton="warning">
        {m.monat_alle_offene_schicht({ tage: tageText(props.person.offeneTage) })}
      </Badge>
    </Show>
    <Show when={props.vorbei && props.person.abschliessbarAb}>
      {(ab) => <Badge>{m.monat_alle_ab({ zeit: zeitpunktText(ab()) })}</Badge>}
    </Show>
    <Show when={props.person.saldoMinuten === null}>
      <Badge>{m.monat_alle_ohne_soll()}</Badge>
    </Show>
  </>
);

const Stand = (props: { person: PersonStand; vorbei: boolean }) => (
  <div class="flex flex-wrap items-center gap-1">
    <Show
      when={props.person.abgeschlossenAm}
      fallback={
        <>
          <Bestaetigung person={props.person} />
          <Offenes person={props.person} vorbei={props.vorbei} />
        </>
      }
    >
      {(am) => (
        <Badge ton="success">
          <Icon icon={Check} size={14} />
          {m.monat_alle_abgeschlossen({ datum: datumText(am()) })}
        </Badge>
      )}
    </Show>
    <Show when={props.person.verstoesse > 0}>
      <Badge ton="danger">{m.monat_alle_verstoesse({ anzahl: props.person.verstoesse })}</Badge>
    </Show>
    <Show when={props.person.hinweise > 0}>
      <Badge ton="warning">{m.monat_alle_hinweise({ anzahl: props.person.hinweise })}</Badge>
    </Show>
  </div>
);

/**
 * Everyone's month by name (#213), never sorted by a figure (BetrVG § 87). A box to choose stands
 * only at a month that may be closed together with others; every name leads to the person's month.
 */
export const UebersichtTabelle = (props: {
  monat: Monat;
  vorbei: boolean;
  personen: PersonStand[];
  /** whether there is anything for the reader to choose */
  waehlbar: boolean;
  gewaehlt: ReadonlySet<string>;
  onWaehlen: (nutzerId: string, an: boolean) => void;
}) => (
  <div class="overflow-hidden rounded-xl border border-border bg-background">
    <Table beschriftung={m.monat_alle_titel()}>
      <Thead>
        <Tr>
          <Show when={props.waehlbar}>
            <Th class="w-px px-0">
              <span class="sr-only">{m.monat_alle_auswahl()}</span>
            </Th>
          </Show>
          <Th>{m.zeiten_person()}</Th>
          <Th class="max-md:hidden">{m.monat_alle_stand()}</Th>
          <Th class="text-end">{m.monat_saldo()}</Th>
        </Tr>
      </Thead>
      <Tbody>
        <For each={props.personen}>
          {(person) => (
            <Tr>
              <Show when={props.waehlbar}>
                <Td class="px-0">
                  <Show when={person.gesammelt}>
                    <Checkbox
                      class="size-11 justify-center"
                      aria-label={m.monat_alle_waehlen({ name: person.name })}
                      checked={props.gewaehlt.has(person.nutzerId)}
                      onChange={(event) =>
                        props.onWaehlen(person.nutzerId, event.currentTarget.checked)
                      }
                    />
                  </Show>
                </Td>
              </Show>
              <th scope="row" class="px-3 text-start font-medium max-md:py-1.5">
                <Link
                  to="/monat"
                  search={{ monat: props.monat, person: person.nutzerId }}
                  class="wrap-anywhere inline-flex min-h-11 items-center underline decoration-border underline-offset-4 hover:decoration-current"
                >
                  {person.name}
                </Link>
                {/* a phone has no room for a column of its own */}
                <div class="md:hidden">
                  <Stand person={person} vorbei={props.vorbei} />
                </div>
              </th>
              <Td class="py-1.5 max-md:hidden">
                <Stand person={person} vorbei={props.vorbei} />
              </Td>
              <Td class="text-end font-mono">
                <span dir="ltr">
                  {person.saldoMinuten === null ? "–" : saldoText(person.saldoMinuten)}
                </span>
              </Td>
            </Tr>
          )}
        </For>
      </Tbody>
    </Table>
  </div>
);
