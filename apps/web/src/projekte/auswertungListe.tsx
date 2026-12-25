import { istFesteTaetigkeit } from "@soll/arbeitszeit";
import { Badge, Icon, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { ChevronRight } from "lucide";
import { For, Show } from "solid-js";
import { dauerText, euroText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import { uhrzeitText } from "../zeiten/text.ts";
import {
  type AuftragGruppe,
  type AuswertungBuchung,
  abrechenbar,
  type KundeGruppe,
  type Stand,
} from "./auswertungDaten.ts";
import { STAND_TEXT } from "./auswertungFilter.tsx";
import { datumText, taetigkeitName } from "./werte.ts";

const TON: Record<Stand, "neutral" | "warning" | "success"> = {
  offen: "warning",
  im_nachweis: "neutral",
  abgerechnet: "success",
};

const euro = (cent: number) => euroText(cent, getLocale());

const mitNummer = (teil: { name: string; nummer: string }) =>
  [teil.name, teil.nummer].filter(Boolean).join(" · ");

/** The amount of a booking: none for internal time and an activity not billed, "nicht hinterlegt" without a rate */
const betragText = (b: AuswertungBuchung) => {
  if (b.cent !== null && b.cent !== undefined) return euro(b.cent);
  return abrechenbar(b) ? m.auswertung_nicht_hinterlegt() : "";
};

/** Hours and, with money, the amount of a group, at the end of its line; numbers never mirror */
export const Summe = (props: {
  minuten: number;
  cent: number;
  ohneSatz: boolean;
  mitGeld: boolean;
}) => (
  <span dir="ltr" class="flex shrink-0 items-baseline gap-3 tabular-nums">
    <span>{dauerText(props.minuten)}</span>
    <Show when={props.mitGeld}>
      <span class="flex min-w-24 flex-col items-end">
        <span>{euro(props.cent)}</span>
        {/* the amount lacks what has no rate: say so instead of letting 0,00 € look complete */}
        <Show when={props.ohneSatz}>
          <span class="font-normal text-[12px] text-muted-foreground">
            {m.auswertung_nicht_hinterlegt()}
          </span>
        </Show>
      </span>
    </Show>
  </span>
);

const Buchungen = (props: { gruppe: AuftragGruppe; name: string; mitGeld: boolean }) => (
  <Table beschriftung={m.auswertung_buchungen_von({ name: props.name })}>
    <Thead>
      <Tr>
        <Th>{m.nachweis_spalte_tag()}</Th>
        <Th>{m.nachweis_spalte_taetigkeit()}</Th>
        <Th class="text-end">{m.nachweis_spalte_dauer()}</Th>
        <Show when={props.mitGeld}>
          <Th class="text-end">{m.auswertung_spalte_betrag()}</Th>
        </Show>
      </Tr>
    </Thead>
    <Tbody>
      <For each={props.gruppe.buchungen}>
        {(b) => (
          <Tr>
            <Td class="py-1.5">
              <span class="block">{datumText(b.tag)}</span>
              <span class="block text-[12px] text-muted-foreground tabular-nums">
                {/* the span reads left to right also in Arabic: begin before end */}
                <span dir="ltr">{`${uhrzeitText(b.beginn)}–${uhrzeitText(b.ende)}`}</span>
                {` · ${b.person.name}`}
              </span>
            </Td>
            <Td class="py-1.5">
              <span class="flex flex-wrap items-center gap-2">
                <span>
                  {taetigkeitName({
                    ...b.taetigkeit,
                    fest: istFesteTaetigkeit(b.taetigkeit.taetigkeitId),
                  })}
                </span>
                <Badge ton={TON[b.stand]}>{STAND_TEXT[b.stand]()}</Badge>
              </span>
              <Show when={b.notiz}>
                <span class="block text-[12px] text-muted-foreground">{b.notiz}</span>
              </Show>
            </Td>
            <Td class="py-1.5 text-end tabular-nums">
              <span dir="ltr">{dauerText(b.minuten)}</span>
            </Td>
            <Show when={props.mitGeld}>
              <Td class="py-1.5 text-end tabular-nums">
                <span dir="ltr">{betragText(b)}</span>
              </Td>
            </Show>
          </Tr>
        )}
      </For>
    </Tbody>
  </Table>
);

/** An order folded away: its name and sums; open it for every booking with its note */
const Auftrag = (props: { gruppe: AuftragGruppe; mitGeld: boolean; offen: boolean }) => {
  const name = () =>
    props.gruppe.auftrag ? mitNummer(props.gruppe.auftrag) : m.auswertung_ohne_auftrag();
  return (
    <details class="group rounded-lg border border-border" open={props.offen}>
      <summary class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-accent">
        <span class="flex items-center gap-2 font-medium">
          <Icon
            icon={ChevronRight}
            class="shrink-0 transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
          />
          {name()}
        </span>
        <Summe {...props.gruppe} mitGeld={props.mitGeld} />
      </summary>
      <div class="border-border border-t px-3 pb-2">
        <Buchungen gruppe={props.gruppe} name={name()} mitGeld={props.mitGeld} />
      </div>
    </details>
  );
};

/**
 * The bookings customer → order → booking (#140): a heading per customer with its sums, each order
 * folded; only one order shown at all, it opens by itself
 */
export const AuswertungListe = (props: { gruppen: KundeGruppe[]; mitGeld: boolean }) => {
  const nurEiner = () => props.gruppen.length === 1 && props.gruppen[0]?.auftraege.length === 1;
  return (
    <div class="flex flex-col gap-5">
      <For each={props.gruppen}>
        {(gruppe) => (
          <section class="flex flex-col gap-2">
            {/* px-3 and the border's width as in the order's line, so the sums line up */}
            <div class="flex items-center justify-between gap-3 border-transparent border-x px-3 font-semibold">
              <h3>{gruppe.kunde ? mitNummer(gruppe.kunde) : m.auswertung_ohne_kunde()}</h3>
              <Summe {...gruppe} mitGeld={props.mitGeld} />
            </div>
            <For each={gruppe.auftraege}>
              {(auftrag) => <Auftrag gruppe={auftrag} mitGeld={props.mitGeld} offen={nurEiner()} />}
            </For>
          </section>
        )}
      </For>
    </div>
  );
};
