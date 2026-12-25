import type { JSX } from "@solidjs/web";
import { ersterTag, type Monat } from "@soll/arbeitszeit";
import { Button, Dialog } from "@soll/ui";
import { createSignal, createUniqueId } from "solid-js";
import type { monatRouten } from "../../../server/src/routes/monat.ts";
import { aenderung } from "../abfragen/abfrage.ts";
import { PFAD, type Schluessel } from "../abfragen/schluessel.ts";
import { anfrage, type Route, route } from "../api.ts";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import { DatePicker } from "../rahmen/datePicker.tsx";
import { Fehler } from "../rahmen/karte.tsx";
import { ABSCHLIESSEN, type Gemeldet, MONAT_AENDERT } from "./quelle.ts";
import { FEHLER } from "./text.ts";

/** What a dialog sends: to which route, with what */
type Auftrag<T> = { ziel: Route<T>; body: unknown };

const GEGENEINTRAG = route<typeof monatRouten, "/gegeneintrag", "$post">(
  `${PFAD.monat}/gegeneintrag`,
);

/**
 * A dialog with a form that asks for a reason and sends it; closes once the server took it and the
 * month shows what changed
 */
export const GrundDialog = <T,>(props: {
  titel: string;
  text: string;
  knopf: string;
  felder?: (id: string) => JSX.Element;
  /** what to send, or nothing for input the server would refuse */
  anfrage: (daten: FormData, grund: string) => Auftrag<T> | null;
  onSchliessen: () => void;
  onGespeichert: (daten: T) => void;
  /** the words for an error the server names; those of the month by default */
  fehlerText?: Record<string, () => string>;
  /** the keys the step changes; the month's by default */
  betrifft?: readonly Schluessel[];
}) => {
  const [offen, setOffen] = createSignal(true);
  const [fehler, setFehler] = createSignal("");
  const senden = aenderung(
    (auftrag: Auftrag<T>) => anfrage(auftrag.ziel, { body: auftrag.body }),
    () => props.betrifft ?? MONAT_AENDERT,
  );
  const id = createUniqueId();
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    const daten = new FormData(event.currentTarget as HTMLFormElement);
    const grund = String(daten.get("grund") ?? "").trim();
    if (grund === "") return setFehler(m.monat_fehler_grund());
    const auftrag = props.anfrage(daten, grund);
    if (auftrag === null) return setFehler(m.fehler_speichern());
    const antwort = await senden.mutate(auftrag);
    const texte = props.fehlerText ?? FEHLER;
    if (!antwort.ok) return setFehler((texte[antwort.fehler] ?? (() => m.fehler_speichern()))());
    setOffen(false);
    props.onGespeichert(antwort.daten);
  };
  return (
    <Dialog offen={offen()} titel={props.titel} onSchliessen={props.onSchliessen}>
      <form class="flex flex-col gap-3" onSubmit={absenden} novalidate>
        <p class="text-muted-foreground">{props.text}</p>
        {props.felder?.(id)}
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-grund`} class="font-medium">
            {m.korrektur_grund()}
          </label>
          <textarea
            id={`${id}-grund`}
            name="grund"
            rows={2}
            maxlength={500}
            required
            class={`${feld} h-auto py-1.5`}
          />
        </div>
        <Fehler text={fehler()} />
        <div class="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button type="submit" disabled={senden.isPending}>
            {props.knopf}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

/** Closing without a valid confirmation of the person: only with a reason (docs/plan.md) */
export const OhneBestaetigungDialog = (props: {
  monat: Monat;
  nutzerId: string;
  name: string;
  onSchliessen: () => void;
  onGespeichert: (daten: Gemeldet) => void;
}) => (
  <GrundDialog
    titel={m.monat_ohne_titel()}
    text={m.monat_ohne_text({ name: props.name })}
    knopf={m.monat_abschliessen()}
    anfrage={(_, grund) => ({
      ziel: ABSCHLIESSEN,
      body: { monat: props.monat, nutzerId: props.nutzerId, grund },
    })}
    onSchliessen={props.onSchliessen}
    onGespeichert={props.onGespeichert}
  />
);

/**
 * A counter-entry to a day of a closed month: minutes with a sign and a reason; the month stays as
 * it was and keeps its Prüfwert (S-306)
 */
export const GegeneintragDialog = (props: {
  monat: Monat;
  nutzerId: string;
  onSchliessen: () => void;
  onGespeichert: () => void;
}) => (
  <GrundDialog
    titel={m.monat_gegeneintrag_titel()}
    text={m.monat_gegeneintrag_text()}
    knopf={m.korrektur_speichern()}
    felder={(id) => (
      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-tag`} class="font-medium">
            {m.monat_spalte_tag()}
          </label>
          <DatePicker id={`${id}-tag`} name="tag" defaultValue={ersterTag(props.monat)} required />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-minuten`} class="font-medium">
            {m.monat_gegeneintrag_minuten()}
          </label>
          <input id={`${id}-minuten`} name="minuten" type="number" step="1" class={feld} required />
        </div>
      </div>
    )}
    anfrage={(daten, grund) => {
      const minuten = Number(daten.get("minuten"));
      if (!Number.isSafeInteger(minuten) || minuten === 0) return null;
      return {
        ziel: GEGENEINTRAG,
        body: { nutzerId: props.nutzerId, tag: String(daten.get("tag")), minuten, grund },
      };
    }}
    onSchliessen={props.onSchliessen}
    onGespeichert={() => props.onGespeichert()}
  />
);
