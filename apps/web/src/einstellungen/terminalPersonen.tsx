import { Button, Dialog, Input, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { createSignal, createUniqueId, For, Loading, Show } from "solid-js";
import type { terminalRouten } from "../../../server/src/routes/terminals.ts";
import { abfrage, aenderung, daten } from "../abfragen/abfrage.ts";
import { alle, type Daten, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { anfrage, api, route } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { istWeg, Rueckfrage } from "../rahmen/rueckfrage.tsx";
import { type Ausweis, AusweisDialog } from "./ausweis.tsx";

type Person = Daten<typeof ressourcen.terminalPersonen>["personen"][number];

/** What a PIN or a QR code changes: the list of who stamps how */
const AENDERT = () => [alle(PFAD.terminalPersonen)];

const PIN_FEHLER: Record<string, () => string> = {
  pin_vergeben: () => m.terminal_pin_vergeben(),
  ungueltig: () => m.terminal_pin_ungueltig(),
};

/** Setting a PIN: typed once, sent once, never shown again (the server keeps hashes only) */
const PinDialog = (props: {
  person: Person | null;
  onSchliessen: () => void;
  onGesetzt: () => void;
}) => {
  const [fehler, setFehler] = createSignal("");
  const setzen = aenderung(
    (wahl: { nutzerId: string; pin: string }) =>
      api(`/api/v1/terminal/pins/${wahl.nutzerId}`, { method: "PUT", body: { pin: wahl.pin } }),
    AENDERT,
  );
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const pin = String(new FormData(form).get("pin") ?? "");
    const antwort = await setzen.mutate({ nutzerId: props.person?.nutzerId ?? "", pin });
    if (!antwort.ok) return setFehler((PIN_FEHLER[antwort.fehler] ?? m.fehler_speichern)());
    setFehler("");
    form.reset();
    props.onGesetzt();
  };
  return (
    <Dialog
      offen={props.person !== null}
      titel={m.terminal_pin_setzen_name({ name: props.person?.name ?? "" })}
      onSchliessen={() => {
        setFehler("");
        props.onSchliessen();
      }}
    >
      <form class="flex flex-col gap-3" onSubmit={absenden}>
        <Input
          label={m.terminal_pin_feld()}
          name="pin"
          type="password"
          inputmode="numeric"
          autocomplete="off"
          pattern="[0-9]{6,8}"
          required
          fehler={fehler()}
        />
        <div class="flex justify-end gap-2">
          <Button variant="outline" onClick={props.onSchliessen}>
            {m.abbrechen()}
          </Button>
          <Button type="submit" disabled={setzen.isPending}>
            {m.terminal_speichern()}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

/**
 * Who stamps at the terminal and how (S-801): the PIN, which alone recognises a person and is unique
 * in the business, and the QR code, issued for printing, issued anew or revoked
 */
export const TerminalPersonen = () => {
  const titel = createUniqueId();
  const abgefragt = abfrage(ressourcen.terminalPersonen);
  const personen = () => daten(abgefragt.data)?.personen ?? [];
  const [pinFuer, setPinFuer] = createSignal<Person | null>(null);
  /**
   * Issued and not seen yet, shown one after another: each is shown once and cannot come back. One a
   * person at most, as a newer code or its withdrawal ends the one before
   */
  const [ausweise, setAusweise] = createSignal<(Ausweis & { nutzerId: string })[]>([]);
  /** For whom a code is being issued: a second click would end the code the first one brings */
  const unterwegs = new Set<string>();
  const [fehler, setFehler] = createSignal("");
  const [frage, setFrage] = createSignal<{ person: Person; neu: boolean } | null>(null);
  const ausweisPfad = (person: Person) => `/api/v1/terminal/ausweise/${person.nutzerId}` as const;
  const ausstellung = aenderung(
    (person: Person) =>
      anfrage(route<typeof terminalRouten, "/ausweise/:nutzerId", "$post">(ausweisPfad(person)), {
        body: {},
      }),
    AENDERT,
  );
  const entzug = aenderung(
    (person: Person) => api(ausweisPfad(person), { method: "DELETE" }),
    AENDERT,
    { immer: true },
  );
  const ausstellen = async (person: Person) => {
    const { nutzerId, name } = person;
    if (unterwegs.has(nutzerId)) return;
    unterwegs.add(nutzerId);
    const antwort = await ausstellung.mutate(person).finally(() => unterwegs.delete(nutzerId));
    if (!antwort.ok) return setFehler(m.fehler_speichern());
    setFehler("");
    const neu = { nutzerId, name, wert: antwort.daten.wert };
    setAusweise((vorher) => [...vorher.filter((a) => a.nutzerId !== nutzerId), neu]);
  };
  const entziehen = async (person: Person) => {
    const antwort = await entzug.mutate(person);
    setFehler(istWeg(antwort) ? "" : m.fehler_speichern());
    if (istWeg(antwort))
      setAusweise((vorher) => vorher.filter((a) => a.nutzerId !== person.nutzerId));
  };
  return (
    <section class="flex flex-col gap-3">
      <h2 id={titel} tabindex={-1} class="font-semibold outline-hidden">
        {m.terminal_personen_titel()}
      </h2>
      <p class="text-muted-foreground">{m.terminal_personen_text()}</p>
      <Table beschriftung={m.terminal_personen_titel()}>
        <Thead>
          <Tr>
            <Th>{m.terminal_spalte_name()}</Th>
            <Th>{m.terminal_spalte_pin()}</Th>
            <Th>{m.terminal_spalte_qr()}</Th>
          </Tr>
        </Thead>
        <Tbody>
          <Loading>
            <For each={personen()} keyed={(person) => person.nutzerId}>
              {(person) => (
                <Tr>
                  <Td>{person().name}</Td>
                  <Td>
                    <span class="flex items-center gap-2">
                      {person().pin ? m.terminal_vorhanden() : m.terminal_fehlt()}
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={m.terminal_pin_setzen_name({ name: person().name })}
                        onClick={() => setPinFuer(person())}
                      >
                        {m.terminal_pin_setzen()}
                      </Button>
                    </span>
                  </Td>
                  <Td>
                    <span class="flex items-center gap-2">
                      {person().ausweis ? m.terminal_vorhanden() : m.terminal_fehlt()}
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={(person().ausweis
                          ? m.terminal_qr_neu_name
                          : m.terminal_qr_ausstellen_name)({ name: person().name })}
                        onClick={() =>
                          person().ausweis
                            ? setFrage({ person: person(), neu: true })
                            : void ausstellen(person())
                        }
                      >
                        {person().ausweis ? m.terminal_qr_neu() : m.terminal_qr_ausstellen()}
                      </Button>
                      <Show when={person().ausweis}>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={m.terminal_qr_entziehen_name({ name: person().name })}
                          onClick={() => setFrage({ person: person(), neu: false })}
                        >
                          {m.terminal_qr_entziehen()}
                        </Button>
                      </Show>
                    </span>
                  </Td>
                </Tr>
              )}
            </For>
          </Loading>
        </Tbody>
      </Table>
      <Fehler text={fehler()} />
      <PinDialog
        person={pinFuer()}
        onSchliessen={() => setPinFuer(null)}
        onGesetzt={() => setPinFuer(null)}
      />
      <Show when={frage()}>
        {(gestellt) => (
          <Rueckfrage
            titel={(gestellt().neu ? m.terminal_qr_neu_name : m.terminal_qr_entziehen_name)({
              name: gestellt().person.name,
            })}
            text={(gestellt().neu ? m.terminal_qr_neu_text : m.terminal_qr_entziehen_text)()}
            knopf={gestellt().neu ? m.terminal_qr_neu() : m.terminal_qr_entziehen()}
            ueberschrift={titel}
            laeuft={ausstellung.isPending || entzug.isPending}
            onJa={() => (gestellt().neu ? ausstellen : entziehen)(gestellt().person)}
            onSchliessen={() => setFrage(null)}
          />
        )}
      </Show>
      {/* after the question has closed, or its focus could not go back to the button */}
      <Show when={frage() ? null : ausweise()[0]} keyed>
        {(ausweis) => (
          <AusweisDialog
            ausweis={ausweis}
            onSchliessen={() => setAusweise((vorher) => vorher.filter((a) => a !== ausweis))}
          />
        )}
      </Show>
    </section>
  );
};
