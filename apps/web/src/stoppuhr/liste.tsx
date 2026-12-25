import { Badge, Button, Icon, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { Pencil, Trash2 } from "lucide";
import { For, Show } from "solid-js";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { FarbPunkt, farbeVon } from "../projekte/farbe.tsx";
import { uhrzeitText } from "../zeiten/text.ts";
import type { StoppuhrQuelle } from "./quelle.ts";
import { wahlText } from "./text.ts";
import type { Buchung, Luecke } from "./typen.ts";

const zeitText = (buchung: Buchung) =>
  buchung.ende === null
    ? m.stoppuhr_seit({ uhrzeit: uhrzeitText(buchung.beginn) })
    : `${uhrzeitText(buchung.beginn)}–${uhrzeitText(buchung.ende)}`;

/** The reference to the stamps: the shift a booking falls in, or none */
const schichtText = (buchung: Buchung) =>
  buchung.kommen
    ? m.stoppuhr_schicht({ uhrzeit: uhrzeitText(buchung.kommen.zeitpunkt) })
    : m.stoppuhr_ohne_schicht();

type BuchungProps = {
  quelle: StoppuhrQuelle;
  /** whether Soll records the person's working time, so the shift is named */
  mitSchicht: boolean;
  onAendern: (buchung: Buchung) => void;
  onEntfernen: (buchung: Buchung) => void;
};

const BuchungZeile = (props: BuchungProps & { buchung: Buchung }) => {
  const name = () => wahlText(props.quelle.projekte(), props.quelle.taetigkeiten(), props.buchung);
  return (
    <Tr>
      <Td class="whitespace-nowrap py-1.5">{zeitText(props.buchung)}</Td>
      <Td class="py-1.5">
        <span class="flex items-center gap-1.5">
          <FarbPunkt farbe={farbeVon(props.quelle.projekte(), props.buchung.projektId)} />
          {name()}
        </span>
        <span class="block text-[12px] text-muted-foreground">
          {[props.buchung.notiz, props.mitSchicht ? schichtText(props.buchung) : ""]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </Td>
      <Td class="py-1.5">{dauerText(props.buchung.minuten)}</Td>
      <Td>
        <Show
          when={props.buchung.abgerechnetAm === null}
          fallback={<Badge>{m.stoppuhr_abgerechnet()}</Badge>}
        >
          <div class="flex justify-end md:gap-1">
            <Button
              variant="icon"
              aria-label={m.buchung_aendern({ name: name() })}
              onClick={() => props.onAendern(props.buchung)}
            >
              <Icon icon={Pencil} />
            </Button>
            <Button
              variant="icon"
              aria-label={m.entfernen({ name: name() })}
              onClick={() => props.onEntfernen(props.buchung)}
            >
              <Icon icon={Trash2} />
            </Button>
          </div>
        </Show>
      </Td>
    </Tr>
  );
};

/** Stamped time without a booking: a quiet offer to book it, no warning (#197) */
const LueckeZeile = (props: { luecke: Luecke; onBuchen: (luecke: Luecke) => void }) => {
  const spanne = () => `${uhrzeitText(props.luecke.beginn)}–${uhrzeitText(props.luecke.ende)}`;
  return (
    <Tr class="text-muted-foreground">
      <Td class="whitespace-nowrap py-1.5">{spanne()}</Td>
      <Td class="py-1.5">{m.luecke_nicht_gebucht()}</Td>
      <Td class="py-1.5">{dauerText(props.luecke.minuten)}</Td>
      <Td class="py-1.5 text-end">
        <Button
          variant="outline"
          class="min-h-11 px-3 text-[13px] text-foreground md:h-8 md:min-h-8"
          aria-label={m.luecke_buchen_name({ zeit: spanne() })}
          onClick={() => props.onBuchen(props.luecke)}
        >
          {m.luecke_buchen()}
        </Button>
      </Td>
    </Tr>
  );
};

/**
 * The bookings of a day: time, what they are on with the note and the shift they fall in, their
 * minutes; change and remove until a booking is billed. The gaps stand between them in time order.
 */
export const BuchungListe = (
  props: BuchungProps & {
    buchungen: Buchung[];
    luecken: Luecke[];
    onBuchen: (luecke: Luecke) => void;
  },
) => {
  const zeilen = () => [...props.buchungen, ...props.luecken].sort((a, b) => a.beginn - b.beginn);
  return (
    <Table beschriftung={m.stoppuhr_buchungen()} class="max-md:[&_:is(td,th)]:px-1.5">
      <Thead>
        <Tr>
          <Th>{m.stoppuhr_spalte_zeit()}</Th>
          <Th>{m.stoppuhr_spalte_buchung()}</Th>
          <Th>{m.stoppuhr_spalte_dauer()}</Th>
          <Th>
            <span class="sr-only">{m.spalte_aktionen()}</span>
          </Th>
        </Tr>
      </Thead>
      <Tbody>
        <For each={zeilen()}>
          {(zeile) =>
            "buchungId" in zeile ? (
              <BuchungZeile
                buchung={zeile}
                quelle={props.quelle}
                mitSchicht={props.mitSchicht}
                onAendern={props.onAendern}
                onEntfernen={props.onEntfernen}
              />
            ) : (
              <LueckeZeile luecke={zeile} onBuchen={props.onBuchen} />
            )
          }
        </For>
      </Tbody>
    </Table>
  );
};
