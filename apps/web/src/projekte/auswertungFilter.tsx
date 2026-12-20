import type { JSX } from "@solidjs/web";
import { DatePicker } from "@soll/ui";
import { createUniqueId, For, Show } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { Auswahl } from "../monat/auswahl.tsx";
import { m } from "../paraglide/messages.js";
import { type AuswertungSuche, monatsSpanne, STAENDE, type Stand } from "./auswertungDaten.ts";
import type { ProjektQuelle } from "./quelle.ts";
import { taetigkeitName } from "./werte.ts";

export const STAND_TEXT: Record<Stand, () => string> = {
  offen: m.auswertung_stand_offen,
  im_nachweis: m.auswertung_stand_im_nachweis,
  abgerechnet: m.auswertung_stand_abgerechnet,
};

/** A labelled field in the row of filters */
const Feld = (props: { id: string; label: string; children: JSX.Element }) => (
  <div class="flex flex-col gap-1.5 md:w-48">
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

/**
 * What the evaluation shows (#140): the span (a month back and forth, or any days), customer,
 * order, activity, state and, only while the business shows numbers per person, the person
 */
export const AuswertungFilter = (props: {
  quelle: ProjektQuelle;
  suche: AuswertungSuche;
  spanne: { von: string; bis: string };
  mitPerson: boolean;
  setze: (teil: AuswertungSuche) => void;
}) => {
  const id = createUniqueId();
  const auftraege = () =>
    props.quelle
      .projekte()
      .filter((p) => props.suche.kunde === undefined || p.kundeId === props.suche.kunde);
  return (
    <div class="flex flex-col gap-3">
      <Auswahl
        personen={[]}
        nutzerId={undefined}
        monat={props.spanne.von.slice(0, 7)}
        onPerson={() => undefined}
        onMonat={(monat) => props.setze(monatsSpanne(monat))}
      />
      <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <Feld id={`${id}-start`} label={m.nachweis_von()}>
          <DatePicker
            id={`${id}-start`}
            value={props.spanne.von}
            onValue={(von) => props.setze({ von, bis: props.spanne.bis })}
          />
        </Feld>
        <Feld id={`${id}-ende`} label={m.nachweis_bis()}>
          <DatePicker
            id={`${id}-ende`}
            value={props.spanne.bis}
            onValue={(bis) => props.setze({ von: props.spanne.von, bis })}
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
            alle={m.nachweis_alle()}
            wert={props.suche.person}
            optionen={props.quelle.personen().map((p) => ({ wert: p.nutzerId, text: p.name }))}
            onWert={(person) => props.setze({ person })}
          />
        </Show>
      </div>
    </div>
  );
};
