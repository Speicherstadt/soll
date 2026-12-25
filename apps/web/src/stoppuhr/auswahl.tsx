import { createUniqueId, For, Show } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import type { Kunde, Projekt, Taetigkeit } from "../projekte/typen.ts";
import { taetigkeitName } from "../projekte/werte.ts";
import { auftragOffen } from "./buchbar.ts";
import { projektText } from "./text.ts";
import type { Wahl } from "./typen.ts";
import { zuletztAuftraege } from "./zuletzt.ts";

/**
 * The order and activity of a booking as two selects: the orders and activities in use, and the
 * one a booking already names even when archived since, so a change keeps it. Given the choices
 * booked last, the orders booked last head the order select, and choosing one of them preselects
 * the activity booked last on it.
 */
export const Auswahl = (props: {
  projekte: readonly Projekt[];
  kunden: readonly Kunde[];
  taetigkeiten: readonly Taetigkeit[];
  projektId?: string | null | undefined;
  taetigkeitId?: string | undefined;
  zuletzt?: readonly Wahl[] | undefined;
}) => {
  const id = createUniqueId();
  const projekte = () =>
    props.projekte.filter((p) => auftragOffen(p, props.kunden) || p.projektId === props.projektId);
  const taetigkeiten = () =>
    props.taetigkeiten.filter(
      (t) => t.archiviertAm === null || t.taetigkeitId === props.taetigkeitId,
    );
  const oben = () =>
    zuletztAuftraege(
      (props.zuletzt ?? []).filter(
        (wahl) =>
          (wahl.projektId === null || projekte().some((p) => p.projektId === wahl.projektId)) &&
          taetigkeiten().some((t) => t.taetigkeitId === wahl.taetigkeitId),
      ),
    );
  const weitere = () => projekte().filter((p) => !oben().some((o) => o.projektId === p.projektId));
  const ohneAuftragOben = () => oben().some((o) => o.projektId === null);
  const taetigkeitWaehlen = (select: HTMLSelectElement) => {
    const projektId = select.value || null;
    const zuletzt = oben().find((o) => o.projektId === projektId);
    const feldTaetigkeit = select.form?.elements.namedItem("taetigkeit");
    if (zuletzt && feldTaetigkeit instanceof HTMLSelectElement)
      feldTaetigkeit.value = zuletzt.taetigkeitId;
  };
  const option = (projektId: string | null) => (
    // selected on the option, not value on the select: the options change with what was booked
    // last, and a value set before they are there would be lost
    <option value={projektId ?? ""} selected={projektId === (props.projektId ?? null)}>
      {projektText(props.projekte, projektId)}
    </option>
  );
  return (
    <>
      <div class="flex flex-col gap-1.5">
        <label for={`${id}-auftrag`} class="font-medium">
          {m.stoppuhr_auftrag()}
        </label>
        <select
          id={`${id}-auftrag`}
          name="projekt"
          class={feld}
          onChange={(event) => taetigkeitWaehlen(event.currentTarget)}
        >
          <Show
            when={oben().length > 0}
            fallback={
              <>
                {option(null)}
                <For each={projekte()}>{(projekt) => option(projekt.projektId)}</For>
              </>
            }
          >
            <optgroup label={m.stoppuhr_zuletzt()}>
              <For each={oben()}>{(auftrag) => option(auftrag.projektId)}</For>
            </optgroup>
            <optgroup label={m.stoppuhr_weitere_auftraege()}>
              <Show when={!ohneAuftragOben()}>{option(null)}</Show>
              <For each={weitere()}>{(projekt) => option(projekt.projektId)}</For>
            </optgroup>
          </Show>
        </select>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for={`${id}-taetigkeit`} class="font-medium">
          {m.stoppuhr_taetigkeit()}
        </label>
        <select
          id={`${id}-taetigkeit`}
          name="taetigkeit"
          class={feld}
          required
          aria-describedby={taetigkeiten().length === 0 ? `${id}-keine` : undefined}
          value={props.taetigkeitId ?? taetigkeiten()[0]?.taetigkeitId ?? ""}
        >
          <For each={taetigkeiten()}>
            {(taetigkeit) => (
              <option value={taetigkeit.taetigkeitId}>{taetigkeitName(taetigkeit)}</option>
            )}
          </For>
        </select>
        <Show when={taetigkeiten().length === 0}>
          <p id={`${id}-keine`} class="text-muted-foreground text-sm">
            {m.taetigkeit_keine()}
          </p>
        </Show>
      </div>
    </>
  );
};

/** The order and activity a form names */
export const wahlAus = (daten: FormData) => ({
  projektId: String(daten.get("projekt") ?? "") || null,
  taetigkeitId: String(daten.get("taetigkeit") ?? ""),
});
