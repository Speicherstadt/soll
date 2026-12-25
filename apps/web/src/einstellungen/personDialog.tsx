import type { JSX } from "@solidjs/web";
import { tagInBerlin } from "@soll/arbeitszeit";
import { CSV_ROLLEN, type CsvRolle } from "@soll/import";
import { Button, Dialog } from "@soll/ui";
import { useNavigate } from "@tanstack/solid-router";
import { createSignal, For, Show, untrack } from "solid-js";
import { schreiben } from "../abfragen/abfrage.ts";
import { type Daten, PFAD, type ressourcen } from "../abfragen/schluessel.ts";
import { api } from "../api.ts";
import { Feld } from "../dienstplan/felder.tsx";
import { ROLLEN_NAMEN } from "../einrichtung/namen.ts";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import { datumText } from "../projekte/werte.ts";
import { DatePicker } from "../rahmen/datePicker.tsx";
import { Fehler } from "../rahmen/karte.tsx";
import { aktuellerBetrieb, sitzungNeu } from "../sitzung/sitzung.ts";
import { fehlerText } from "./personenText.ts";

export type Mitglied = Daten<typeof ressourcen.mitglieder>["mitglieder"][number];

/** Roles a planner may give (PLANER_DARF in auth/rollen.ts); the owner gives every role */
export const PLANER_ROLLEN: readonly CsvRolle[] = ["mitarbeiter", "extern"];

type Weg = "rolle" | "austritt" | "stempelausnahme";

/**
 * Changes one person. Every list of people may show the change (times, terminal, schedule), so
 * everything loaded so far is asked again; who changed themselves starts anew with their new rights
 */
const useAendern = (mitglied: () => Mitglied, fertig: () => void) => {
  const navigate = useNavigate();
  const [fehler, setFehler] = createSignal("");
  const senden = schreiben(() => [[]], { immer: true });
  const aendern = async (weg: Weg, method: "PUT" | "DELETE", body?: unknown) => {
    const { nutzerId, name } = mitglied();
    const selbst = nutzerId === aktuellerBetrieb()?.nutzerId;
    const antwort = await senden.mutate(() =>
      api(`${PFAD.mitglieder}/${nutzerId}/${weg}`, { method, body }),
    );
    if (!antwort.ok) return setFehler(fehlerText(antwort.fehler, name));
    fertig();
    if (!selbst) return;
    await sitzungNeu();
    await navigate({ to: "/" });
  };
  return { aendern, fehler, laeuft: () => senden.isPending };
};

/**
 * Marks an owner who does not stamp (#141) and says whom that is for. Only an owner sees it, and only
 * for a person who is an owner and nothing else; the server refuses it for everyone else
 */
const StempeltNicht = (props: {
  ab: string | null;
  laeuft: boolean;
  onAendern: (method: "PUT" | "DELETE") => void;
}) => (
  <section class="flex flex-col items-start gap-2 rounded-lg border border-border p-3">
    <h3 class="font-medium">
      {props.ab === null
        ? m.person_stempelt_nicht()
        : m.person_stempelt_nicht_seit({ tag: datumText(props.ab) })}
    </h3>
    <p class="text-muted-foreground">{m.person_stempelt_nicht_text()}</p>
    <p>{m.person_stempelt_nicht_grenze()}</p>
    <Button
      variant="outline"
      class="h-auto! min-h-9 max-w-full whitespace-normal! py-1.5"
      disabled={props.laeuft}
      onClick={() => props.onAendern(props.ab === null ? "PUT" : "DELETE")}
    >
      {props.ab === null ? m.person_stempelt_nicht_setzen() : m.person_stempelt_nicht_beenden()}
    </Button>
  </section>
);

/** A person's username, role and the way to their last day (#180) */
export const PersonDialog = (props: {
  mitglied: Mitglied;
  inhaber: boolean;
  onAustritt: () => void;
  onSchliessen: () => void;
}) => {
  const rollen = () => (props.inhaber ? CSV_ROLLEN : PLANER_ROLLEN);
  const [rolle, setRolle] = createSignal(untrack(() => props.mitglied.rolle));
  // closed by the browser first, so the focus goes back to the button that opened it
  const [offen, setOffen] = createSignal(true);
  const [zumAustritt, setZumAustritt] = createSignal(false);
  const { aendern, fehler, laeuft } = useAendern(
    () => props.mitglied,
    () => setOffen(false),
  );
  const speichern = (event: SubmitEvent) => {
    event.preventDefault();
    void aendern("rolle", "PUT", { rolle: rolle() });
  };
  return (
    <Dialog
      offen={offen()}
      titel={props.mitglied.name}
      onSchliessen={() => (zumAustritt() ? props.onAustritt() : props.onSchliessen())}
    >
      <form class="flex flex-col gap-4" onSubmit={speichern}>
        <Show when={props.mitglied.benutzername}>
          {(benutzername) => <p>{m.person_benutzername({ benutzername: benutzername() })}</p>}
        </Show>
        <Feld
          label={m.person_rolle()}
          hinweis={m.person_rolle_hinweis()}
          kind={(id, hinweisId) => (
            <select
              id={id}
              aria-describedby={hinweisId}
              class={feld}
              value={rolle()}
              onChange={(event) => setRolle(event.currentTarget.value)}
            >
              <For each={rollen()}>
                {(wert) => <option value={wert}>{ROLLEN_NAMEN[wert]()}</option>}
              </For>
            </select>
          )}
        />
        <Show when={props.inhaber && props.mitglied.rolle === "inhaber"}>
          <StempeltNicht
            ab={props.mitglied.stempeltNichtAb}
            laeuft={laeuft()}
            onAendern={(method) => void aendern("stempelausnahme", method)}
          />
        </Show>
        <Fehler text={fehler()} />
        <div class="flex flex-wrap justify-end gap-2">
          <Show when={props.inhaber}>
            <Button
              variant="outline"
              class="me-auto"
              onClick={() => {
                setZumAustritt(true);
                setOffen(false);
              }}
            >
              {props.mitglied.letzterTag ? m.austritt_aendern() : m.austritt_eintragen()}
            </Button>
          </Show>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button type="submit" disabled={laeuft() || rolle() === props.mitglied.rolle}>
            {m.person_rolle_speichern()}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

const Folge = (props: { titel: string; children: JSX.Element }) => (
  <div class="flex flex-col gap-0.5">
    <h3 class="font-medium">{props.titel}</h3>
    <p class="text-muted-foreground">{props.children}</p>
  </div>
);

/**
 * A person's last day: what ends after it and what stays, said before it is entered; a day entered
 * by mistake is changed or taken back here too
 */
export const AustrittDialog = (props: { mitglied: Mitglied; onSchliessen: () => void }) => {
  const [tag, setTag] = createSignal(
    untrack(() => props.mitglied.letzterTag ?? tagInBerlin(Date.now())),
  );
  // closed by the browser first, so the focus goes back to the button that opened it
  const [offen, setOffen] = createSignal(true);
  const { aendern, fehler, laeuft } = useAendern(
    () => props.mitglied,
    () => setOffen(false),
  );
  const speichern = (event: SubmitEvent) => {
    event.preventDefault();
    void aendern("austritt", "PUT", { letzterTag: tag() });
  };
  return (
    <Dialog
      offen={offen()}
      titel={m.austritt_titel({ name: props.mitglied.name })}
      onSchliessen={props.onSchliessen}
    >
      <form class="flex flex-col gap-4" onSubmit={speichern}>
        <Feld
          label={m.austritt_tag()}
          hinweis={m.austritt_tag_hinweis()}
          kind={(id) => <DatePicker id={id} value={tag()} onValue={setTag} required />}
        />
        <Folge titel={m.austritt_endet_titel()}>{m.austritt_endet()}</Folge>
        <Folge titel={m.austritt_bleibt_titel()}>{m.austritt_bleibt()}</Folge>
        <p class="text-muted-foreground">{m.austritt_offline()}</p>
        <Fehler text={fehler()} />
        <div class="flex flex-wrap justify-end gap-2">
          <Show when={props.mitglied.letzterTag}>
            <Button
              variant="outline"
              class="me-auto"
              disabled={laeuft()}
              onClick={() => void aendern("austritt", "DELETE")}
            >
              {m.austritt_zuruecknehmen()}
            </Button>
          </Show>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button type="submit" disabled={laeuft() || tag() === props.mitglied.letzterTag}>
            {props.mitglied.letzterTag ? m.austritt_aendern() : m.austritt_eintragen()}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
