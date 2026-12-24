import type { JSX } from "@solidjs/web";
import { istTag, tagInBerlin } from "@soll/arbeitszeit";
import { Icon } from "@soll/ui";
import { ChevronRight } from "lucide";
import { createUniqueId, For, Show } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { Auswahl } from "../monat/auswahl.tsx";
import { m } from "../paraglide/messages.js";
import { DatePicker } from "../rahmen/datePicker.tsx";
import {
  type AuswertungSuche,
  monatsSpanne,
  type SetzeSuche,
  STAENDE,
  type Stand,
  spanneVon,
} from "./auswertungDaten.ts";
import type { ProjektQuelle } from "./quelle.ts";
import { taetigkeitName } from "./werte.ts";

export const STAND_TEXT: Record<Stand, () => string> = {
  offen: m.auswertung_stand_offen,
  im_nachweis: m.auswertung_stand_im_nachweis,
  abgerechnet: m.auswertung_stand_abgerechnet,
};

/** A labelled field in the row of filters */
const Feld = (props: { id: string; label: string; children: JSX.Element }) => (
  <div class="flex flex-col gap-1.5 md:min-w-36 md:flex-1 md:basis-36">
    <label for={props.id} class="font-medium">
      {props.label}
    </label>
    {props.children}
  </div>
);

/** A native select with "all" first; choosing "all" clears the filter */
const Wahl = (props: {
  id: string;
  label: string;
  alle: string;
  wert: string | undefined;
  optionen: readonly { wert: string; text: string }[];
  onWert: (wert: string | undefined) => void;
}) => (
  <Feld id={props.id} label={props.label}>
    <select
      id={props.id}
      class={feld}
      value={props.wert ?? ""}
      onChange={(event) => props.onWert(event.currentTarget.value || undefined)}
    >
      <option value="">{props.alle}</option>
      <For each={props.optionen}>{(o) => <option value={o.wert}>{o.text}</option>}</For>
    </select>
  </Feld>
);

/** The month of the evaluation, back and forth: sets the span to that whole month */
export const AuswertungMonat = (props: {
  spanne: { von: string; bis: string };
  setze: (teil: AuswertungSuche) => void;
}) => (
  <Auswahl
    monat={props.spanne.von.slice(0, 7)}
    onMonat={(monat) => props.setze(monatsSpanne(monat))}
  />
);

// shortcut: open or folded is decided once when the tab opens, not again on a resize
const breit = () => window.matchMedia("(min-width: 768px)").matches;

/**
 * What the evaluation shows (#140): any days, customer, order, activity, state and, only while the
 * business shows numbers per person, the person. Folded on phones, so the sums come first.
 */
export const AuswertungFilter = (props: {
  quelle: ProjektQuelle;
  suche: AuswertungSuche;
  spanne: { von: string; bis: string };
  mitPerson: boolean;
  setze: SetzeSuche;
}) => {
  const id = createUniqueId();
  // the other day from the router: the one on screen may still be the last while the next loads
  const setzeSpanne = (teil: { von: string } | { bis: string }) =>
    props.setze((alt) => ({ ...spanneVon(alt, tagInBerlin(Date.now())), ...teil }));
  const auftraege = () =>
    props.quelle
      .projekte()
      .filter((p) => props.suche.kunde === undefined || p.kundeId === props.suche.kunde);
  return (
    <details class="group" open={breit()}>
      <summary class="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 font-medium">
        <Icon
          icon={ChevronRight}
          class="transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
        />
        {m.auswertung_filter()}
      </summary>
      <div class="flex flex-col gap-3 pt-2 md:flex-row md:flex-wrap md:items-end">
        <Feld id={`${id}-start`} label={m.nachweis_von()}>
          <DatePicker
            id={`${id}-start`}
            value={props.spanne.von}
            onValue={(von) => istTag(von) && setzeSpanne({ von })}
          />
        </Feld>
        <Feld id={`${id}-ende`} label={m.nachweis_bis()}>
          <DatePicker
            id={`${id}-ende`}
            value={props.spanne.bis}
            onValue={(bis) => istTag(bis) && setzeSpanne({ bis })}
          />
        </Feld>
        <Wahl
          id={`${id}-kunde`}
          label={m.auswertung_kunde()}
          alle={m.auswertung_alle()}
          wert={props.suche.kunde}
          optionen={props.quelle.kunden().map((k) => ({ wert: k.kundeId, text: k.name }))}
          onWert={(kunde) => props.setze({ kunde, auftrag: undefined })}
        />
        <Wahl
          id={`${id}-auftrag`}
          label={m.nachweis_auftrag()}
          alle={m.auswertung_alle()}
          wert={props.suche.auftrag}
          optionen={auftraege().map((p) => ({ wert: p.projektId, text: p.name }))}
          onWert={(auftrag) => props.setze({ auftrag })}
        />
        <Wahl
          id={`${id}-taetigkeit`}
          label={m.auswertung_taetigkeit()}
          alle={m.auswertung_alle()}
          wert={props.suche.taetigkeit}
          optionen={props.quelle.taetigkeiten().map((t) => ({
            wert: t.taetigkeitId,
            text: taetigkeitName(t),
          }))}
          onWert={(taetigkeit) => props.setze({ taetigkeit })}
        />
        <Wahl
          id={`${id}-stand`}
          label={m.auswertung_stand()}
          alle={m.auswertung_alle()}
          wert={props.suche.stand}
          optionen={STAENDE.map((stand) => ({ wert: stand, text: STAND_TEXT[stand]() }))}
          onWert={(stand) => props.setze({ stand: stand as Stand | undefined })}
        />
        <Show when={props.mitPerson}>
          <Wahl
            id={`${id}-person`}
            label={m.nachweis_person()}
            alle={m.auswertung_alle()}
            wert={props.suche.person}
            optionen={props.quelle.personen().map((p) => ({ wert: p.nutzerId, text: p.name }))}
            onWert={(person) => props.setze({ person })}
          />
        </Show>
      </div>
    </details>
  );
};
