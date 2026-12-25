import { Badge, Button, Icon, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { KeyRound, Pencil } from "lucide";
import { createSignal, For, Loading, Show } from "solid-js";
import type { mitgliederRouten } from "../../../server/src/routes/mitglieder.ts";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { anfrage, route } from "../api.ts";
import { LinkFeld } from "../einrichtung/linkFeld.tsx";
import { m } from "../paraglide/messages.js";
import { datumText } from "../projekte/werte.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { Ausgeschiedene } from "./ausgeschiedene.tsx";
import { AustrittDialog, type Mitglied, PersonDialog } from "./personDialog.tsx";
import { fehlerText, rollenText } from "./personenText.ts";

/** A link to reset a member's password, shown once (#208) */
const passwortLink = (nutzerId: string) =>
  route<typeof mitgliederRouten, "/:nutzerId/passwortlink", "$post">(
    `${PFAD.mitglieder}/${nutzerId}/passwortlink`,
  );

/**
 * The business's people, their role and last day (#180). The owner helps someone who forgot their
 * password with a link; for their own account there is "change password", and the server refuses
 * everyone else
 */
export const PersonenListe = (props: { inhaber: boolean }) => {
  const abgefragt = abfrage(ressourcen.mitglieder);
  const mitglieder = () => daten(abgefragt.data)?.mitglieder ?? [];
  const aktuelle = () => mitglieder().filter((mitglied) => !mitglied.ausgeschieden);
  const ausgeschiedene = () => mitglieder().filter((mitglied) => mitglied.ausgeschieden);
  const [offen, setOffen] = createSignal<{ mitglied: Mitglied; austritt: boolean } | null>(null);
  const [link, setLink] = createSignal<{ name: string; link: string } | null>(null);
  const [fehler, setFehler] = createSignal("");
  const [arbeitet, setArbeitet] = createSignal(false);
  const zuruecksetzen = async ({ nutzerId, name }: Mitglied) => {
    // a second click would end the link of the first
    if (arbeitet()) return;
    setArbeitet(true);
    const antwort = await anfrage(passwortLink(nutzerId), { method: "POST" });
    setArbeitet(false);
    setLink(antwort.ok ? { name, link: antwort.daten.link } : null);
    setFehler(antwort.ok ? "" : fehlerText(antwort.fehler, name));
  };
  return (
    <>
      <Table beschriftung={m.personen_titel()}>
        <Thead>
          <Tr>
            <Th>{m.person_name()}</Th>
            <Th>{m.person_rolle()}</Th>
            <Th>
              <span class="sr-only">{m.spalte_aktionen()}</span>
            </Th>
          </Tr>
        </Thead>
        <Tbody>
          <Loading>
            <For each={aktuelle()} keyed={(mitglied) => mitglied.nutzerId}>
              {(mitglied) => (
                <Tr>
                  <Td>
                    <span class="me-2">{mitglied().name}</span>
                    <Show when={mitglied().letzterTag}>
                      {(tag) => <Badge>{m.person_letzter_tag({ tag: datumText(tag()) })}</Badge>}
                    </Show>
                    <Show when={mitglied().stempeltNichtAb}>
                      <Badge>{m.person_stempelt_nicht()}</Badge>
                    </Show>
                  </Td>
                  <Td>{rollenText(mitglied().rolle)}</Td>
                  <Td class="py-1 text-end">
                    {/* on a phone the words would push the names out of the table */}
                    <span class="inline-flex gap-2">
                      <Show
                        when={props.inhaber && mitglied().nutzerId !== aktuellerBetrieb()?.nutzerId}
                      >
                        <Button
                          variant="outline"
                          aria-label={m.passwort_zuruecksetzen_fuer({ name: mitglied().name })}
                          disabled={arbeitet()}
                          onClick={() => zuruecksetzen(mitglied())}
                        >
                          <Icon icon={KeyRound} class="sm:hidden" />
                          <span class="max-sm:hidden">{m.passwort_zuruecksetzen()}</span>
                        </Button>
                      </Show>
                      <Show when={mitglied().rolleAenderbar}>
                        <Button
                          variant="outline"
                          aria-label={m.person_bearbeiten_fuer({ name: mitglied().name })}
                          onClick={() => setOffen({ mitglied: mitglied(), austritt: false })}
                        >
                          <Icon icon={Pencil} class="sm:hidden" />
                          <span class="max-sm:hidden">{m.person_bearbeiten()}</span>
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
      <Loading>
        <Fehler text={abgefragt.data.ok ? "" : m.laden_fehler()} />
      </Loading>
      <Show when={link()}>
        {(neu) => (
          <div class="flex flex-col gap-2 rounded-lg border border-border p-3">
            <p role="status">{m.passwort_link_text({ name: neu().name })}</p>
            <LinkFeld name={neu().name} link={neu().link} />
          </div>
        )}
      </Show>
      <Loading>
        <Ausgeschiedene
          personen={ausgeschiedene()}
          onAendern={(mitglied) => setOffen({ mitglied, austritt: true })}
        />
      </Loading>
      <Show when={offen()}>
        {(wahl) => (
          <Show
            when={wahl().austritt}
            fallback={
              <PersonDialog
                mitglied={wahl().mitglied}
                inhaber={props.inhaber}
                onAustritt={() => setOffen({ mitglied: wahl().mitglied, austritt: true })}
                onSchliessen={() => setOffen(null)}
              />
            }
          >
            <AustrittDialog mitglied={wahl().mitglied} onSchliessen={() => setOffen(null)} />
          </Show>
        )}
      </Show>
    </>
  );
};
