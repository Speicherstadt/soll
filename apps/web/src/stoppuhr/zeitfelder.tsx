import { eingabeInBerlin, plusTage } from "@soll/arbeitszeit";
import { DatePicker, Input, TimePicker } from "@soll/ui";
import { createSignal, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { minuteAus } from "../zeiten/aktionen.ts";
import { dauerAus, endeNachDauer } from "./dauer.ts";

/**
 * The instants a form names on a Berlin clock: an end before the begin lies on the next day (a
 * night shift); null for a time the day does not have
 */
const spanneAus = (daten: FormData, laeuft: boolean) => {
  const datum = String(daten.get("datum") ?? "");
  const von = minuteAus(String(daten.get("beginn") ?? ""));
  if (von === null) return null;
  const beginn = eingabeInBerlin(datum, von);
  if (beginn === null) return null;
  if (laeuft) return { beginn };
  const bis = minuteAus(String(daten.get("ende") ?? ""));
  if (bis === null) return null;
  const ende = eingabeInBerlin(bis <= von ? plusTage(datum, 1) : datum, bis);
  return ende === null ? null : { beginn, ende };
};

/**
 * The date and times of a booking as typed: a duration, once typed, names the end until the end is
 * typed again. `start` gives the fields to begin with (HH:MM or empty).
 */
export const zeitEingabe = (start: () => { tag: string; beginn: string; ende: string }) => {
  const [datum, setDatum] = createSignal(() => start().tag);
  const [beginn, setBeginn] = createSignal(() => start().beginn);
  const [ende, setEnde] = createSignal(() => start().ende);
  const [dauer, setDauer] = createSignal("");
  const [dauerFehler, setDauerFehler] = createSignal("");
  const mitDauer = () => dauer().trim() !== "";
  const nachDauer = () => (mitDauer() ? endeNachDauer(datum(), beginn(), dauer()) : null);
  return {
    datum,
    setDatum,
    beginn,
    setBeginn,
    dauer,
    dauerFehler,
    endeFeld: () => nachDauer()?.feld ?? ende(),
    naechsterTag: () => {
      const berechnet = nachDauer();
      if (berechnet) return berechnet.naechsterTag;
      const von = minuteAus(beginn());
      const bis = minuteAus(ende());
      return von !== null && bis !== null && bis <= von;
    },
    endeTippen: (wert: string) => {
      setEnde(wert);
      setDauer("");
      setDauerFehler("");
    },
    dauerTippen: (wert: string) => {
      setDauer(wert);
      setDauerFehler("");
    },
    /**
     * The instants to send, from the duration once typed, else from the form; "dauer" for a duration
     * it cannot read (marked at its field), null for a date or time it cannot read
     */
    spanne: (daten: FormData, laeuft: boolean) => {
      if (!mitDauer()) return spanneAus(daten, laeuft);
      if (dauerAus(dauer()) === null) {
        setDauerFehler(m.buchung_fehler_dauer());
        return "dauer" as const;
      }
      const berechnet = nachDauer();
      return berechnet && { beginn: berechnet.beginn, ende: berechnet.ende };
    },
  };
};

export type ZeitEingabe = ReturnType<typeof zeitEingabe>;

/** Date, begin, and for a finished booking end and duration (`dauerVorher` shown until one is typed) */
export const Zeitfelder = (props: {
  id: string;
  eingabe: ZeitEingabe;
  laeuft: boolean;
  dauerVorher: string;
}) => (
  <>
    <div class="flex flex-col gap-1.5">
      <label for={`${props.id}-datum`} class="font-medium">
        {m.buchung_datum()}
      </label>
      <DatePicker
        id={`${props.id}-datum`}
        name="datum"
        value={props.eingabe.datum()}
        onValue={props.eingabe.setDatum}
        required
      />
    </div>
    <div class="grid grid-cols-2 items-start gap-3 sm:grid-cols-3">
      <div class="flex flex-col gap-1.5">
        <label for={`${props.id}-beginn`} class="font-medium">
          {m.buchung_beginn()}
        </label>
        <TimePicker
          id={`${props.id}-beginn`}
          name="beginn"
          value={props.eingabe.beginn()}
          onValue={props.eingabe.setBeginn}
          required
        />
      </div>
      <Show when={!props.laeuft}>
        <div class="flex flex-col gap-1.5">
          <label for={`${props.id}-ende`} class="font-medium">
            {m.buchung_ende()}
          </label>
          <TimePicker
            id={`${props.id}-ende`}
            name="ende"
            value={props.eingabe.endeFeld()}
            onValue={props.eingabe.endeTippen}
            required
          />
          {/* always there, so a screen reader hears the end move to the next day */}
          <p aria-live="polite" class="text-[12px] text-muted-foreground empty:hidden">
            {props.eingabe.naechsterTag() ? m.buchung_naechster_tag() : ""}
          </p>
        </div>
        <Input
          label={m.buchung_dauer()}
          hinweis={props.eingabe.dauerFehler() ? "" : m.buchung_dauer_hinweis()}
          fehler={props.eingabe.dauerFehler()}
          class="[&_input]:font-mono [&_input]:text-[13px] [&_input]:tabular-nums"
          name="dauer"
          placeholder={props.dauerVorher}
          autocomplete="off"
          value={props.eingabe.dauer()}
          onInput={(e) => props.eingabe.dauerTippen(e.currentTarget.value)}
        />
      </Show>
    </div>
  </>
);
